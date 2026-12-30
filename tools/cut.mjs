// Cuts the generated sheets into transparent game sprites: node tools/cut.mjs
import { execFileSync as run } from 'node:child_process';
import fs from 'node:fs';
const ff = (args, input) => run('ffmpeg', ['-v', 'error', ...args], { input, maxBuffer: 1 << 28 });
fs.mkdirSync('src/img', { recursive: true });
const SHEETS = {
  tools: [3, 2, 300, ['sponge', 'shower', 'dryer', 'brush', 'clipper', 'spray']],
  wear: [3, 3, 320, ['bow', 'shades', 'crown', 'bandana', 'bowtie', 'flowers', 'party', 'tophat', 'collar']],
  bits: [3, 2, 220, ['hand', 'treat', 'coin', 'leaf', 'burr', 'scissors']],
  brush: [1, 1, 300, ['brush']], // replaces the hairbrush from the tools sheet
  table: [1, 1, 1400, ['table']],
};
for (const [sheet, [cols, rows, max, names]] of Object.entries(SHEETS)) {
  const file = `art/raw/${sheet}.png`;
  const [W, H] = String(run('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file])).trim().split(',').map(Number);
  const px = ff(['-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-']);
  for (let i = 0; i < W * H * 4; i += 4) {
    const k = (Math.min(px[i], px[i + 2]) - px[i + 1]) / 255, a = 1 - Math.min(1, Math.max(0, (k - 0.16) / 0.7));
    if (a <= 0.02) { px[i + 3] = 0; continue; }
    if (a < 1) for (const [c, m] of [[0, 255], [1, 0], [2, 255]]) px[i + c] = Math.min(255, Math.max(0, (px[i + c] - (1 - a) * m) / a));
    px[i + 3] = a * 255;
  }
  // Find separate objects, keep the biggest one in each grid cell.
  const id = new Int32Array(W * H), objs = [];
  for (let s = 0; s < W * H; s++) {
    if (id[s] || px[s * 4 + 3] < 60) continue;
    const n = objs.length + 1, o = { n, size: 0, x0: W, y0: H, x1: 0, y1: 0 }, stack = [s];
    id[s] = n;
    while (stack.length) {
      const p = stack.pop(), x = p % W, y = (p / W) | 0;
      o.size++; o.x0 = Math.min(o.x0, x); o.x1 = Math.max(o.x1, x); o.y0 = Math.min(o.y0, y); o.y1 = Math.max(o.y1, y);
      for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < W - 1], [p - W, y > 0], [p + W, y < H - 1]]) if (ok && !id[q] && px[q * 4 + 3] >= 60) { id[q] = n; stack.push(q); }
    }
    objs.push(o);
  }
  names.forEach((name, c) => {
    const o = objs.filter(o => Math.floor((o.x0 + o.x1) / 2 / (W / cols)) === c % cols && Math.floor((o.y0 + o.y1) / 2 / (H / rows)) === Math.floor(c / cols)).sort((a, b) => b.size - a.size)[0];
    if (!o) throw new Error('nothing found for ' + name);
    const p = 3, x0 = Math.max(0, o.x0 - p), y0 = Math.max(0, o.y0 - p), w = Math.min(W, o.x1 + p) - x0, h = Math.min(H, o.y1 + p) - y0, cut = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = (y + y0) * W + x + x0;
      if (id[s] && id[s] !== o.n) continue;
      // The can's loose cap touches the can, so it is cut off along the can's edge.
      const edge = name === 'spray' && y / h > .4 ? x / w - (.15 + (y / h - .379) * .68) : 1;
      if (edge < 0) continue;
      px.copy(cut, (y * w + x) * 4, s * 4, s * 4 + 4);
      if (edge < .014 && px[s * 4 + 3]) cut.set([112, 84, 66, 255], (y * w + x) * 4);
    }
    const f = Math.min(1, max / Math.max(w, h));
    ff(['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', '-vf', `scale=${Math.round(w * f)}:-1:flags=lanczos`, '-c:v', 'libwebp', '-quality', '86', `src/img/${name}.webp`], cut);
    console.log(name, `${Math.round(w * f)}x${Math.round(h * f)}`, fs.statSync(`src/img/${name}.webp`).size);
  });
}
for (const [src, name] of [['room', 'room'], ['room-sea', 'sea'], ['room-night', 'night']]) {
  ff(['-y', '-i', `art/raw/${src}.png`, '-vf', 'scale=2000:-2', '-c:v', 'libwebp', '-quality', '78', `src/img/${name}.webp`]);
  console.log(name, fs.statSync(`src/img/${name}.webp`).size);
}
