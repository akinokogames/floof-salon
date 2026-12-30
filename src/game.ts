// The salon: input, tools at work, the dog's mood, and the flow from one customer to the next.
import { Renderer, type Tex } from './gl.ts';
import { Dog, DYE_IDS, DYES, G, type Brush, type DyeId, type RGB } from './dog.ts';
import { DogView, FIT, paintArt, type Art, type Face, type WearId } from './draw.ts';
import { COLORS, ROOMS, ZONE_NAMES, grade, makeClient, type Client, type RoomId, type Step, type ToolId } from './clients.ts';
import { save, sendScore, storeSave } from './platform.ts';
import { sound, type Loop } from './audio.ts';
import { IMG, ownDyes, ownWear, stepHint, ui } from './ui.ts';

type Bit = { x: number; y: number; vx: number; vy: number; g: number; t: number; life: number; w: number; h: number; grow: number; rot: number; vr: number; tex: Tex; tint?: readonly number[]; alpha: number };
type Mode = 'home' | 'enter' | 'ask' | 'work' | 'cuddle' | 'reveal' | 'result';
type Spot = 'nose' | 'ears' | 'chin' | 'head' | 'tail' | 'belly';
/** Every dog has one favorite place to be petted. */
const FAVORITES: [Spot, string][] = [['ears', 'ear rubs'], ['chin', 'chin scratches'], ['belly', 'belly rubs'], ['head', 'head pats']];
const REACH: Record<Brush, number> = { soap: 92, rinse: 100, dry: 98, brush: 84, clip: 62, dye: 66, pet: 95 };
const SPRITE: Record<Brush, string> = { soap: 'sponge', rinse: 'shower', dry: 'dryer', brush: 'brush', clip: 'clipper', dye: 'spray', pet: 'hand' };
const LOUD = new Set<string>(['dry', 'clip']);
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const CONFETTI: RGB[] = [[.85, .28, .18], [1, .78, .3], [.45, .7, .52], [.35, .66, .9], [1, .97, .9]];

export class Game {
  private r: Renderer; private art: Art; private pics: Record<string, Tex> = {};
  private dog!: Dog; private view!: DogView; private client!: Client;
  private mode: Mode = 'home'; private clock = 0; private time = 0; private last = 0; private running = false;
  private cam = { x: 0, y: 0, fy: .5, s: 1 }; private ratio = Math.min(matchMedia('(pointer:coarse)').matches ? 1.75 : 2, window.devicePixelRatio || 1); private slow = 0;
  private bits: Bit[] = [];
  // Grooming state
  private tool: Step | 'pet' = 'pet'; private done = new Set<Step>(); private wearing: WearId[] = []; private dye: DyeId = 'rose';
  private pointer = { on: false, id: -1, x: 260, y: 200, tx: 260, ty: 200, px: 0, py: 0, touch: false };
  private mood = 72; private treats = 2; private splash = 0; private seconds = 0; private finishing = 0; private check = 0; private progress = 0;
  private shake = 0; private hop = 0; private squint = 0; private petting = 0; private asleep = 0; private calm = 0; private snore = 0; private busy = 0; private dyeOk = false;
  private blink = 2; private look = [0, 0]; private ox = 0; private warned = 0; private flash = 0; private before = ''; private pic = ''; private sparkle = 0; private inEyes = 0; private chew = 0;
  private love = 0; private spot: Spot = 'head'; private found = false; private booped = 0;

  constructor(canvas: HTMLCanvasElement) { this.r = new Renderer(canvas); this.art = paintArt(this.r); }

  async load() {
    const need = Object.keys(IMG).filter(k => !(k in ROOMS) || k === save.room);
    await Promise.all(need.map(k => this.pull(k)));
    this.bind(); this.welcome();
  }
  private async pull(name: string) {
    if (this.pics[name]) return;
    const i = new Image(); i.src = IMG[name]; await i.decode(); this.pics[name] = this.r.texture(i);
  }
  private setDog(c: Client) {
    this.view?.free();
    this.client = c; this.dog = new Dog(c.breed, c.seed, c.style, c.mess); this.view = new DogView(this.r, this.art, this.pics, this.dog); this.wearing = [];
  }
  /** Title screen: the next customer waits, already clean and pretty. */
  private welcome() {
    const c = makeClient(save.dogs, { wear: ownWear(), dyes: ownDyes() });
    this.setDog({ ...c, style: undefined, mess: { mud: 0, tangle: 0 }, breed: save.dogs ? c.breed : 'samoyed' });
    this.wearing = save.dogs ? [] : ['bow']; this.mode = 'home'; this.mood = 85; this.ox = 0; this.asleep = 0;
    ui.home(); ui.show('home');
  }

  private bind() {
    const c = this.r.canvas, p = this.pointer;
    const at = (e: PointerEvent) => {
      const s = this.cam.s / this.ratio, b = c.getBoundingClientRect();
      p.tx = (e.clientX - b.left - b.width / 2) / s + this.cam.x; p.ty = (e.clientY - b.top - b.height * this.cam.fy) / s + this.cam.y - (e.pointerType === 'touch' && this.mode === 'work' ? 62 : 0);
    };
    c.addEventListener('pointerdown', e => {
      if (p.on) return;
      sound.unlock(); ui.leave(); p.touch = e.pointerType === 'touch'; at(e); p.on = true; p.id = e.pointerId; p.x = p.px = p.tx; p.y = p.py = p.ty;
      if (this.mode === 'cuddle') this.boop();
      try { c.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    });
    c.addEventListener('pointermove', e => { if (p.on ? e.pointerId === p.id : e.pointerType === 'mouse') at(e); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) c.addEventListener(n, e => { if (e.pointerId === p.id) { p.on = false; p.id = -1; } });
    ui.on('nextBtn', () => this.next()); ui.on('againBtn', () => this.next()); ui.on('homeBtn', () => { sound.play('click'); this.welcome(); });
    ui.on('startBtn', () => this.start());
    ui.on('treatBtn', () => this.treat()); ui.on('photoBtn', () => this.photo());
    ui.on('stayBtn', () => { sound.play('click'); ui.leave(); }); ui.on('leaveBtn', () => { sound.play('click'); ui.leave(); this.welcome(); });
    ui.on('shopBtn', () => { sound.play('click'); ui.shop(() => { void this.pull(save.room); ui.home(); }); ui.show('shop'); });
    ui.on('albumBtn', () => { sound.play('click'); ui.album(); ui.show('album'); });
  }
  /** Android's Back button. Returns false when the app may close. */
  back() {
    if (ui.screen === 'shop' || ui.screen === 'album') { ui.close(); return true; }
    if (this.mode === 'home') return false;
    if (this.mode === 'cuddle') { ui.toast('Take the photo whenever you are ready'); return true; }
    if (this.mode === 'reveal') return true;
    // Stroking near the screen edge can look like a Back swipe, so leaving a dog always takes a tap.
    if (this.mode === 'work') { ui.leave(this.client.name); return true; }
    this.welcome(); return true;
  }

  private next() {
    sound.play('click');
    const c = makeClient(save.dogs, { wear: ownWear(), dyes: ownDyes() });
    this.setDog(c); this.pic = '';
    this.mode = 'enter'; this.clock = 0; this.ox = 900; this.mood = 75; this.treats = 2; this.splash = this.seconds = this.finishing = this.progress = this.asleep = this.calm = 0;
    this.done.clear(); this.dyeOk = false; this.dye = c.dye?.color ?? ownDyes()[0]; this.tool = 'pet';
    ui.show('ask'); document.getElementById('ask')!.hidden = true;
  }
  private start() {
    sound.play('click'); sound.bark(this.size(), 1);
    this.mode = 'work'; ui.show('work'); ui.tray(this.client.steps, s => this.choose(s));
    this.select(this.client.steps[0]); this.before = this.snap(this.dog, this.view, []);
  }
  private size() { return Math.min(1, (this.dog.headScale * (this.dog.breed.body ?? 1) - .75) * 3); }
  private get todo() { return this.client.steps.find(s => !this.done.has(s)); }
  private choose(s: Step | 'pet') {
    sound.unlock();
    if (this.finishing || this.mode !== 'work') return;
    if (s !== 'pet' && s !== this.todo) { const t = this.todo; if (t) ui.toast(this.done.has(s) ? 'That part is done' : `First: ${stepHint(t).toLowerCase()}`); sound.play('no'); return; }
    sound.play('click'); this.select(s);
  }
  private select(s: Step | 'pet') {
    this.tool = s; ui.tool(s, this.client.steps, this.done, this.todo); ui.progress(this.progress);
    const w = this.client.dye;
    if (s !== 'pet') ui.toast(s === 'dye' && w ? `Spray the ${ZONE_NAMES[w.zone]} ${COLORS[w.color].name}, then get creative` : stepHint(s), 3200);
    this.swatch();
  }
  private swatch() {
    const finish = () => { sound.play('click'); if (!this.finishing) this.complete(this.tool as Step); };
    if (this.tool === 'dye') ui.swatches('dye', [this.dye], id => { this.dye = id as DyeId; sound.play('click'); this.swatch(); }, finish);
    else if (this.tool === 'wear') ui.swatches('wear', this.wearing, id => {
      const w = id as WearId, on = FIT[w].on;
      this.wearing = this.wearing.includes(w) ? this.wearing.filter(x => x !== w) : [...this.wearing.filter(x => FIT[x].on !== on), w];
      sound.play('pluck'); this.hop = Math.max(this.hop, .4); this.sparkles(on === 'neck' ? 60 : -230, 8); this.swatch();
    }, finish);
    else ui.swatches(undefined, [], () => {}, () => {});
  }
  private treat() {
    if (!this.treats || (this.mode !== 'work' && this.mode !== 'cuddle')) return;
    this.treats--; this.mood = Math.min(100, this.mood + 28); this.chew = 1.1; this.wake(); sound.play('munch');
    const [x, y] = this.view.head(this.dog.nose[0], this.dog.nose[1] + 60);
    this.add('treat', x, y - 10, { life: .45, w: 90, h: 82, grow: -1.4 }); for (let i = 0; i < 6; i++) this.heart();
    if (this.mode === 'cuddle') this.adore(.15);
  }
  private wake() { this.asleep = 0; this.calm = 0; }

  private complete(s: Step) {
    this.done.add(s); this.progress = 0; sound.play('step'); this.sparkles(80, 26);
    if (s === 'rinse') { this.shake = 1.15; sound.play('shake'); this.wake(); }
    const n = this.todo;
    if (n) this.select(n);
    else { ui.swatches(undefined, [], () => {}, () => {}); this.tool = 'pet'; this.wake();
      this.mode = 'cuddle'; this.clock = this.love = this.booped = 0; this.found = false; this.hop = 1; sound.bark(this.size(), 1);
      ui.leave(); ui.cuddle(true); ui.mood(this.mood, this.client.name, this.treats); ui.toast(`All done! Cuddle ${this.client.name} as long as you like`, 4200);
    }
  }
  /** The player decides when cuddle time is over. */
  private photo() { if (this.mode !== 'cuddle') return; sound.play('click'); this.pointer.on = false; this.mode = 'reveal'; this.clock = 0; document.getElementById('work')!.hidden = true; }
  private get favorite() { return FAVORITES[this.client.seed % FAVORITES.length]; }
  /** Which part of the dog is under the hand. */
  private touched(x: number, y: number): Spot {
    const { dog } = this, [nx, ny, nr] = dog.nose, near = (g: G, px: number, py: number, r: number) => { const [a, b] = dog.world(g, px, py); return Math.hypot(a - x, b - y) < r; };
    if (near(G.head, nx, ny, nr * 1.1)) return 'nose';
    for (const p of dog.parts) if ((p.zone === 'ears' || p.zone === 'tail') && near(p.g as G, p.x, p.y, Math.max(p.rx, p.ry) * (p.zone === 'ears' ? .95 : 1.3))) return p.zone;
    if (near(G.head, nx, ny + 88, 62)) return 'chin';
    return near(G.head, 0, dog.eyes[0][1], 190) ? 'head' : 'belly';
  }
  private boop() {
    const { pointer: p, client: c } = this;
    if (this.clock < this.booped || this.touched(p.x, p.y) !== 'nose') return;
    this.booped = this.clock + 1; this.squint = .4; this.hop = Math.max(this.hop, .7); sound.play('pluck'); sound.bark(this.size());
    for (let i = 0; i < 7; i++) this.add('star', p.x, p.y, { vx: rand(-260, 260), vy: rand(-260, 120), life: .6, w: rand(20, 44), vr: 3, tint: [1, .86, .4] });
    ui.toast(`Boop! ${c.name} liked that`, 1500); this.adore(.08);
  }
  /** Fills the hearts. A full row makes the dog go wild with joy, once. */
  private adore(v: number) {
    const was = this.love; this.love = Math.min(1, was + v); ui.cuddle(true, this.love);
    if (Math.floor(this.love * 5 + .02) > Math.floor(was * 5 + .02)) sound.play('star');
    if (was < 1 && this.love >= 1) { this.hop = 2.4; sound.bark(this.size(), 3); sound.play('done'); for (let i = 0; i < 36; i++) this.heart(rand(-330, 330), rand(-330, 300)); ui.toast(`${this.client.name} loves you!`, 3000); }
  }
  private cuddle(b: number, dt: number) {
    const p = this.pointer, at = this.touched(p.x, p.y), [want, words] = this.favorite, best = at === want;
    this.spot = at; this.adore(b * dt * (best ? .13 : .05));
    if (best && !this.found) { this.found = true; ui.toast(`${this.client.name} loves ${words}!`, 2600); sound.bark(this.size()); }
    if (best && Math.random() < dt * 7) this.heart(p.x + rand(-50, 50), p.y);
  }
  private finale() {
    const { client: c } = this, dyeMatch = c.dye ? this.dog.colored(c.dye.zone, c.dye.color) : 0;
    const g = grade(c, { mood: this.mood, slip: this.dog.slip, splash: this.splash, seconds: this.seconds, dyeMatch, worn: this.wearing, cuddled: this.love >= 1 });
    const after = this.snap(this.dog, this.view, this.wearing);
    save.dogs++; save.stars += g.stars; save.coins += g.coins;
    save.photos.unshift({ name: c.name, img: after, stars: g.stars }); save.photos.length = Math.min(12, save.photos.length);
    storeSave(); sendScore(save.stars);
    this.mode = 'result'; ui.result(c, this.before, after, g); ui.show('result');
    for (let i = 0; i < g.stars; i++) setTimeout(() => sound.play('star'), 450 + i * 220);
    setTimeout(() => sound.play('coin'), 1250);
  }

  /** Takes a photo of a dog in the salon and returns it as a small picture. */
  private snap(dog: Dog, view: DogView, wear: WearId[]) {
    const { r } = this, c = r.canvas, W = 860, H = 935, s = Math.min(c.width / W, c.height / H), keep = { ...this.cam };
    dog.setPose({ breathe: 0, tilt: 0, hx: 0, hy: 0, wag: 0, earL: 0, earR: 0, lean: 0 }); dog.step(0, 0, 0);
    this.cam = { x: 20, y: 8, fy: .5, s };
    r.begin(20, 8, .5, .5, s); this.room();
    view.draw({ eyes: 'open', mouth: 'open', lookX: 0, lookY: 0, blink: 0, worry: 0 }, wear, 0); r.flush();
    this.cam = keep;
    const o = document.createElement('canvas'); o.width = 330; o.height = 359;
    o.getContext('2d')!.drawImage(c, c.width / 2 - W * s / 2, c.height / 2 - H * s / 2, W * s, H * s, 0, 0, 330, 359);
    return o.toDataURL('image/jpeg', .82);
  }
  private wishPicture() {
    const c = this.client, d = new Dog(c.breed, c.seed, c.style).perfect(), v = new DogView(this.r, this.art, this.pics, d);
    if (c.dye) d.dyeZone(c.dye.zone, c.dye.color);
    const p = this.snap(d, v, c.wear ? [c.wear] : []); v.free(); return p;
  }

  start_loop() { if (this.running) return; this.running = true; this.last = performance.now(); requestAnimationFrame(this.frame); }
  stop_loop() { this.running = false; this.pointer.on = false; sound.tool(undefined, 0); }
  private frame = (now: number) => {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    const raw = (now - this.last) / 1000, dt = Math.max(0, Math.min(.05, raw)); this.last = now;
    // Slow phones get fewer pixels instead of a jerky dog.
    this.slow = raw < .25 ? this.slow * .97 + raw * .03 : this.slow;
    if (this.slow > .026 && this.ratio > 1 && this.time > 3) { this.ratio = Math.max(1, this.ratio - .35); this.slow = .016; }
    this.update(dt); this.render();
  };

  update(dt: number) {
    this.time += dt; this.clock += dt;
    const { dog, client: c, pointer: p } = this;
    if (this.mode === 'enter') {
      if (!this.pic) { this.pic = this.wishPicture(); ui.ask(c, this.pic); }
      this.ox += (0 - this.ox) * Math.min(1, dt * 5); this.hop = this.ox > 30 ? 1 : this.hop;
      if (this.ox < 12) { this.ox = 0; this.mode = 'ask'; ui.show('ask'); sound.bark(this.size(), 2); }
    }
    let effort = 0, tool: Loop | undefined;
    const working = this.mode === 'work' || this.mode === 'home' || this.mode === 'ask' || this.mode === 'cuddle', step = this.tool;
    const brush: Brush = this.mode !== 'work' || step === 'wear' ? 'pet' : step;
    p.x += (p.tx - p.x) * Math.min(1, dt * 26); p.y += (p.ty - p.y) * Math.min(1, dt * 26);
    if (this.mode === 'work') { this.seconds += dt; this.mood = Math.max(0, this.mood - .35 * dt); }
    this.petting = Math.max(0, this.petting - dt * 2.5); this.squint = Math.max(0, this.squint - dt); this.chew = Math.max(0, this.chew - dt); this.warned -= dt; this.inEyes = Math.max(0, this.inEyes - dt * .7);
    if (p.on && working && !this.finishing) {
      tool = brush;
      const lv = save.tools[brush as ToolId] ?? 0, reach = REACH[brush] * (1 + lv * .2), power = 1 + lv * .35;
      const dx = p.x - p.px, dy = p.y - p.py, n = Math.min(6, 1 + Math.floor(Math.hypot(dx, dy) / (reach * .45)));
      let hits = 0, bad = 0;
      for (let i = 1; i <= n; i++) {
        const x = p.px + dx * i / n, y = p.py + dy * i / n;
        const u = dog.use(brush, x, y, dx / n, dy / n, reach, power, dt / (brush === 'clip' ? 1 : n) * (brush === 'clip' ? 1 / n : 1), DYE_IDS.indexOf(this.dye));
        hits += u.hits; bad += u.bad;
        for (const k of u.cuts) if (this.bits.length < 420) { this.add('tuft', k.at[0], k.at[1], { vx: rand(-90, 90), vy: rand(-190, 10), g: 760, life: 1.5, w: rand(22, 40), rot: rand(0, 6), vr: rand(-6, 6), tint: k.rgb }); if (Math.random() < .25) sound.play('snip'); }
      }
      effort = hits > 20 ? 1 : brush === 'rinse' || brush === 'dry' || brush === 'clip' ? .45 : 0;
      if (effort && (brush === 'soap' || brush === 'brush' || brush === 'pet')) effort = Math.min(1, Math.hypot(dx, dy) / dt / 420);
      this.busy = hits > 20 ? 1 : 0;
      this.spray(brush, hits > 20, dt); this.react(brush, hits, bad, effort, dt);
    } else this.busy = 0;
    p.px = p.x; p.py = p.y;
    sound.tool(tool, effort);
    if (this.mode === 'work') this.advance(dt);
    if (this.mode === 'cuddle') {
      ui.mood(this.mood, c.name, this.treats);
      if (!this.found && this.clock > 12 && this.clock - dt <= 12) ui.toast(`Find ${c.name}'s favorite spot: ears, chin, head or belly?`, 4000);
    }
    if (this.mode === 'reveal') {
      this.mood = Math.max(this.mood, this.mood);
      if (this.clock < dt * 1.5) { sound.play('done'); sound.bark(this.size(), 2); this.hop = 1.6; this.confetti(); }
      if (this.clock > 1.35 && this.clock - dt <= 1.35) { this.flash = 1; sound.play('photo'); this.finale(); }
    }
    this.flash = Math.max(0, this.flash - dt * 2.6);
    this.nap(dt); this.pose(dt);
    const spray = this.mode === 'work' && step === 'dye' && c.dye && !this.dyeOk, clip = this.mode === 'work' && step === 'clip';
    dog.step(dt, this.time, clip ? .5 + .12 * Math.sin(this.time * 5) : spray ? .28 + .22 * Math.sin(this.time * 5) : 0, spray ? c.dye : undefined);
    for (const b of this.bits) { b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; if (b.g > 700 && b.y > 470) { b.vx *= .8; b.vy = 0; b.y = 470; b.vr = 0; } }
    this.bits = this.bits.filter(b => b.t < b.life);
  }

  /** Job progress, finishing touches and hints for spots that were missed. */
  private advance(dt: number) {
    const s = this.tool, { dog } = this;
    ui.mood(this.mood, this.client.name, this.treats);
    if (s === 'pet' || s === 'wear') return;
    if (this.finishing) {
      this.finishing -= dt; dog.finish(s, Math.min(1, dt * 7)); ui.progress(1);
      if (this.finishing <= 0) { this.finishing = 0; dog.finish(s, 1); this.complete(s); }
      return;
    }
    this.check -= dt;
    if (this.check > 0) return;
    this.check = .12;
    if (s === 'dye') {
      const w = this.client.dye; if (!w) return;
      this.progress = Math.min(1, dog.colored(w.zone, w.color) / .7); ui.progress(this.progress);
      if (this.progress >= 1 && !this.dyeOk) { this.dyeOk = true; ui.toast('Lovely! Add more or tap Done'); sound.play('step'); }
      return;
    }
    const limit = s === 'clip' ? .955 : .92, d = dog.done(s);
    this.progress = Math.min(1, d / limit); ui.progress(this.progress);
    if (d >= limit) { this.finishing = .55; return; }
    // Twinkle on the places that still need work.
    if (this.progress > .7 && (this.sparkle += .12) > .3) { this.sparkle = 0; const m = this.missed(s); if (m) this.add('star', m[0], m[1], { life: .6, w: 46, rot: .3, vr: 2, tint: [1, .82, .25] }); }
  }
  private missed(s: Brush): [number, number] | undefined {
    const d = this.dog;
    if (s === 'brush') { const b = d.burrs.find(b => !b.off); if (b) return d.world(b.g, b.x, b.y); }
    for (let k = 0; k < 400; k++) {
      const i = Math.floor(Math.random() * d.n);
      const todo = s === 'soap' ? d.washable[i] && d.foam[i] <= .45 : s === 'rinse' ? d.foam[i] >= .12 : s === 'dry' ? d.dyn[i * 4 + 3] >= .3 : s === 'brush' ? d.tangle[i] >= .2 : !d.keep[i] && d.dyn[i * 4] > d.goal[i] * 1.12;
      if (todo) return d.world(d.group[i] as G, d.fixed[i * 8] + d.fixed[i * 8 + 2] * 20, d.fixed[i * 8 + 1] + d.fixed[i * 8 + 3] * 20);
    }
  }
  private warn(text: string) { if (this.warned > 0) return; this.warned = 3.5; ui.toast(text); }

  /** How the dog feels about what is happening right now. */
  private react(b: Brush, hits: number, bad: number, effort: number, dt: number) {
    const { dog, pointer: p, client: c } = this;
    if (hits < 20) return;
    if (b === 'pet') { if (effort > .08) { this.petting = 1; this.mood = Math.min(100, this.mood + 13 * dt); if (Math.random() < dt * 5) this.heart(p.x, p.y); if (this.mode === 'cuddle') this.cuddle(effort, dt); } return; }
    if (this.mode !== 'work') return;
    if (b === 'soap' || b === 'rinse' || b === 'dye') for (const [x, y] of dog.eyes) {
      const [ex, ey] = dog.world(G.head, x, y);
      if (Math.hypot(ex - p.x, ey - p.y) < 46) { this.squint = .4; this.inEyes += dt * 2; if (this.inEyes < .5) continue; if (this.warned <= 0) sound.play('whine'); this.splash += dt; this.mood = Math.max(0, this.mood - 9 * dt); this.warn('Careful, not in the eyes!'); }
    }
    if (bad > 1) { this.mood = Math.max(0, this.mood - 3 * dt); if (dog.slip > .012 && this.warned <= 0) sound.play('oops'); if (dog.slip > .012) this.warn('Oops! Shave only the pink fur'); }
    if (LOUD.has(b)) {
      if (this.asleep > .5) { this.wake(); this.hop = 1; this.mood = Math.max(0, this.mood - 8); sound.bark(this.size()); ui.toast(`You woke ${c.name}!`); }
      if (c.quirk === 'shy') { this.mood = Math.max(0, this.mood - 4 * dt); if (this.mood < 35) this.warn(`${c.name} is scared. Pet or give a treat`); }
      this.calm = 0;
    }
    if (c.quirk === 'ticklish' && (b === 'soap' || b === 'brush') && this.hop <= 0 && Math.random() < dt * .7) { this.hop = .9; sound.bark(this.size()); this.mood = Math.min(100, this.mood + 1); }
  }
  private nap(dt: number) {
    if (this.client.quirk !== 'sleepy' || this.mode !== 'work') return;
    this.calm += dt;
    if (this.calm > 5 && this.shake <= 0 && this.chew <= 0) this.asleep = Math.min(1, this.asleep + dt);
    if (this.asleep >= 1) {
      this.mood = Math.min(100, this.mood + dt * 1.2); this.snore -= dt;
      if (this.snore <= 0) { this.snore = 2.6; sound.play('snore'); const [x, y] = this.view.head(90, -260); for (let i = 0; i < 3; i++) this.add('zed', x + i * 24, y - i * 22, { vx: 14, vy: -42, life: 1.6 + i * .3, w: 40 + i * 14, vr: .2 }); }
    }
  }
  private pose(dt: number) {
    const t = this.time, { client: c, dog, pointer: p } = this, m = this.mood / 100, wig = c.quirk === 'wiggly' && this.mode === 'work' ? 1 : 0;
    this.hop = Math.max(0, this.hop - dt * 1.6); this.shake = Math.max(0, this.shake - dt);
    const tx = Math.max(-1, Math.min(1, p.x / 330)), ty = Math.max(-1, Math.min(1, (p.y + 120) / 330)), k = Math.min(1, dt * 5);
    this.look[0] += (tx - this.look[0]) * k; this.look[1] += (ty - this.look[1]) * k;
    let tilt = Math.sin(t * .7) * .025 + this.petting * this.look[0] * .1 + this.asleep * (.1 + Math.sin(t * 1.1) * .015), hx = Math.sin(t * .5) * 5, hy = this.asleep * 20 + Math.sin(t * 2.1) * 2;
    let earL = Math.sin(t * 1.7) * .03, earR = -earL, lean = 0;
    if (this.mode === 'cuddle' && this.petting > 0) {
      // Leans into the hand, flicks the ears and kicks along when the belly is rubbed.
      const q = this.petting, side = this.look[0];
      hx += side * 22 * q; hy += (this.spot === 'chin' ? -12 : this.spot === 'head' ? 9 : 0) * q;
      if (this.spot === 'ears') { tilt += side * .1 * q; if (side < 0) earL += Math.sin(t * 11) * .13 * q; else earR += Math.sin(t * 11) * .13 * q; }
      if (this.spot === 'belly') { lean += Math.sin(t * 24) * .012 * q; tilt += Math.sin(t * 3) * .07 * q; }
    }
    if (wig) { tilt += Math.sin(t * 1.15) * .13; hx += Math.sin(t * 1.15 + .4) * 34; lean += Math.sin(t * .8) * .035; }
    if (this.shake > 0) {
      const a = Math.min(1, this.shake * 3) * Math.min(1, (1.15 - this.shake) * 8), q = Math.sin(t * 40);
      tilt += q * .2 * a; lean += Math.sin(t * 40 + 1) * .05 * a; earL += q * .7 * a; earR += q * .7 * a; hx += q * 14 * a;
      for (let i = 0; i < dog.n; i++) dog.dyn[i * 4 + 3] *= 1 - dt * .5;
      if (this.bits.length < 400) for (let i = 0; i < 5; i++) { const g = rand(0, 6.28), r = rand(110, 230); this.add('drop', Math.cos(g) * r, Math.sin(g) * r * 1.2 + 40, { vx: Math.cos(g) * rand(300, 800), vy: Math.sin(g) * rand(300, 700) - 200, g: 900, life: .8, w: rand(9, 20), h: rand(14, 30), rot: g + 1.57 }); }
    }
    if (this.mood < 35) { earL -= .16; earR += .16; hy += 10; }
    const wag = Math.sin(t * (4 + m * 9)) * (.04 + m * .17 + (this.mode === 'cuddle' ? this.petting * .1 : 0)) * (this.asleep ? .1 : 1), oy = -Math.abs(Math.sin(this.hop * 6.5)) * 60 * Math.min(1, this.hop * 1.6);
    dog.setPose({ breathe: .009 + Math.sin(t * (this.asleep ? 1.3 : 2.4)) * .009, tilt, hx, hy, wag, earL, earR, lean, ox: this.ox, oy });
    this.blink -= dt; if (this.blink < -.14) this.blink = rand(1.6, 4.5);
  }
  private face(): Face {
    const glad = this.petting > .3 || this.mode === 'reveal' || this.mode === 'result', m = this.mood;
    return {
      eyes: this.asleep > .4 || this.squint > 0 || this.shake > .1 ? 'shut' : glad ? 'glad' : 'open',
      mouth: this.asleep > .4 ? 'smile' : this.chew > 0 ? (Math.sin(this.time * 22) > 0 ? 'open' : 'smile') : glad || m > 66 ? 'open' : m > 34 ? 'smile' : 'sad',
      lookX: this.look[0], lookY: this.look[1], blink: this.blink < 0 ? Math.sin(-this.blink / .14 * Math.PI) : 0, worry: Math.max(0, Math.min(1, (46 - m) / 32)),
    };
  }

  private add(tex: string, x: number, y: number, o: Partial<Bit>) {
    const t = (this.art as Record<string, Tex>)[tex] ?? this.pics[tex], w = o.w ?? 30;
    this.bits.push({ x, y, vx: 0, vy: 0, g: 0, t: 0, life: 1, grow: 0, rot: 0, vr: 0, alpha: 1, ...o, tex: t, w, h: o.h ?? w * t.h / t.w });
  }
  private heart(x?: number, y?: number) { const [hx, hy] = this.view.head(rand(-150, 150), rand(-300, -200)); this.add('heart', x ?? hx, (y ?? hy) - 20, { vx: rand(-40, 40), vy: rand(-150, -80), life: 1.1, w: rand(26, 44), vr: rand(-1, 1) }); }
  private sparkles(y: number, n: number) { for (let i = 0; i < n; i++) { const a = rand(0, 6.28), r = rand(120, 270); this.add('star', Math.cos(a) * r, y + Math.sin(a) * r, { vx: Math.cos(a) * 60, vy: Math.sin(a) * 60 - 30, life: rand(.5, 1.1), w: rand(24, 60), rot: rand(0, 1), vr: 2, tint: i % 2 ? [1, 1, 1] : [1, .86, .4] }); } }
  private confetti() { for (let i = 0; i < 90; i++) this.add('disc', rand(-420, 420), rand(-760, -420), { vx: rand(-60, 60), vy: rand(60, 260), g: 190, life: rand(1.6, 2.8), w: rand(10, 20), h: rand(16, 30), rot: rand(0, 6), vr: rand(-7, 7), tint: CONFETTI[i % 5] }); }
  private spray(b: Brush, hit: boolean, dt: number) {
    const { pointer: p } = this, many = (rate: number) => this.bits.length > 420 ? 0 : Math.floor(rate * dt + Math.random());
    if (b === 'rinse') for (let i = many(95); i--;) this.add('drop', p.x + rand(-60, 60), p.y + rand(-55, 55), { vx: rand(-130, 90), vy: rand(-160, 90), g: 1300, life: rand(.35, .75), w: rand(8, 17), h: rand(16, 32), alpha: .85 });
    if (b === 'soap' && hit) for (let i = many(9); i--;) this.add('float', p.x + rand(-70, 70), p.y + rand(-60, 30), { vx: rand(-45, 45), vy: rand(-130, -50), life: rand(1.2, 2.4), w: rand(18, 54) });
    if (b === 'dry') for (let i = many(26); i--;) { const a = rand(-.75, .75) - 2.36; this.add('soft', p.x + 46, p.y + 46, { vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, life: .34, w: 74, h: 9, rot: a, alpha: .5, tint: [1, .95, .86] }); }
    if (b === 'dye') for (let i = many(40); i--;) this.add('mist', p.x + rand(-34, 34), p.y + rand(-34, 34), { life: .35, w: rand(40, 90), grow: 1.2, rot: rand(0, 6), alpha: .3, tint: DYE_RGB(this.dye) });
    if (b === 'brush' && hit) for (let i = many(4); i--;) this.add('star', p.x + rand(-50, 50), p.y + rand(-50, 50), { life: .5, w: rand(16, 32), vr: 2 });
  }

  private room() {
    const { r, pics, cam } = this, t = pics[save.room as RoomId] ?? pics.room; if (!t) return;
    // Always covers the screen, growing around the round window behind the dog's head.
    const cx = 0, cy = -210, W = 2600, H = W * t.h / t.w, top = cy - H * .365, c = r.canvas;
    const l = cam.x - c.width / 2 / cam.s, u = cam.y - c.height * cam.fy / cam.s, right = l + c.width / cam.s, down = u + c.height / cam.s;
    const f = Math.max(1, (cx - l) / (W / 2), (right - cx) / (W / 2), (cy - u) / (cy - top), (down - cy) / (top + H - cy));
    r.sprite(t, cx, cy + (top + H / 2 - cy) * f, W * f, H * f);
    r.sprite(pics.table, 0, 566, 960, 960 * pics.table.h / pics.table.w);
    r.sprite(this.art.soft, this.ox, 424, 620, 100, { tint: [.23, .13, .1], alpha: .5 });
  }
  render() {
    const { r, cam, pointer: p } = this, c = r.canvas, cw = c.clientWidth || innerWidth, ch = c.clientHeight || innerHeight, W = Math.max(1, Math.round(cw * this.ratio)), H = Math.max(1, Math.round(ch * this.ratio));
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    // Leave room for the buttons: tray below while working, the card on the ask screen.
    const wide = cw > ch * 1.15, ask = this.mode === 'ask' || this.mode === 'enter', low = ch < 560, side = wide && low, top = side ? 12 : this.mode === 'home' ? (wide ? 20 : 150) : 96, bottom = side ? 10 : this.mode === 'home' ? (wide ? 120 : 165) : ask ? (wide ? 10 : 390) : this.mode === 'work' ? (this.tool === 'dye' || this.tool === 'wear' ? 205 : 140) : this.mode === 'cuddle' ? 160 : 60;
    const s = Math.min((ch - top - bottom) / 900, cw / 740), goal = { s: Math.max(.12, s) * this.ratio, fy: (top + (ch - top - bottom) / 2) / ch, x: ask && wide ? 900 * .28 : 0, y: 15 };
    const k = this.time < .1 ? 1 : .12;
    cam.s += (goal.s - cam.s) * k; cam.fy += (goal.fy - cam.fy) * k; cam.x += (goal.x - cam.x) * k; cam.y += (goal.y - cam.y) * k;
    r.begin(cam.x, cam.y, .5, cam.fy, cam.s);
    this.room();
    this.view.draw(this.face(), this.wearing, this.time);
    for (const b of this.bits) { const q = b.t / b.life, g = 1 + b.grow * q; r.sprite(b.tex, b.x, b.y, b.w * g, b.h * g, { rot: b.rot, tint: b.tint, alpha: b.alpha * Math.min(1, (1 - q) * 3) }); }
    if (this.mode === 'work' && this.tool !== 'wear' || this.mode === 'cuddle' || (p.on && (this.mode === 'home' || this.mode === 'ask'))) {
      const b: Brush = this.mode === 'work' ? this.tool as Brush : 'pet', t = this.pics[SPRITE[b]], w = b === 'pet' ? 170 : 225, h = w * t.h / t.w, j = this.busy && (b === 'clip' || b === 'dry') ? Math.sin(this.time * 90) * 2.5 : 0;
      if (p.on || !p.touch) {
        const off = b === 'soap' ? 0 : b === 'pet' ? .2 : .36, rub = b === 'soap' && p.on ? Math.sin(this.time * 14) * .08 : 0;
        r.sprite(t, p.x + w * off + j, p.y + h * off, w, h, { rot: rub });
        if (b === 'dye') r.sprite(this.art.disc, p.x + w * off - w * .36, p.y + h * off - h * .46, 34, 34, { tint: DYE_RGB(this.dye) });
      }
    }
    if (this.flash) r.sprite(this.art.disc, 0, 0, 9000, 9000, { alpha: this.flash });
    r.flush();
  }
  /** Test helper: shows internals to tools/play.mjs, only in development. */
  get peek() { return { mode: this.mode, tool: this.tool, progress: this.progress, mood: this.mood, cam: this.cam, ratio: this.ratio, dog: this.dog, client: this.client, slow: this.slow, splash: this.splash }; }
}

const DYE_RGB = (d: DyeId) => DYES[d];

