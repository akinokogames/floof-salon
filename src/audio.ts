// Tool sounds, barks and jingles are synthesized here. The song is one small file.
import { save, hostAudioOn } from './platform.ts';
import songUrl from './song.mp3';

const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
export type Loop = 'soap' | 'rinse' | 'dry' | 'brush' | 'clip' | 'dye' | 'pet';
/** Noise color, noise volume, hum pitch, hum volume and wobble for each tool while it is working. */
const LOOPS: Record<Loop, [BiquadFilterType, number, number, number, number, number]> = {
  soap: ['bandpass', 1500, .16, 0, 0, 9], rinse: ['highpass', 1700, .17, 0, 0, 2], dry: ['bandpass', 760, .3, 172, .035, .6], brush: ['bandpass', 3000, .16, 0, 0, 6],
  clip: ['highpass', 3800, .035, 118, .075, 0], dye: ['highpass', 4800, .15, 0, 0, 1], pet: ['lowpass', 620, .16, 0, 0, 3],
};

/** The one-file build carries the song as text, which some pages do not allow to be fetched. */
const bytes = async (url: string) => url.startsWith('data:') ? Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0)).buffer : (await fetch(url)).arrayBuffer();

class Sound {
  private ctx?: AudioContext;
  private master!: GainNode; private music!: GainNode; private sfx!: GainNode; private noise!: AudioBuffer;
  private host = hostAudioOn();
  private loop?: { id: Loop; vol: GainNode; stop(): void };

  /** Browsers only allow sound after a tap, so call this from input handlers. */
  unlock() {
    if (import.meta.env.DEV && location.search.includes('mute')) return;
    if (!this.ctx) {
      try { this.ctx = new AudioContext(); } catch { return; }
      const c = this.ctx, gain = (to: AudioNode) => { const g = c.createGain(); g.connect(to); return g; };
      this.master = gain(c.destination); this.music = gain(this.master); this.sfx = gain(this.master);
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.apply();
      void this.song();
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
  }
  private async song() {
    try {
      const c = this.ctx!, buf = await c.decodeAudioData(await bytes(songUrl)), s = c.createBufferSource();
      s.buffer = buf; s.loop = true; s.connect(this.music); s.start();
    } catch { /* no music is fine */ }
  }
  setHost(on: boolean) { this.host = on; this.apply(); }
  suspend() { void this.ctx?.suspend(); }
  resume() { void this.ctx?.resume(); }
  apply() {
    if (!this.ctx) return;
    this.master.gain.value = this.host ? 1 : 0;
    this.music.gain.value = save.music ? .34 : 0;
    this.sfx.gain.value = save.sfx ? .8 : 0;
  }

  /** Tool noise: call every frame with how hard the tool is working (0 stops it). */
  tool(id: Loop | undefined, amount: number) {
    const c = this.ctx; if (!c) return;
    if (this.loop && this.loop.id !== id) { this.loop.stop(); this.loop = undefined; }
    if (!id) return;
    if (!this.loop) {
      if (amount <= 0) return;
      const [type, freq, nv, hum, hv, wob] = LOOPS[id], vol = c.createGain(), n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      vol.gain.value = 0; vol.connect(this.sfx);
      n.buffer = this.noise; n.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = .8; g.gain.value = nv;
      n.connect(f).connect(g).connect(vol); n.start();
      const nodes: AudioScheduledSourceNode[] = [n];
      if (wob) { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = wob; a.gain.value = nv * .55; o.connect(a).connect(g.gain); o.start(); nodes.push(o); }
      if (hum) for (const m of [1, 2.01]) { const o = c.createOscillator(), a = c.createGain(), lp = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = hum * m; lp.frequency.value = 900; a.gain.value = hv / m; o.connect(lp).connect(a).connect(vol); o.start(); nodes.push(o); }
      this.loop = { id, vol, stop: () => { vol.gain.setTargetAtTime(0, c.currentTime, .05); for (const s of nodes) s.stop(c.currentTime + .4); } };
    }
    this.loop.vol.gain.setTargetAtTime(Math.min(1, amount), c.currentTime, .06);
  }

  private tone(type: OscillatorType, f0: number, f1: number, at: number, len: number, vol: number, attack = .008) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + len);
    g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(.0001, at + len);
    o.connect(g).connect(this.sfx); o.start(at); o.stop(at + len + .05);
  }
  private puff(type: BiquadFilterType, f0: number, f1: number, at: number, len: number, vol: number) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + len);
    g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(vol, at + len * .15); g.gain.exponentialRampToValueAtTime(.0001, at + len);
    s.connect(f).connect(g).connect(this.sfx); s.start(at, Math.random()); s.stop(at + len + .02);
  }
  /** A bark: a buzzy voice sliding up then down through a mouth-shaped filter. `size` 0 tiny .. 1 big. */
  bark(size: number, times = 1) {
    const c = this.ctx; if (!c) return;
    for (let i = 0; i < times; i++) {
      const at = c.currentTime + i * .2, base = 520 - size * 270, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), f2 = c.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(base * .75, at); o.frequency.linearRampToValueAtTime(base * 1.35, at + .045); o.frequency.exponentialRampToValueAtTime(base * .6, at + .15);
      f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(700 + (1 - size) * 500, at); f.frequency.linearRampToValueAtTime(1500 + (1 - size) * 700, at + .05); f.frequency.exponentialRampToValueAtTime(600, at + .16);
      f2.type = 'lowpass'; f2.frequency.value = 3600;
      g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(.55, at + .02); g.gain.exponentialRampToValueAtTime(.0001, at + .17);
      o.connect(f).connect(f2).connect(g).connect(this.sfx); o.start(at); o.stop(at + .2);
      this.puff('bandpass', 1800, 700, at, .12, .16);
    }
  }
  play(name: 'click' | 'step' | 'done' | 'coin' | 'photo' | 'shake' | 'oops' | 'pluck' | 'snip' | 'whine' | 'munch' | 'buy' | 'no' | 'star' | 'snore') {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime, run = (n: number[], gap: number, len: number, vol: number, type: OscillatorType = 'triangle') => n.forEach((k, i) => this.tone(type, hz(k), hz(k), t + i * gap, len, vol));
    if (name === 'click') this.tone('sine', 520, 760, t, .08, .16);
    if (name === 'step') run([76, 79, 84], .07, .4, .17);
    if (name === 'done') run([72, 76, 79, 84, 88], .09, .65, .17);
    if (name === 'star') run([84, 91], .06, .5, .15);
    if (name === 'coin') run([88, 93], .06, .22, .1, 'square');
    if (name === 'buy') run([79, 84, 88], .06, .35, .14);
    if (name === 'no') run([57, 53], .1, .2, .14);
    if (name === 'photo') { this.puff('highpass', 3000, 5000, t, .05, .5); this.puff('highpass', 4200, 2400, t + .08, .09, .4); }
    if (name === 'shake') for (let i = 0; i < 9; i++) this.puff('bandpass', 900 + (i & 1) * 500, 500, t + i * .1, .1, .5);
    if (name === 'oops') this.tone('sine', 420, 240, t, .22, .18);
    if (name === 'pluck') { this.tone('sine', 300, 900, t, .09, .24); this.puff('highpass', 3000, 6000, t, .06, .2); }
    if (name === 'snip') this.puff('highpass', 5200, 7800, t, .045, .16);
    if (name === 'whine') { this.tone('sine', 900, 1150, t, .16, .1, .04); this.tone('sine', 1150, 720, t + .16, .3, .1, .03); }
    if (name === 'munch') for (let i = 0; i < 4; i++) this.puff('bandpass', 1500, 700, t + i * .13, .07, .7);
    if (name === 'snore') { this.puff('lowpass', 260, 420, t, .9, .35); this.puff('lowpass', 700, 300, t + 1.1, .8, .14); }
  }
}
export const sound = new Sound();
