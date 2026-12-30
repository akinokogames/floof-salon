// Menus and buttons are plain HTML over the canvas: crisp text, real buttons, keyboard focus.
import { save, storeSave } from './platform.ts';
import { sound } from './audio.ts';
import { BREEDS, DYES, STYLES, type DyeId } from './dog.ts';
import type { WearId } from './draw.ts';
import { COLORS, QUIRKS, ROOMS, TOOLS, TOOL_PRICE, WEAR, ZONE_NAMES, type Client, type RoomId, type Step, type ToolId, type grade, cap } from './clients.ts';

export const IMG = Object.fromEntries(Object.entries(import.meta.glob<string>('./img/*.webp', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [k.slice(6, -5), v]));
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const css = (c: readonly number[]) => `rgb(${c.map(v => Math.round(v * 255)).join()})`;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const img = (name: string) => el('img', { src: IMG[name], alt: '' });
const dot = (id: DyeId, tag: 'i' | 'span' = 'i') => { const e = el(tag, { className: 'dot' }); e.style.background = css(DYES[id]); return e; };
const SCREENS = ['home', 'ask', 'work', 'result', 'shop', 'album'] as const;
export type Screen = typeof SCREENS[number];
const STEP: Record<Step | 'pet', { img: string; label: string; do: string }> = {
  pet: { img: 'hand', label: 'Pet', do: 'Stroke to cheer them up' },
  soap: { img: 'sponge', label: 'Sponge', do: 'Rub soap all over. Mind the eyes!' }, rinse: { img: 'shower', label: 'Shower', do: 'Rinse off the soap' },
  dry: { img: 'dryer', label: 'Dryer', do: 'Blow dry until fluffy' }, brush: { img: 'brush', label: 'Brush', do: 'Brush out knots, leaves and burrs' },
  clip: { img: 'clipper', label: 'Clippers', do: 'Shave only the pink fur' }, dye: { img: 'spray', label: 'Color', do: 'Spray some color' }, wear: { img: 'bow', label: 'Dress up', do: 'Pick something to wear' },
};
export const stepHint = (s: Step | 'pet') => STEP[s].do;
export const ownWear = () => (Object.keys(WEAR) as WearId[]).filter(k => !WEAR[k].price || save.own.includes(k));
export const ownDyes = () => (Object.keys(COLORS) as DyeId[]).filter(k => !COLORS[k].price || save.own.includes(k));

let toastTimer = 0, screen: Screen = 'home', back: Screen = 'home';
export const ui = {
  get screen() { return screen; },
  show(s: Screen) {
    if (s === 'shop' || s === 'album') back = screen === 'shop' || screen === 'album' ? back : screen;
    screen = s; $('toast').classList.remove('on');
    for (const k of SCREENS) $(k).hidden = k !== s;
    for (const e of document.querySelectorAll('[data-coins]')) e.textContent = String(save.coins);
  },
  close() { sound.play('click'); ui.show(back); if (back === 'home') ui.home(); },
  on(id: string, f: () => void) { $(id).addEventListener('click', () => { sound.unlock(); f(); }); },
  setup(onAudio: () => void) {
    for (const e of document.querySelectorAll<HTMLImageElement>('[data-img]')) e.src = IMG[e.dataset.img!];
    for (const e of document.querySelectorAll('[data-close]')) e.addEventListener('click', () => ui.close());
    const draw = () => { for (const b of document.querySelectorAll<HTMLElement>('[data-toggle]')) { const k = b.dataset.toggle as 'music' | 'sfx'; b.textContent = `${k === 'music' ? 'Music' : 'Sound'} ${save[k] ? 'on' : 'off'}`; b.setAttribute('aria-pressed', String(save[k])); } };
    for (const b of document.querySelectorAll<HTMLElement>('[data-toggle]')) b.addEventListener('click', () => { const k = b.dataset.toggle as 'music' | 'sfx'; save[k] = !save[k]; sound.unlock(); storeSave(); draw(); onAudio(); });
    draw();
    $('wishBtn').addEventListener('click', () => $('wishBtn').classList.toggle('wide'));
  },
  toast(text: string, ms = 2600) { const t = $('toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => t.classList.remove('on'), ms); },
  home() { $('tally').textContent = save.dogs ? `${save.dogs} happy ${save.dogs === 1 ? 'dog' : 'dogs'}, ${save.stars} stars` : 'Every hair is real. Make it floofy.'; $('nextBtn').textContent = save.dogs ? 'Next dog' : 'Open up'; },
  ask(c: Client, pic: string) {
    $('askName').textContent = c.name; $('askBreed').textContent = BREEDS[c.breed].name; $('askQuote').textContent = c.quote;
    $<HTMLImageElement>('askPic').src = pic; $<HTMLImageElement>('wishPic').src = pic; $('wishBtn').classList.remove('wide');
    const list: HTMLElement[] = [], has = (s: Step) => c.steps.includes(s);
    if (has('soap')) list.push(el('li', {}, img('sponge'), 'Wash and dry'));
    if (has('brush')) list.push(el('li', {}, img('brush'), 'Brush out the knots'));
    if (c.style) list.push(el('li', {}, img('clipper'), STYLES[c.style].name));
    if (c.dye) list.push(el('li', {}, dot(c.dye.color), `Make the ${ZONE_NAMES[c.dye.zone]} ${COLORS[c.dye.color].name}`));
    if (has('wear')) list.push(c.wear ? el('li', {}, img(c.wear), WEAR[c.wear].name) : el('li', {}, img('bow'), 'Dress up, your choice'));
    $('askList').replaceChildren(...list);
    $('askQuirk').textContent = c.quirk ? `${QUIRKS[c.quirk].name}: ${QUIRKS[c.quirk].tip}` : '';
  },
  tray(steps: Step[], pick: (s: Step | 'pet') => void) {
    ui.cuddle(false); ui.leave();
    $('tray').replaceChildren(...(['pet', ...steps] as const).map(s => {
      const b = el('button', { title: STEP[s].label }, img(STEP[s].img), el('span', { className: 'ring' }, el('i')));
      b.dataset.tool = s; b.setAttribute('aria-label', STEP[s].label); b.addEventListener('click', () => pick(s)); return b;
    }));
  },
  tool(now: Step | 'pet', steps: Step[], done: Set<Step>, next?: Step) {
    for (const b of $('tray').children as unknown as HTMLElement[]) {
      const s = b.dataset.tool as Step | 'pet';
      b.setAttribute('aria-pressed', String(s === now)); b.classList.toggle('done', s !== 'pet' && done.has(s));
      b.classList.toggle('later', s !== 'pet' && s !== now && !done.has(s) && s !== next);
    }
  },
  /** Asks before a half-groomed dog is sent home. Without a name the question goes away. */
  leave(name?: string) { $('leave').hidden = !name; if (name) $('leaveText').textContent = `Send ${name} home now?`; },
  /** Cuddle time: hearts fill up and the photo waits until the player is ready. */
  cuddle(on: boolean, love = 0) {
    $('tray').hidden = on; $('cuddle').hidden = !on;
    if (!on) return;
    const box = $('love');
    if (!box.children.length) box.innerHTML = Array.from({ length: 5 }, () => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C3 14.500 1.500 10.500 1.500 7.800 1.500 4.600 4 2.500 6.800 2.500c2.200 0 4.200 1.200 5.200 3.300 1-2.100 3-3.300 5.200-3.300 2.800 0 5.300 2.100 5.300 5.300 0 2.700-1.500 6.700-10.500 13.200z"/></svg>').join('');
    [...box.children].forEach((h, i) => h.classList.toggle('on', love * 5 >= i + .98));
  },
  progress(v: number) { const r = $('tray').querySelector<HTMLElement>('[aria-pressed=true] .ring i'); if (r) r.style.width = `${Math.round(v * 100)}%`; },
  mood(v: number, name: string, treats: number) {
    const b = $('moodBar'); b.style.width = `${v}%`; b.style.background = v >= 60 ? '#4d9a5f' : v >= 30 ? '#e5a52c' : '#d9472f';
    $('dogName').textContent = name; $('treats').textContent = String(treats); $<HTMLButtonElement>('treatBtn').disabled = !treats;
  },
  /** Colors or accessories above the tray, with a button to finish. */
  swatches(kind: 'dye' | 'wear' | undefined, on: string[], pick: (id: string) => void, ok: () => void) {
    const box = $('swatches'); box.hidden = !kind;
    if (!kind) return;
    const items = (kind === 'dye' ? ownDyes() : ownWear()).map(id => {
      const b = el('button', { className: kind === 'dye' ? 'dot' : '' }, ...kind === 'dye' ? [] : [img(id)]);
      if (kind === 'dye') b.style.setProperty('--c', css(DYES[id as DyeId]));
      b.setAttribute('aria-label', kind === 'dye' ? COLORS[id as DyeId].name : WEAR[id as WearId].name); b.setAttribute('aria-pressed', String(on.includes(id)));
      b.addEventListener('click', () => pick(id)); return b;
    });
    const done = el('button', { className: 'ok', textContent: 'Done' }); done.addEventListener('click', ok);
    box.replaceChildren(done, ...items);
  },
  result(c: Client, before: string, after: string, g: ReturnType<typeof grade>) {
    $<HTMLImageElement>('beforePic').src = before; $<HTMLImageElement>('afterPic').src = after; $('afterName').textContent = c.name;
    $('stars').innerHTML = [0, 1, 2].map(i => `<svg viewBox="0 0 24 24" aria-hidden="true" class="${i < g.stars ? 'on' : ''}" style="animation-delay:${.4 + i * .22}s"><path d="M12 1.800l3 6.500 7.100.8-5.300 4.800 1.500 7L12 17.300 5.700 20.900l1.500-7L1.900 9.100 9 8.300z"/></svg>`).join('');
    $('stars').setAttribute('aria-label', `${g.stars} of 3 stars`);
    $('marks').replaceChildren(...[
      { text: 'All done', ok: true }, { text: g.careful ? 'Gentle and neat' : c.style ? 'Shave only the pink fur, mind the eyes' : 'Keep soap and water out of the eyes', ok: g.careful },
      { text: g.happy ? 'Happy dog' : 'Pet or treat a grumpy dog', ok: g.happy }, ...g.wishes,
    ].map(m => el('li', { className: m.ok ? '' : 'no', textContent: m.text })));
    $('earned').textContent = `+${g.coins}`;
  },
  shop(changed: () => void) {
    const buy = (id: string, price: number, then: () => void) => {
      if (save.coins < price) { sound.play('no'); ui.toast(`You need ${price - save.coins} more coins`); return; }
      save.coins -= price; if (id) save.own.push(id); then(); sound.play('buy'); storeSave(); changed(); ui.shop(changed); ui.show('shop');
    };
    const cost = (n: number) => el('small', {}, img('coin'), String(n));
    const item = (pic: HTMLElement, name: string, foot: Node | string, off: boolean, price: number, f: () => void, cls = '') => { const b = el('button', { className: `${cls}${!off && price > save.coins ? ' poor' : ''}`, disabled: off }, pic, name, foot); b.addEventListener('click', f); return b; };
    const part = (title: string, list: HTMLElement[]) => [el('h3', { textContent: title }), el('div', { className: 'grid' }, ...list)];
    const owned = () => el('small', { textContent: 'Yours' });
    $('goods').replaceChildren(
      ...part('Better tools work faster and wider', (Object.keys(TOOLS) as ToolId[]).map(id => {
        const lv = save.tools[id] ?? 0, price = TOOL_PRICE[lv], pips = el('span', { className: 'pips' }, ...[0, 1, 2].map(i => el('i', { className: i < lv ? 'on' : '' })));
        const b = item(img(TOOLS[id].img), TOOLS[id].name, lv < 3 ? cost(price) : el('small', { textContent: 'Best' }), lv >= 3, price, () => buy('', price, () => { save.tools[id] = lv + 1; }));
        b.insertBefore(pips, b.lastChild); return b;
      })),
      ...part('Dress up', (Object.keys(WEAR) as WearId[]).map(id => { const o = ownWear().includes(id), p = WEAR[id].price; return item(img(id), WEAR[id].name, o ? owned() : cost(p), o, p, () => buy(id, p, () => {})); })),
      ...part('Fur colors', (Object.keys(COLORS) as DyeId[]).map(id => { const o = ownDyes().includes(id), p = COLORS[id].price; return item(dot(id, 'span'), cap(COLORS[id].name), o ? owned() : cost(p), o, p, () => buy(id, p, () => {})); })),
      ...part('Salon look', (Object.keys(ROOMS) as RoomId[]).map(id => {
        const p = ROOMS[id].price, o = !p || save.own.includes(id), here = save.room === id;
        return item(img(id), ROOMS[id].name, here ? el('small', { textContent: 'In use' }) : o ? el('small', { textContent: 'Use this' }) : cost(p), here, o ? 0 : p, () => o ? (save.room = id, sound.play('click'), storeSave(), changed(), ui.shop(changed)) : buy(id, p, () => { save.room = id; }), 'room');
      })),
    );
  },
  album() {
    $('wall').replaceChildren(...save.photos.length ? save.photos.map(p => el('figure', {}, el('img', { src: p.img, alt: p.name }), el('figcaption', { textContent: `${p.name} ${'★'.repeat(p.stars)}` }))) : [el('p', { textContent: 'Your photos will hang here. Groom your first dog!' })]);
  },
};
