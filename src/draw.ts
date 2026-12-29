// Draws a dog: base shapes, fur, face, foam and accessories. Small face parts are painted here in code.
import { type FurMesh, type Mat, type Renderer, type Tex, apply } from './gl.ts';
import { G, type Dog, type RGB } from './dog.ts';

type Ctx = CanvasRenderingContext2D;
const canvas = (w: number, h: number, f: (c: Ctx) => void) => {
  const e = document.createElement('canvas'); e.width = w; e.height = h;
  const c = e.getContext('2d')!; c.translate(w / 2, h / 2); c.lineCap = c.lineJoin = 'round'; f(c); return e;
};
const INK = '#2b1a17';
const ball = (c: Ctx, r: number, stops: [number, string][], ox = -.3, oy = -.35) => {
  const g = c.createRadialGradient(r * ox, r * oy, r * .05, 0, 0, r);
  for (const [a, b] of stops) g.addColorStop(a, b);
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
};
const PAINT = {
  disc: canvas(256, 256, c => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 126); g.addColorStop(0, '#fff'); g.addColorStop(.93, '#fff'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(-128, -128, 256, 256); }),
  soft: canvas(128, 128, c => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 64); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(-64, -64, 128, 128); }),
  eye: canvas(160, 160, c => {
    ball(c, 72, [[0, '#6b3d22'], [.45, '#3a1f14'], [1, '#150b09']], .1, .45);
    c.fillStyle = '#0c0605'; c.beginPath(); c.arc(0, -4, 40, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-22, -30, 20, 23, -.4, 0, 7); c.fill();
    c.fillStyle = '#ffffffb0'; c.beginPath(); c.arc(24, 24, 9, 0, 7); c.fill();
    c.strokeStyle = '#ffffff30'; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 56, .5, 2.2); c.stroke();
  }),
  shut: canvas(160, 160, c => { c.strokeStyle = INK; c.lineWidth = 17; c.beginPath(); c.arc(0, -34, 56, .5, Math.PI - .5); c.stroke(); }),
  glad: canvas(160, 160, c => { c.strokeStyle = INK; c.lineWidth = 17; c.beginPath(); c.arc(0, 40, 56, Math.PI + .5, -.5); c.stroke(); }),
  brow: canvas(120, 50, c => { c.strokeStyle = INK; c.lineWidth = 15; c.beginPath(); c.moveTo(-42, 6); c.quadraticCurveTo(0, -14, 42, 6); c.stroke(); }),
  nose: canvas(200, 160, c => {
    c.beginPath(); c.moveTo(-86, -28); c.bezierCurveTo(-84, -76, 84, -76, 86, -28); c.bezierCurveTo(86, 20, 34, 66, 0, 66); c.bezierCurveTo(-34, 66, -86, 20, -86, -28);
    const g = c.createLinearGradient(0, -64, 0, 66); g.addColorStop(0, '#5b413c'); g.addColorStop(.4, '#2b1a17'); g.addColorStop(1, '#170d0b'); c.fillStyle = g; c.fill();
    c.fillStyle = '#ffffffb8'; c.beginPath(); c.ellipse(-24, -40, 32, 11, -.12, 0, 7); c.fill();
    c.fillStyle = '#0a0504'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 36, 6, 13, 9, s * -.5, 0, 7); c.fill(); }
  }),
  smile: canvas(240, 160, c => { c.strokeStyle = INK; c.lineWidth = 10; c.beginPath(); c.moveTo(0, -70); c.lineTo(0, -20); c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, -20); c.bezierCurveTo(s * 10, 32, s * 78, 30, s * 88, -22); c.stroke(); } }),
  open: canvas(240, 220, c => {
    c.beginPath(); c.moveTo(-82, -56); c.quadraticCurveTo(0, -20, 82, -56); c.bezierCurveTo(74, 60, 34, 76, 0, 76); c.bezierCurveTo(-34, 76, -74, 60, -82, -56);
    c.fillStyle = '#6d1f26'; c.fill(); c.save(); c.clip();
    c.fillStyle = '#ff8f96'; c.beginPath(); c.ellipse(0, 52, 46, 62, 0, 0, 7); c.fill(); c.strokeStyle = '#e56a76'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 6); c.lineTo(0, 60); c.stroke(); c.restore();
    c.strokeStyle = INK; c.lineWidth = 9; c.stroke(new Path2D('M-88 -62 Q-40 -26 0 -46 Q40 -26 88 -62 M0 -100 V-46'));
  }),
  sad: canvas(240, 160, c => { c.strokeStyle = INK; c.lineWidth = 10; c.beginPath(); c.moveTo(0, -70); c.lineTo(0, -10); c.stroke(); c.beginPath(); c.moveTo(-66, 22); c.quadraticCurveTo(-34, -22, 0, -10); c.quadraticCurveTo(34, -22, 66, 22); c.stroke(); }),
  bubble: canvas(96, 96, c => { ball(c, 45, [[0, '#ffffff'], [.6, '#f6fbff'], [.86, '#dbeaf6'], [1, '#b9d2e6']]); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-16, -18, 9, 7, -.6, 0, 7); c.fill(); }),
  float: canvas(128, 128, c => { const g = c.createRadialGradient(0, 0, 30, 0, 0, 58); g.addColorStop(0, '#ffffff10'); g.addColorStop(.8, '#d8f0ff50'); g.addColorStop(.94, '#ffc8e8a0'); g.addColorStop(1, '#ffffff'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 58, 0, 7); c.fill(); c.fillStyle = '#ffffffe0'; c.beginPath(); c.ellipse(-22, -26, 14, 9, -.7, 0, 7); c.fill(); }),
  drop: canvas(64, 96, c => { c.beginPath(); c.moveTo(0, -44); c.bezierCurveTo(10, -14, 26, 2, 26, 18); c.arc(0, 18, 26, 0, Math.PI); c.bezierCurveTo(-26, 2, -10, -14, 0, -44); const g = c.createLinearGradient(-20, 0, 24, 30); g.addColorStop(0, '#d9f4ff'); g.addColorStop(1, '#6cc0ee'); c.fillStyle = g; c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-9, 14, 5, 10, .2, 0, 7); c.fill(); }),
  star: canvas(96, 96, c => { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i & 1 ? 11 : 46; c.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } c.fill(); }),
  heart: canvas(96, 96, c => { c.fillStyle = '#ff5c72'; c.fill(new Path2D('M0 38C-52 4-42-34-18-34C-6-34 0-24 0-20C0-24 6-34 18-34C42-34 52 4 0 38Z')); c.fillStyle = '#ffffffa0'; c.beginPath(); c.ellipse(-20, -18, 8, 6, -.6, 0, 7); c.fill(); }),
  tuft: canvas(96, 96, c => { c.strokeStyle = '#fff'; for (let i = 0; i < 9; i++) { c.lineWidth = 8 - i * .4; c.beginPath(); c.moveTo(-34 + i * 4, 30 - i * 2); c.quadraticCurveTo(-24 + i * 3, -14, -2 + i * 4, -34 + i * 5); c.stroke(); } }),
  zed: canvas(64, 64, c => { c.fillStyle = '#5d7f9e'; c.font = '700 52px "Bagel Fat One",sans-serif'; c.textAlign = 'center'; c.fillText('z', 0, 16); }),
  mist: canvas(128, 128, c => { for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 5 + i * 1.3; c.fillStyle = `rgba(255,255,255,${.5 - i * .01})`; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, 5, 0, 7); c.fill(); } }),
};
export type Art = { [K in keyof typeof PAINT]: Tex };
export const paintArt = (r: Renderer) => Object.fromEntries(Object.entries(PAINT).map(([k, c]) => [k, r.texture(c)])) as Art;

export type WearId = 'bow' | 'shades' | 'crown' | 'bandana' | 'bowtie' | 'flowers' | 'party' | 'tophat' | 'collar';
/** Where each accessory sits: body part, size, position from the crown, eyes or neck. */
export const FIT: Record<WearId, { on: 'crown' | 'eyes' | 'neck'; w: number; x: number; y: number; rot?: number }> = {
  bow: { on: 'crown', w: 150, x: 88, y: 24, rot: .32 }, crown: { on: 'crown', w: 170, x: 0, y: -26 }, flowers: { on: 'crown', w: 290, x: 0, y: 28 },
  party: { on: 'crown', w: 118, x: 0, y: -62 }, tophat: { on: 'crown', w: 186, x: 0, y: -48 }, shades: { on: 'eyes', w: 262, x: 0, y: 4 },
  bandana: { on: 'neck', w: 238, x: 0, y: 72 }, bowtie: { on: 'neck', w: 178, x: 0, y: 36 }, collar: { on: 'neck', w: 236, x: 0, y: 46 },
};
export type Face = { eyes: 'open' | 'shut' | 'glad'; mouth: 'smile' | 'open' | 'sad'; lookX: number; lookY: number; blink: number; worry: number };
const shade = (c: RGB, f: number): RGB => [c[0] * f, c[1] * f, c[2] * f];

export class DogView {
  mesh: FurMesh; dog: Dog; private r: Renderer; private art: Art; private pics: Record<string, Tex>;
  constructor(r: Renderer, art: Art, pics: Record<string, Tex>, dog: Dog) { this.r = r; this.art = art; this.pics = pics; this.dog = dog; this.mesh = r.fur(dog.n, dog.fixed); }
  free() { this.mesh.free(); }
  draw(face: Face, wear: WearId[], time: number) {
    const { r, art, dog, pics } = this, H = dog.headScale;
    this.mesh.upload(dog.dyn, dog.col);
    let from = 0;
    const last: number[] = [];
    dog.parts.forEach((p, i) => { last[p.g] = i; });
    dog.parts.forEach((p, i) => {
      const m = dog.mats[p.g];
      if (p.zone === 'fringe') this.face(face, m);
      const under = p.g === G.body ? .74 : .78;
      r.sprite(art.disc, p.x, p.y, p.rx * 2.06, p.ry * 2.06, { rot: p.rot, m, tint: shade(p.skin, under * p.tone) });
      
      this.mesh.draw(from, p.n, m, dog.look);
      if (p.zone === 'ears' && dog.breed.ears === 'up') r.sprite(art.disc, p.x, p.y - p.ry * .12, p.rx * .8, p.ry * .95, { rot: p.rot, m, tint: [.96, .7, .66], alpha: .7 });
      if (p.zone === 'paws' || p.zone === 'feet') for (const s of [-1, 1]) r.sprite(art.soft, p.x + s * p.rx * .3, p.y + p.ry * .72, 9, 34, { m, tint: shade(p.skin, .42), alpha: .55 });
      from += p.n;
      if (last[p.g] === i || p.zone === 'chest') this.foam(p.g, time, p.zone);
      if (p.zone === 'chest') this.wear(wear, 'neck');
    });
    if (!dog.parts.some(p => p.zone === 'fringe')) this.face(face, dog.mats[G.head]);
    this.wear(wear, 'eyes'); this.wear(wear, 'crown');
    for (const b of dog.burrs) if (!b.off) {
      const j = (1 - b.hold) * 8, t = pics[b.kind ? 'burr' : 'leaf'];
      r.sprite(t, b.x + Math.sin(time * 60) * j, b.y, b.r * 2.1, b.r * 2.1, { rot: b.rot, m: dog.mats[b.g] });
    }
    r.flush(); void H;
  }
  private wear(list: WearId[], on: string) {
    const { dog } = this;
    for (const id of list) {
      const f = FIT[id], t = this.pics[id];
      if (f.on !== on) continue;
      const y = on === 'crown' ? dog.crown : on === 'eyes' ? dog.eyes[0][1] : dog.neck - 34, H = dog.headScale;
      this.r.sprite(t, f.x * H, y + f.y * H, f.w * H, f.w * H * t.h / t.w, { rot: f.rot ?? 0, m: dog.mats[on === 'neck' ? G.body : G.head] });
    }
  }
  private foam(g: number, time: number, zone: string) {
    const { dog, r, art } = this, step = 3;
    const a = zone === 'chest' ? 0 : g === G.body ? Infinity : 0;
    if (a) return;
    for (let i = 0; i < dog.n; i += step) {
      const f = dog.foam[i];
      if (dog.group[i] !== g || f < .08) continue;
      const o = i * 8, L = Math.min(34, dog.dyn[i * 4] * .5), rnd = dog.fixed[o + 7], s = f * (15 + rnd * 27) * (1 + Math.sin(time * 2 + rnd * 40) * .06);
      r.sprite(art.bubble, dog.fixed[o] + dog.fixed[o + 2] * L, dog.fixed[o + 1] + dog.fixed[o + 3] * L, s, s, { m: dog.mats[g] });
    }
  }
  private face(f: Face, m: Mat) {
    const { r, art, dog } = this, H = dog.headScale, [nx, ny, nr] = dog.nose, dark = dog.breed.dark;
    for (const [i, [x, y, s]] of dog.eyes.entries()) {
      const side = i ? 1 : -1, k = s * 2;
      if (dark) r.sprite(art.soft, x, y, k * 1.9, k * 1.9, { m, tint: [.62, .36, .2], alpha: .8 });
      if (f.eyes !== 'open') r.sprite(art[f.eyes], x, y, k * 1.12, k * 1.12, { m });
      else {
        const open = 1 - f.blink;
        if (open < .25) r.sprite(art.shut, x, y, k * 1.12, k * 1.12, { m });
        else r.sprite(art.eye, x + f.lookX * 5, y + f.lookY * 4, k * 1.1, k * 1.1 * open, { m });
      }
      if (f.worry > .05) r.sprite(art.brow, x - side * 2, y - s * 1.75 * H, 52, 21, { m, rot: side * .42 * f.worry, alpha: Math.min(1, f.worry * 1.4) });
    }
    if (f.mouth === 'open') r.sprite(art.open, nx, ny + nr * 1.5, nr * 2.7, nr * 2.48, { m });
    else r.sprite(art[f.mouth], nx, ny + nr * 1.38, nr * 2.9, nr * 1.93, { m });
    r.sprite(art.nose, nx, ny, nr * 2.05, nr * 1.64, { m });
  }
  head(x: number, y: number) { return apply(this.dog.mats[G.head], x, y); }
}
