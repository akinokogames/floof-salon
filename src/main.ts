import '@fontsource/bagel-fat-one/latin.css';
import '@fontsource-variable/figtree/index.css';
import './style.css';
import { Game } from './game.ts';
import { ui } from './ui.ts';
import { sound } from './audio.ts';
import { firstFrameReady, gameReady, inPlayables, loadSave, onBack, onHost } from './platform.ts';

const $ = (id: string) => document.getElementById(id)!;
// Google Play requires this link inside the app; YouTube Playables must not link out.
if (inPlayables || import.meta.env.MODE === 'youtube' || import.meta.env.MODE === 'single') $('privacy').remove();
firstFrameReady();
try {
  await Promise.all([loadSave(), document.fonts.load('40px "Bagel Fat One"').catch(() => [])]);
  const game = new Game($('stage') as HTMLCanvasElement);
  ui.setup(() => sound.apply());
  await game.load();
  $('loading').remove();
  game.start_loop(); gameReady();
  let host = true;
  const run = () => { if (host && !document.hidden) { game.start_loop(); sound.resume(); } else { game.stop_loop(); sound.suspend(); } };
  document.addEventListener('visibilitychange', run);
  onHost({ pause: () => { host = false; run(); }, resume: () => { host = true; run(); }, audio: on => sound.setHost(on) });
  void onBack(() => game.back());
  $('stage').addEventListener('webglcontextrestored', () => location.reload());
  $('stage').addEventListener('webglcontextlost', e => e.preventDefault());
  if (import.meta.env.DEV) Object.assign(window, { game });
} catch (e) {
  console.error(e);
  $('loading').querySelector('p')!.textContent = 'This device cannot draw the salon. Please update your browser.';
}
