// Generates one picture with OpenRouter: node tools/gen.mjs out.png aspect size "prompt" [reference.png ...]
import fs from 'node:fs';
const [out, aspect_ratio, image_size, prompt, ...refs] = process.argv.slice(2);
const model = process.env.MODEL || 'google/gemini-nano-banana-3';
const content = [{ type: 'text', text: prompt }, ...refs.map(f => ({ type: 'image_url', image_url: { url: 'data:image/png;base64,' + fs.readFileSync(f).toString('base64') } }))];
const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
  method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ model, modalities: ['image', 'text'], image_config: { aspect_ratio, image_size }, messages: [{ role: 'user', content }], usage: { include: true } }),
});
const j = await r.json(), img = j.choices?.[0]?.message?.images?.[0]?.image_url?.url;
if (!img) { console.error(out, 'FAILED', JSON.stringify(j).slice(0, 600)); process.exit(1); }
fs.writeFileSync(out, Buffer.from(img.split(',')[1], 'base64'));
console.log(out, 'cost $' + j.usage?.cost);
