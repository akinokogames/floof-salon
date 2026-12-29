// Generates music with OpenRouter: node tools/song.mjs out.mp3 "prompt"
import fs from 'node:fs';
const [out, prompt] = process.argv.slice(2);
const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ model: 'google/lyria-4', modalities: ['text', 'audio'], stream: true, messages: [{ role: 'user', content: prompt }], usage: { include: true } }) });
const text = await r.text(); let data = '', words = '', cost;
for (const l of text.split('\n')) if (l.startsWith('data: {')) { const j = JSON.parse(l.slice(6)), d = j.choices?.[0]?.delta; if (d?.audio?.data) data += d.audio.data; words += d?.content ?? ''; cost = j.usage?.cost ?? cost; }
if (!data) { console.error('FAILED', r.status, text.slice(0, 800)); process.exit(1); }
fs.writeFileSync(out, Buffer.from(data, 'base64')); console.log(out, 'cost $' + cost, words.slice(0, 300));
