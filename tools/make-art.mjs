// Rebuilds the app icon, store graphics and store screenshots. Usage: npm run dev, then node tools/make-art.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', URL = 'http://localhost:5174/', only = process.argv[2] ?? '';
const dir = mkdtempSync(join(tmpdir(), 'art-')), wait = ms => new Promise(r => setTimeout(r, ms));
const edge = spawn(EDGE, ['--headless', '--mute-audio', '--remote-debugging-port=9445', '--no-first-run', '--hide-scrollbars', `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
let t; for (let i = 0; i < 50 && !t; i++) { await wait(200); try { t = (await (await fetch('http://localhost:9445/json')).json()).find(x => x.type === 'page'); } catch {} }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const wants = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); wants.get(d.id)?.(d.result ?? d.error); };
const send = (method, params = {}) => new Promise(r => { wants.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, replMode: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result?.value; };
const size = (width, height, deviceScaleFactor = 1) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
const open = async (path, ready) => { await send('Page.navigate', { url: URL + path }); for (let i = 0; i < 60; i++) { await wait(250); if (await run(ready).catch(() => false)) break; } await wait(300); };
const save = async file => writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
if (!only || only === 'art') for (const [kind, w, h, file] of [['fg', 432, 432, 'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png'], ['icon', 512, 512, 'store/icon-512.png'], ['feature', 1024, 500, 'store/feature-1024x500.png']]) {
  await size(w, h); await open(`tools/art.html?kind=${kind}`, `document.title === 'ready'`); await save(file);
}
if (!only || only === 'screens') {
  await size(540, 960, 2);
  // Real game scenes, played by the test robot for the given customer.
  const scene = async (dogs, script, file) => {
    await open('?mute', '!!window.game');
    await run(`localStorage.setItem('floof-salon', JSON.stringify({ ...JSON.parse(localStorage.getItem('floof-salon') ?? '{}'), dogs: ${dogs}, coins: 420, stars: ${dogs * 3}, own: ['flowers', 'crown', 'shades', 'party'] })); 1`);
    await open('?mute', '!!window.game');
    await run(`window.bot = await import('/tools/bot.js'); document.getElementById('toast').style.display = 'none'; ${script}; await new Promise(r => setTimeout(r, 1500)); document.getAnimations().forEach(a => { try { a.finish(); } catch {} }); game.render(); 1`);
    await save(`store/screenshots/${file}.png`);
  };
  await scene(1, `bot.open(); bot.step(60, 900, .1); game.dog.finish('brush', 1); bot.step(5.5, 800, .2); game.pointer.on = true; game.pointer.tx = 150; game.pointer.ty = 120; bot.run(.5)`, '1-soap');
  await scene(2, `bot.open(); bot.step(60, 900, .1); bot.step(7, 800, .1); game.pointer.on = true; game.pointer.tx = -120; game.pointer.ty = -190; bot.run(.4)`, '2-shave');
  await scene(4, `bot.open(); bot.step(60, 900, .1); bot.step(6, 800, 0); game.pointer.on = true; game.pointer.tx = 230; game.pointer.ty = 120; bot.run(.4)`, '3-color');
  await scene(3, `await bot.session(800, .05)`, '4-photo');
  await scene(9, `game.wearing = ['flowers']; bot.run(.3)`, '5-salon');
}
await send('Browser.close'); await wait(500);
try { rmSync(dir, { recursive: true, force: true }); } catch {}
process.exit(0);
