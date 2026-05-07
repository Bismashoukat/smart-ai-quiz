// ===== server.js =====
// Backend server — API key stays here, never exposed to frontend

const express = require('express');
const cors    = require('cors');
const fetch   = (...args) => import('node-fetch').then(({default: f}) => f(...args));
require('dotenv').config();

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public')); // serve index.html from /public folder

// ===== QUIZ GENERATION ENDPOINT =====
app.post('/api/generate-quiz', async (req, res) => {
  const { subject, topic, numQ, difficulty } = req.body;

  // Validate inputs
  if (!subject || !topic || !numQ || !difficulty) {
    return res.status(400).json({ error: 'Missing required fields.' });
  }

  const prompt = `You are a quiz generator. Generate exactly ${numQ} multiple-choice questions about "${topic}" in the subject "${subject}" at "${difficulty}" difficulty level.

STRICT RULES:
- Return ONLY a valid JSON array. No markdown, no extra text, no backticks.
- Each object must have exactly these keys: "question" (string), "options" (array of 4 strings labeled "A) ...", "B) ...", "C) ...", "D) ..."), "answer" (string, must be one of: "A", "B", "C", or "D").
- All 4 options must be distinct and plausible.
- The "answer" must be the letter (A/B/C/D) of the single correct option.

Example format:
[
  {
    "question": "What does CPU stand for?",
    "options": ["A) Central Processing Unit", "B) Computer Power Unit", "C) Core Processing Unit", "D) Central Program Utility"],
    "answer": "A"
  }
]

Now generate ${numQ} questions:`;

  try {
    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}` // Key from .env — never exposed!
      },
      body: JSON.stringify({
        model:       'llama-3.3-70b-versatile',
        messages:    [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_tokens:  4000
      })
    });

    if (!groqRes.ok) {
      const errData = await groqRes.json().catch(() => ({}));
      return res.status(500).json({ error: errData?.error?.message || 'Groq API error.' });
    }

    const data    = await groqRes.json();
    const raw     = data.choices[0].message.content.trim();
    const cleaned = raw.replace(/```json|```/gi, '').trim();
    const questions = JSON.parse(cleaned);

    res.json({ questions });

  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error.' });
  }
});

app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));