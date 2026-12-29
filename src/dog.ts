// A dog made of fur: where every hair grows, and what each grooming tool does to it. No rendering here.
import { apply, invert, pose, type Mat } from './gl.ts';

export type RGB = readonly [number, number, number];
export type Zone = 'tail' | 'hind' | 'feet' | 'body' | 'chest' | 'legs' | 'paws' | 'head' | 'muzzle' | 'beard' | 'ears' | 'fringe';
export const G = { tail: 0, body: 1, head: 2, earL: 3, earR: 4 } as const;
export type G = typeof G[keyof typeof G];
export type Part = {
  zone: Zone; g: G; x: number; y: number; rx: number; ry: number; rot: number;
  len: number; pull: number; from: number; n: number; skin: RGB; tone: number;
};
export type BreedId = keyof typeof BREEDS;
type Paint = (z: Zone, x: number, y: number, u: number, v: number) => RGB;
type Breed = {
  name: string; ears: 'up' | 'flop'; coat: number; width?: number; curl?: number; turns?: number; droop?: number;
  head?: number; body?: number; muzzle?: number; ear?: number; fringe?: number; beard?: number; tail?: 'curl' | 'plume' | 'pom'; paint: Paint; dark?: boolean;
};
const hex = (h: number): RGB => [(h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const WHITE = hex(0xfffaf0), CREAM = hex(0xf8e3bd), GOLD = hex(0xe9ab55), ORANGE = hex(0xe88a3a), APRICOT = hex(0xe9b184),
  BROWN = hex(0x9a5a30), GREY = hex(0x9aa3ad), SLATE = hex(0x59636f), BLACK = hex(0x3b3634), RUST = hex(0xc8702f), SILVER = hex(0xc9ccd0);

export const BREEDS = {
  samoyed: { name: 'Samoyed', ears: 'up', coat: 62, tail: 'curl', paint: (z, _x, _y, _u, v) => z === 'ears' && v > 9 ? CREAM : WHITE },
  golden: { name: 'Golden Retriever', ears: 'flop', coat: 50, droop: .7, tail: 'plume', paint: (z, _x, y) => z === 'chest' || z === 'muzzle' || (z === 'head' && y > -90) ? CREAM : z === 'ears' ? hex(0xcf8b3c) : GOLD },
  pom: { name: 'Pomeranian', ears: 'up', coat: 78, head: .95, body: .86, muzzle: .8, ear: .72, tail: 'curl', paint: (z, _x, y) => z === 'chest' || z === 'muzzle' || z === 'paws' || (z === 'head' && y > -95) ? CREAM : ORANGE },
  poodle: { name: 'Poodle', ears: 'flop', coat: 58, curl: .17, turns: 7.5, width: 9.5, droop: .1, head: .92, body: .92, muzzle: .92, tail: 'pom', paint: z => z === 'ears' ? hex(0xd9955f) : APRICOT },
  sheepdog: { name: 'Old English Sheepdog', ears: 'flop', coat: 84, droop: .75, fringe: 1, tail: 'plume', paint: (z, x) => z === 'body' || z === 'hind' || z === 'tail' ? GREY : z === 'ears' ? (x < 0 ? GREY : WHITE) : WHITE },
  shihtzu: { name: 'Shih Tzu', ears: 'flop', coat: 74, droop: .9, head: .98, body: .84, muzzle: .86, fringe: .7, beard: .75, tail: 'plume', paint: (z, x, y) => z === 'ears' || (z === 'head' && Math.abs(x) > 55 && y < -70) || (z === 'body' && Math.abs(x) > 70) ? BROWN : z === 'tail' ? CREAM : WHITE },
  husky: { name: 'Husky', ears: 'up', coat: 46, tail: 'curl', paint: (z, x, y) => z === 'ears' || z === 'body' || z === 'hind' || z === 'tail' || (z === 'head' && (y < -205 || (Math.abs(x) < 26 && y < -150) || Math.abs(x) > 128)) ? SLATE : WHITE },
  bernese: { name: 'Bernese', ears: 'flop', coat: 60, droop: .55, dark: true, tail: 'plume', paint: (z, x, y) => z === 'chest' || z === 'paws' || z === 'muzzle' || (z === 'head' && Math.abs(x) < 30) ? WHITE : z === 'legs' || z === 'feet' || (z === 'head' && y > -105) ? RUST : BLACK },
  schnauzer: { name: 'Schnauzer', ears: 'flop', coat: 54, curl: .07, turns: 6, muzzle: 1, beard: 1, fringe: .5, ear: .82, tail: 'pom', paint: z => z === 'beard' || z === 'muzzle' || z === 'fringe' || z === 'legs' || z === 'paws' || z === 'chest' ? SILVER : GREY },
} satisfies Record<string, Breed>;

export type StyleId = keyof typeof STYLES;
/** Fur target from 0 (shaved) to 1 (leave alone). Above 1 grows longer; below 0 is left alone but shorter. */
type Cut = (z: Zone, x: number, y: number, u: number, v: number) => number;
const heart = (x: number, y: number) => { const a = x / 74, b = -(y - 152) / 74; return (a * a + b * b - 1) ** 3 - a * a * b ** 3 < 0; };
export const STYLES = {
  puppy: { name: 'Puppy cut', hint: 'Short all over, fluffy tail', cut: z => z === 'tail' || z === 'muzzle' ? 1 : z === 'head' || z === 'ears' ? .4 : .24 },
  lion: { name: 'Little lion', hint: 'Keep the mane, boots and tail', cut: (z, _x, y) => z === 'body' || z === 'hind' ? (z === 'body' && y < 40 ? 1.15 : .16) : z === 'legs' ? (y > 310 ? 1.15 : .16) : z === 'chest' || z === 'head' ? 1.15 : 1 },
  boots: { name: 'Fluffy boots', hint: 'Shave the body, keep the legs', cut: z => z === 'body' || z === 'chest' ? .16 : z === 'ears' ? .35 : z === 'legs' || z === 'hind' ? 1.2 : 1 },
  poodle: { name: 'Grand pompom', hint: 'Keep the pompoms and topknot', cut: (z, _x, y) => z === 'body' || z === 'hind' || z === 'chest' ? .16 : z === 'legs' ? (y > 300 ? 1.25 : .16) : z === 'head' ? (y < -195 ? 1.25 : .2) : 1.1 },
  heart: { name: 'Heart of fluff', hint: 'Leave a heart on the chest', cut: (z, x, y) => z === 'body' || z === 'chest' || z === 'legs' ? (heart(x, y) ? -.62 : .16) : z === 'hind' ? .16 : 1 },
  mohawk: { name: 'Rock star', hint: 'Keep the mohawk and tail', cut: (z, x, y) => z === 'fringe' || z === 'tail' || z === 'muzzle' || z === 'beard' ? 1 : z === 'head' ? (Math.abs(x) < 52 && y < -195 ? 1.4 : .22) : .16 },
} satisfies Record<string, { name: string; hint: string; cut: Cut }>;

export const DYES = { rose: hex(0xff7fae), sky: hex(0x58b9f2), mint: hex(0x5fd0a0), lilac: hex(0xae8bf0), sun: hex(0xffd23f), coral: hex(0xff7a52) };
export type DyeId = keyof typeof DYES;
const DYE_IDS = Object.keys(DYES) as DyeId[];
const SHAVE = [1, .36, .5];
const MUD = hex(0x5a3d25);

/** Small repeatable random numbers. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export type Mess = { mud: number; tangle: number };
export type Brush = 'soap' | 'rinse' | 'dry' | 'brush' | 'clip' | 'dye' | 'pet';
export type Burr = { g: G; x: number; y: number; r: number; rot: number; kind: 0 | 1; hold: number; off: boolean };

export class Dog {
  breed: Breed; parts: Part[] = []; n = 0;
  fixed: Float32Array; dyn: Float32Array; col: Uint8Array;
  full: Float32Array; goal: Float32Array; /** 0 shave, 1 leave alone, 2 protected (face and paws, clippers slide over). */ keep: Uint8Array; zone: Uint8Array; group: Uint8Array; washable: Uint8Array;
  dirt: Float32Array; foam: Float32Array; tangle: Float32Array; dye: Int8Array; dyed: Float32Array;
  private base: Float32Array; private vel: Float32Array;
  burrs: Burr[] = [];
  eyes: [number, number, number][]; nose: [number, number, number]; crown: number; neck: number;
  mats: Mat[]; private inv: Mat[]; private last: Mat[];
  look; headScale: number; id: BreedId; styleId?: StyleId;
  /** Hair lost from places that should have been left alone, 0..1. */
  slip = 0; private keepTotal = 0; private lost = 0;

  constructor(id: BreedId, seed: number, style?: StyleId, mess: Mess = { mud: 0, tangle: 0 }, density = 1) {
    this.id = id; this.styleId = style;
    const b: Breed = this.breed = BREEDS[id], r = rng(seed), H = b.head ?? 1, B = b.body ?? 1, M = b.muzzle ?? 1, E = b.ear ?? 1;
    this.headScale = H;
    const hy = -140, jig = () => 1 + (r() - .5) * .05;
    const p = (zone: Zone, g: G, x: number, y: number, rx: number, ry: number, len: number, pull: number, rot = 0, from = .35, tone = 1) => {
      this.parts.push({ zone, g, x, y, rx, ry, rot, len, pull, from, n: 0, skin: b.paint(zone, x, y, 0, 0), tone });
    };
    if (b.tail === 'curl') p('tail', G.tail, 205 * B, 95, 66, 76, 1.2, 0, .3, 0);
    else if (b.tail === 'pom') { p('tail', G.tail, 232 * B, 60, 46, 46, 1.25, 0, 0, 0); }
    else p('tail', G.tail, 240 * B, 215, 48, 116, 1.35, .2, .9, .5);
    const up = b.ears === 'up';
    if (up) for (const s of [-1, 1]) p('ears', s < 0 ? G.earL : G.earR, s * 118 * H, hy - 150 * H, 56 * E, 92 * E, .42, -.8, s * .3, -.6, .94);
    for (const s of [-1, 1]) { p('hind', G.body, s * 146 * B, 300, 78 * B, 86, 1.12, .7, 0, .4, .9); p('feet', G.body, s * 188 * B, 384, 74, 42, .42, .5, s * -.12, .5, .94); }
    p('body', G.body, 0, 172, 138 * B, 216, 1.45, .9, 0, .5, .95);
    for (const s of [-1, 1]) { p('legs', G.body, s * 74 * B, 292, 42, 118, 1.0, 1, s * .04, .6); p('paws', G.body, s * 80 * B, 396, 66, 40, .42, .5, 0, .5, 1.03); }
    p('chest', G.body, 0, 92, 104 * B, 112, 1.3, 1.3, 0, .6, 1.04);
    p('head', G.head, 0, hy, 170 * H * jig(), 150 * H, .98, .1, 0, -.1);
    p('muzzle', G.head, 0, hy + 62 * H, 82 * M, 58 * M, .3, .5, 0, .7, 1.06);
    if (b.beard) p('beard', G.head, 0, hy + 92 * H, 82 * M, 40, 1.0 * b.beard, 2, 0, .7, 1.05);
    if (!up) for (const s of [-1, 1]) p('ears', s < 0 ? G.earL : G.earR, s * 172 * H, hy + 8, 48 * E, 106 * E, .85, 1.4, s * -.16, .7, .97);
    if (b.fringe) p('fringe', G.head, 0, hy - 88 * H, 118 * H, 46 * H, 1.25 * b.fringe, 2.2, 0, .8, 1.05);

    const spread = (up ? 74 : 78) * H;
    this.eyes = [[-spread, hy - 2 * H, 27 * H], [spread, hy - 2 * H, 27 * H]];
    this.nose = [0, hy + 40 * H, 33 * M]; this.crown = hy - 158 * H; this.neck = hy + 170 * H;
    this.look = { width: b.width ?? 10.5, curl: b.curl ?? .04, turns: b.turns ?? 4, droop: b.droop ?? .4 };

    // Scatter the roots on a jittered grid, part by part, then sort so that hairs overlap like roof tiles.
    const step = 7.6 / Math.sqrt(density), roots: { p: number; u: number; v: number; key: number }[] = [];
    this.parts.forEach((pt, pi) => {
      const list: typeof roots = [];
      let row = 0;
      for (let y = -pt.ry; y < pt.ry; y += step * .87, row++) for (let x = -pt.rx + (row & 1) * step / 2; x < pt.rx; x += step) {
        const u = (x + (r() - .5) * step) / pt.rx, v = (y + (r() - .5) * step) / pt.ry;
        if (u * u + v * v > 1) continue;
        list.push({ p: pi, u, v, key: Math.hypot(u, v + pt.from) + r() * .12 });
      }
      list.sort((a, b) => b.key - a.key);
      pt.n = list.length; roots.push(...list);
    });
    const n = this.n = roots.length;
    const f = () => new Float32Array(n);
    this.fixed = new Float32Array(n * 8); this.dyn = new Float32Array(n * 4); this.col = new Uint8Array(n * 4); this.vel = new Float32Array(n * 2);
    this.base = new Float32Array(n * 3); this.full = f(); this.goal = f(); this.dirt = f(); this.foam = f(); this.tangle = f(); this.dyed = f();
    this.keep = new Uint8Array(n); this.zone = new Uint8Array(n); this.group = new Uint8Array(n); this.washable = new Uint8Array(n); this.dye = new Int8Array(n).fill(-1);
    const blobs = Array.from({ length: Math.round(mess.mud * 13) }, () => ({ x: (r() - .5) * 420, y: -230 + r() * 640, r: 45 + r() * 75 }));
    const cut = style ? STYLES[style].cut as Cut : undefined;
    const clump = 30;
    roots.forEach((o, i) => {
      const pt = this.parts[o.p], c = Math.cos(pt.rot), s = Math.sin(pt.rot), lx = o.u * pt.rx, ly = o.v * pt.ry;
      const x = pt.x + lx * c - ly * s, y = pt.y + lx * s + ly * c, rad = Math.hypot(o.u, o.v);
      let dx = o.u * c - o.v * s + (r() - .5) * .5, dy = o.u * s + o.v * c + pt.pull * (1 - rad * .45) + (r() - .5) * .5;
      const face = pt.zone === 'head' && Math.hypot(x / 1.15, y - hy - 14) < 100 * H;
      if (pt.zone === 'head') { dx = o.u + (r() - .5) * .3; dy = o.v - .12 + (r() - .5) * .3; }
      const q = Math.hypot(dx, dy) || 1; dx /= q; dy /= q;
      const nz = Math.sqrt(Math.max(0, 1 - rad * rad)), nx = o.u * c - o.v * s, ny = o.u * s + o.v * c;
      let shade = (.8 + .27 * Math.max(-.4, nx * -.42 + ny * -.62 + nz * .66)) * pt.tone;
      if (pt.g === G.body) shade *= .7 + .3 * smooth(this.neck - 60, this.neck + 95, y + Math.abs(x) * .55);
      if (pt.zone === 'body') shade *= 1 - .2 * smooth(230, 360, y);
      const z = pt.zone, k = this.keep;
      let len = b.coat * pt.len * (.42 + .58 * Math.min(1, rad * 1.1)) * (.86 + r() * .28);
      if (face) len *= .3 + .5 * smooth(62 * H, 100 * H, Math.hypot(x / 1.15, y - hy - 14));
      const gx = Math.round(x / clump), gy = Math.round(y / clump), h1 = Math.sin(gx * 12.9 + gy * 78.2) * 43758, h2 = Math.sin(gx * 39.3 + gy * 11.1) * 24634;
      if (pt.g === G.body && dy > .1) len = Math.min(len, Math.max(8, (420 - y) / (dy + .25)));
      const cx = (gx + (h1 - Math.floor(h1) - .5) * .9) * clump, cy = (gy + (h2 - Math.floor(h2) - .5) * .9) * clump;
      this.fixed.set([x, y, dx, dy, (cx - x) * .9, (cy - y) * .9, shade * (.96 + r() * .08), r()], i * 8);
      const rgb = b.paint(z, x, y, o.u, o.v), v = .95 + r() * .1;
      this.base.set([rgb[0] * v, rgb[1] * v, rgb[2] * v], i * 3);
      const guard = face || z === 'muzzle' || z === 'feet' || z === 'paws';
      const t = cut && !face ? cut(z, x, y, o.u, o.v) : 1, noCut = !cut || t >= 1 || t < 0 || guard;
      const grow = cut ? 1.18 : 1;
      this.full[i] = noCut ? len * Math.min(Math.abs(t), 1.25) : len * grow;
      if (t > 1.3) { this.full[i] = len * t * 1.5; dy = -1; this.fixed[i * 8 + 2] = (x / 200); this.fixed[i * 8 + 3] = -.98; }
      this.goal[i] = noCut ? this.full[i] : Math.max(8, b.coat * .9 * t * (.6 + .4 * Math.min(1, rad)));
      if (this.goal[i] > this.full[i] * .92) this.goal[i] = this.full[i];
      k[i] = this.goal[i] < this.full[i] ? 0 : guard ? 2 : 1;
      this.zone[i] = ZONES.indexOf(z); this.group[i] = pt.g;
      this.washable[i] = z === 'muzzle' || face ? 0 : 1;
      this.dirt[i] = Math.min(1, blobs.reduce((a, q) => Math.max(a, 1 - smooth(q.r * .55, q.r, Math.hypot(q.x - x, q.y - y) + (r() - .5) * 18)), 0) + (mess.mud && y > 330 ? .75 : 0)) * (face || z === 'muzzle' ? .35 : 1);
      this.tangle[i] = this.washable[i] ? mess.tangle * (.65 + r() * .35) : 0;
      this.dyn[i * 4] = this.full[i];
      if (k[i] === 1 && cut) this.keepTotal += this.full[i];
    });
    for (let i = 0; i < Math.round(mess.tangle * 7); i++) {
      const s = Math.floor(r() * n);
      if (!this.washable[s] || this.group[s] >= G.earL || this.group[s] === G.tail) { i--; continue; }
      this.burrs.push({ g: this.group[s] as G, x: this.fixed[s * 8], y: this.fixed[s * 8 + 1], r: 25 + r() * 9, rot: r() * 6, kind: r() < .5 ? 0 : 1, hold: 1, off: false });
    }
    const id0: Mat = [1, 0, 0, 1, 0, 0];
    this.mats = Array.from({ length: 5 }, () => id0); this.inv = [...this.mats]; this.last = [...this.mats];
    for (let i = 0; i < n; i++) this.paint(i);
  }

  /** Moves the dog's parts: small idle motion, wagging, tilting and shaking. */
  setPose(o: { breathe: number; tilt: number; hx: number; hy: number; wag: number; earL: number; earR: number; lean: number; ox?: number; oy?: number }) {
    const body = pose(0, 420, o.lean, 1 - o.breathe * .5, 1 + o.breathe);
    const head = (m: Mat) => m, H = this.headScale;
    this.mats = [
      pose(120, 300, o.wag + o.lean), body, head(pose(0, this.neck - 40, o.tilt, 1, 1, o.hx, o.hy)),
      this.mats[3], this.mats[4]];
    const flop = this.breed.ears === 'flop', ey = flop ? -230 * H : -150 * H - 60;
    for (const [i, s, a] of [[3, -1, o.earL], [4, 1, o.earR]] as const) {
      const e = pose(s * (flop ? 160 : 105) * H, ey, a), m = this.mats[2];
      this.mats[i] = [m[0] * e[0] + m[2] * e[1], m[1] * e[0] + m[3] * e[1], m[0] * e[2] + m[2] * e[3], m[1] * e[2] + m[3] * e[3], m[0] * e[4] + m[2] * e[5] + m[4], m[1] * e[4] + m[3] * e[5] + m[5]];
    }
    if (o.ox || o.oy) this.mats = this.mats.map(m => [m[0], m[1], m[2], m[3], m[4] + (o.ox ?? 0), m[5] + (o.oy ?? 0)]);
    this.inv = this.mats.map(invert);
  }

  private paint(i: number, glow = 0, tone: readonly number[] = SHAVE) {
    const d = this.dirt[i], y = this.dyed[i], q = y > .02 && this.dye[i] >= 0 ? DYES[DYE_IDS[this.dye[i]]] : undefined;
    for (let c = 0; c < 3; c++) {
      let v = this.base[i * 3 + c];
      if (q) v += (q[c] * (.72 + .28 * v) - v) * y;
      v += (MUD[c] - v) * d * .86;
      if (glow) v += (tone[c] - v) * glow;
      this.col[i * 4 + c] = Math.min(255, v * 255);
    }
    this.col[i * 4 + 3] = this.tangle[i] * 255;
  }

  /** Every frame: hairs swing, and hairs marked for shaving glow. */
  step(dt: number, time: number, glow: number, spot?: { zone: Zone; color: DyeId }) {
    const sz = spot ? ZONES.indexOf(spot.zone) : -1, sc = spot ? DYE_IDS.indexOf(spot.color) : 0;
    const { n, dyn, vel, group, fixed } = this, k = 90, damp = Math.exp(-7 * dt), kick: number[] = [];
    // Hair lags behind when its body part moves.
    for (let g = 0; g < 5; g++) {
      const [px, py] = g === 1 ? [0, 100] : g === 0 ? [240, 120] : [0, -200];
      const a = apply(this.last[g], px, py), b = apply(this.mats[g], px, py);
      kick.push((a[0] - b[0]) * .22, (a[1] - b[1]) * .22);
    }
    this.last = this.mats;
    for (let i = 0; i < n; i++) {
      const j = i * 2, q = i * 4, g = group[i] * 2, w = 1 - dyn[q + 3] * .55;
      const sway = Math.sin(time * 1.3 + fixed[i * 8] * .012 + fixed[i * 8 + 1] * .006) * 1.4 * w;
      vel[j] = (vel[j] + (kick[g] * 14 - dyn[q + 1] * k + sway) * dt * 1) * damp;
      vel[j + 1] = (vel[j + 1] + (kick[g + 1] * 14 - dyn[q + 2] * k) * dt) * damp;
      dyn[q + 1] = Math.max(-.9, Math.min(.9, dyn[q + 1] + vel[j] * dt * 6));
      dyn[q + 2] = Math.max(-.9, Math.min(.9, dyn[q + 2] + vel[j + 1] * dt * 6));
      const mark = glow && !this.keep[i] && dyn[q] > this.goal[i] * 1.12 && !spot ? glow : 0;
      if (this.zone[i] === sz && glow) this.paint(i, this.dye[i] === sc && this.dyed[i] > .5 ? 0 : glow, DYES[spot!.color]); else this.paint(i, mark);
    }
  }

  /** Uses a tool at a world point. Returns how much it changed, plus colours of hair that came off. */
  use(tool: Brush, wx: number, wy: number, dx: number, dy: number, radius: number, power: number, dt: number, dye = 0) {
    const { n, fixed, dyn, group, vel } = this, at = this.inv.map(m => apply(m, wx, wy));
    let work = 0, bad = 0, hits = 0;
    const cuts: [number, number, number][] = [], move = Math.hypot(dx, dy), r2 = radius * radius, wide = tool === 'dry' ? 1.7 : 1;
    for (let i = 0; i < n; i++) {
      const o = i * 8, q = i * 4, g = group[i], L = dyn[q];
      const x = fixed[o] + fixed[o + 2] * L * .45 - at[g][0], y = fixed[o + 1] + fixed[o + 3] * L * .45 - at[g][1], d2 = x * x + y * y;
      if (d2 > r2 * wide * wide) continue;
      const d = Math.sqrt(d2), f = 1 - smooth(.45, 1, d / radius), a = f * power * dt;
      hits++;
      if (tool === 'soap') {
        if (this.washable[i]) { const v = Math.min(1, this.foam[i] + a * 5); work += v - this.foam[i]; this.foam[i] = v; this.dirt[i] = Math.max(this.dirt[i] - a * .8, Math.min(this.dirt[i], .35)); }
        vel[i * 2] += dx * f * .05; vel[i * 2 + 1] += dy * f * .05;
      } else if (tool === 'rinse') {
        const v = Math.max(0, this.foam[i] - a * 6); work += this.foam[i] - v;
        if (this.foam[i] > .05 || !this.washable[i]) this.dirt[i] = Math.max(0, this.dirt[i] - a * 7);
        this.foam[i] = v; dyn[q + 3] = Math.min(1, dyn[q + 3] + a * 5);
        vel[i * 2 + 1] += f * 1.6; vel[i * 2] += x / radius * f * .8;
      } else if (tool === 'dry') {
        const fw = 1 - smooth(.5, 1, d / (radius * wide)), v = Math.max(0, dyn[q + 3] - f * power * dt * 3.4); work += dyn[q + 3] - v; dyn[q + 3] = v;
        const s = fw * (1 - dyn[q + 3] * .6) * 5.5 / (d + 30); vel[i * 2] += (x * s + (Math.random() - .5) * fw * 5) * .6; vel[i * 2 + 1] += (y * s + (Math.random() - .5) * fw * 5) * .6;
      } else if (tool === 'brush') {
        const v = Math.max(0, this.tangle[i] - f * power * (dt * 1 + move * .012)); work += this.tangle[i] - v; this.tangle[i] = v;
        vel[i * 2] += dx * f * .14; vel[i * 2 + 1] += dy * f * .14;
      } else if (tool === 'clip' && d < radius * .82) {
        if (this.keep[i]) {
          if (d < radius * .5 && this.styleId && this.keep[i] === 1) { const v = Math.max(this.full[i] * .25, L - this.full[i] * dt * 1.5); bad += (L - v); dyn[q] = v; }
        } else if (L > this.goal[i] * 1.12) {
          const v = this.goal[i]; work += 1; dyn[q] = v;
          if (Math.random() < .12) cuts.push([fixed[o] + fixed[o + 2] * L * .7, fixed[o + 1] + fixed[o + 3] * L * .7, i]);
        }
      } else if (tool === 'dye' && (this.washable[i] || this.zone[i] === ZONES.indexOf('head'))) {
        if (this.dye[i] !== dye) { if (this.dyed[i] > .5) this.dyed[i] *= .5; this.dye[i] = dye; }
        const v = Math.min(1, this.dyed[i] + a * 5); work += v - this.dyed[i]; this.dyed[i] = v;
      } else if (tool === 'pet') { vel[i * 2] += dx * f * .11; vel[i * 2 + 1] += dy * f * .11; }
    }
    if (tool === 'brush') for (const b of this.burrs) if (!b.off) {
      const d = Math.hypot(b.x - at[b.g][0], b.y - at[b.g][1]);
      if (d < radius) { b.hold -= dt * .8 + move * .006 * power; if (b.hold <= 0) { b.off = true; work += 20; } }
    }
    if (bad) { this.lost += bad; this.slip = this.lost / Math.max(n * 8, this.keepTotal); }
    return { work, bad, hits, cuts: cuts.map(([x, y, i]) => ({ at: apply(this.mats[group[i]], x, y), rgb: [this.base[i * 3], this.base[i * 3 + 1], this.base[i * 3 + 2]] as RGB })) };
  }

  /** How finished a job is, 0..1. */
  done(tool: Brush): number {
    let all = 0, ok = 0;
    for (let i = 0; i < this.n; i++) {
      if (tool === 'soap') { if (this.washable[i]) { all++; if (this.foam[i] > .45) ok++; } }
      else if (tool === 'rinse') { all++; if (this.foam[i] < .12 && this.dirt[i] < .2) ok++; }
      else if (tool === 'dry') { all++; if (this.dyn[i * 4 + 3] < .3) ok++; }
      else if (tool === 'brush') { if (this.washable[i]) { all++; if (this.tangle[i] < .2) ok++; } }
      else if (tool === 'clip') { if (!this.keep[i]) { all++; if (this.dyn[i * 4] <= this.goal[i] * 1.12) ok++; } }
    }
    const hair = all ? ok / all : 1;
    return tool === 'brush' && this.burrs.length ? Math.min(hair, .5 + .5 * this.burrs.filter(b => b.off).length / this.burrs.length) : hair;
  }
  /** Completes the last few hairs of a job, `f` is the share to move this frame. */
  finish(tool: Brush, f: number) {
    for (let i = 0; i < this.n; i++) {
      if (tool === 'soap' && this.washable[i]) this.foam[i] += (1 - this.foam[i]) * f;
      if (tool === 'rinse') { this.foam[i] *= 1 - f; this.dirt[i] *= 1 - f; this.dyn[i * 4 + 3] += (1 - this.dyn[i * 4 + 3]) * f; }
      if (tool === 'dry') this.dyn[i * 4 + 3] *= 1 - f;
      if (tool === 'brush') this.tangle[i] *= 1 - f;
      if (tool === 'clip' && !this.keep[i] && this.dyn[i * 4] > this.goal[i]) this.dyn[i * 4] += (this.goal[i] - this.dyn[i * 4]) * f;
    }
    if (tool === 'clip') this.blush(f);
    if (tool === 'brush' && f >= 1) for (const b of this.burrs) b.off = true;
  }
  /** The heart cut turns pink once it is finished. */
  private blush(f: number) {
    if (this.styleId !== 'heart') return;
    for (let i = 0; i < this.n; i++) { const z = ZONES[this.zone[i]]; if (this.keep[i] === 1 && (z === 'body' || z === 'chest' || z === 'legs')) { this.dye[i] = 0; this.dyed[i] += (1 - this.dyed[i]) * f; } }
  }
  /** The perfectly groomed result, for the picture on the request card. */
  perfect() {
    this.dirt.fill(0); this.foam.fill(0); this.tangle.fill(0); this.burrs = [];
    for (let i = 0; i < this.n; i++) { this.dyn[i * 4] = this.goal[i]; this.dyn[i * 4 + 3] = 0; }
    this.blush(1);
    return this;
  }
  dyeZone(zone: Zone, id: DyeId) { const z = ZONES.indexOf(zone), k = DYE_IDS.indexOf(id); for (let i = 0; i < this.n; i++) if (this.zone[i] === z) { this.dye[i] = k; this.dyed[i] = 1; } }
  /** Share of a zone that wears one colour. */
  colored(zone: Zone, id: DyeId) {
    const z = ZONES.indexOf(zone), k = DYE_IDS.indexOf(id); let all = 0, ok = 0;
    for (let i = 0; i < this.n; i++) if (this.zone[i] === z) { all++; if (this.dye[i] === k && this.dyed[i] > .5) ok++; }
    return all ? ok / all : 0;
  }
  world(g: G, x: number, y: number) { return apply(this.mats[g], x, y); }
}
export const ZONES: Zone[] = ['tail', 'hind', 'feet', 'body', 'chest', 'legs', 'paws', 'head', 'muzzle', 'beard', 'ears', 'fringe'];
export { DYE_IDS };
