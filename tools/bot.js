// Development helper: plays the game with a human-like hand. Load in the page: await import('/tools/bot.js')
// Always silent: tests must never play sound on the computer.
const { sound } = await import('/src/audio.ts');
sound.suspend(); sound.unlock = sound.resume = sound.play = sound.bark = sound.tool = () => {};
const g = window.game, wait = ms => new Promise(r => setTimeout(r, ms));
g.running = false;
export const run = (sec, hook) => { for (let t = 0; t < sec; t += 1 / 60) { hook?.(); g.update(1 / 60); } g.render(); };
/** speed: hand speed in world units a second. sloppy: 0..1 chance to aim anywhere on the dog. */
export function step(limit = 90, speed = 900, sloppy = .25, pet = true) {
  const p = g.pointer, tool = g.tool; let t = 0, aim = [0, 0], left = 0;
  p.on = true; p.id = 1; p.px = p.x; p.py = p.y;
  while (t < limit && g.tool === tool && g.mode === 'work') {
    if (left <= 0) { const m = (Math.random() > sloppy && g.missed(tool)) || [(Math.random() - .5) * 480, -260 + Math.random() * 640]; aim = m; left = Math.max(.12, Math.hypot(aim[0] - p.tx, aim[1] - p.ty) / speed); }
    p.tx += (aim[0] - p.tx) * Math.min(1, 1 / 60 / left); p.ty += (aim[1] - p.ty) * Math.min(1, 1 / 60 / left); left -= 1 / 60;
    g.update(1 / 60); t += 1 / 60;
  }
  p.on = false; g.render();
  return { tool, sec: +t.toFixed(1), mood: Math.round(g.mood), slip: +g.dog.slip.toFixed(3), splash: +g.splash.toFixed(1) };
}
export function open() { document.getElementById('nextBtn').click(); run(1.6); document.getElementById('startBtn').click(); run(.1); }
export function pet(sec) { g.select('pet'); const p = g.pointer; p.on = true; let t = 0; while (t < sec) { p.tx = Math.sin(t * 7) * 110; p.ty = -230; g.update(1 / 60); t += 1 / 60; } p.on = false; g.select(g.todo); }
/** Strokes one place, given in the dog's world, for some seconds. */
export function cuddle(sec, x = 0, y = -230) { const p = g.pointer; p.on = true; p.x = p.px = p.tx = x; p.y = p.py = p.ty = y; let t = 0; while (t < sec) { p.tx = x + Math.sin(t * 9) * 45; p.ty = y; g.update(1 / 60); t += 1 / 60; } p.on = false; g.render(); return [g.spot, +g.love.toFixed(2), g.found, g.favorite[1]]; }
export async function session(speed, sloppy) {
  open(); const log = [];
  while (g.mode === 'work') {
    const s = g.tool;
    if (s === 'dye') { log.push(step(12, speed, .1)); if (g.mode === 'work' && g.tool === 'dye') document.querySelector('#swatches .ok').click(); }
    else if (s === 'wear') { document.querySelector(`#swatches button[aria-label="${{ bow: 'Red bow', bandana: 'Bandana' }[g.client.wear] ?? 'Bandana'}"]`).click(); run(.6); document.querySelector('#swatches .ok').click(); }
    else log.push(step(90, speed, sloppy));
    if (log.at(-1)?.sec >= 90) { log.push('STUCK'); break; }
  }
  if (g.mode === 'cuddle') { cuddle(3); document.getElementById('photoBtn').click(); }
  run(2.2); await wait(30);
  return { name: g.client.name, breed: g.client.breed, total: Math.round(g.seconds), mode: g.mode, marks: [...document.querySelectorAll('#marks li')].map(l => (l.className ? '- ' : '+ ') + l.textContent), coins: document.getElementById('earned').textContent, log };
}

/** Grooms many customers quickly and returns one line each. Time limit in seconds. */
export async function soak(limit = 40, speed = 750, sloppy = .12) {
  const end = performance.now() + limit * 1000, out = [];
  while (performance.now() < end) {
    const s = await session(speed, sloppy), c = g.client;
    out.push([s.name, s.breed, c.style ?? '-', c.quirk ?? '-', s.total + 's', s.marks.map(m => m[0]).join(''), s.coins, s.log.map(l => l.sec ? l.tool + l.sec : l).join(' ')].join(' '));
    if (s.log.includes('STUCK')) break;
    g.welcome();
  }
  return out;
}
