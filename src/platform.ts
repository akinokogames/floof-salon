// Everything that differs between YouTube Playables, plain web and Android lives here.
type YtGame = {
  IN_PLAYABLES_ENV: boolean;
  game: { firstFrameReady(): void; gameReady(): void; loadData(): Promise<string>; saveData(d: string): Promise<void> };
  system: {
    isAudioEnabled(): boolean;
    onAudioEnabledChange(cb: (on: boolean) => void): void;
    onPause(cb: () => void): void;
    onResume(cb: () => void): void;
  };
  engagement: { sendScore(s: { value: number }): Promise<void> };
};
const sdk = (globalThis as { ytgame?: YtGame }).ytgame;
const yt = sdk?.IN_PLAYABLES_ENV ? sdk : undefined;
export const inPlayables = !!yt;

export type Photo = { name: string; img: string; stars: number };
export type Save = {
  dogs: number; stars: number; coins: number; music: boolean; sfx: boolean; room: string;
  tools: Record<string, number>; own: string[]; photos: Photo[];
};
const KEY = 'floof-salon';
export const save: Save = { dogs: 0, stars: 0, coins: 0, music: true, sfx: true, room: 'room', tools: {}, own: [], photos: [] };
let loaded = false;

export async function loadSave() {
  try {
    const raw = yt ? await yt.game.loadData() : localStorage.getItem(KEY);
    const d = raw ? JSON.parse(raw) : {};
    for (const k of ['dogs', 'stars', 'coins'] as const) if (Number.isFinite(d[k]) && d[k] >= 0) save[k] = Math.floor(d[k]);
    for (const k of ['music', 'sfx'] as const) if (typeof d[k] === 'boolean') save[k] = d[k];
    if (typeof d.room === 'string') save.room = d.room;
    if (d.tools && typeof d.tools === 'object') for (const [k, v] of Object.entries(d.tools)) if (Number.isFinite(v)) save.tools[k] = Math.max(0, Math.min(3, Math.floor(v as number)));
    if (Array.isArray(d.own)) save.own = d.own.filter((x: unknown) => typeof x === 'string');
    if (Array.isArray(d.photos)) save.photos = d.photos.filter((p: Photo) => typeof p?.name === 'string' && /^data:image\/(jpeg|webp|png);base64,[\w+/=]+$/.test(p?.img)).slice(0, 12);
    loaded = true;
  } catch {
    // On YouTube a failed load must not be followed by a save that wipes cloud progress.
    loaded = !yt;
  }
}
export function storeSave() {
  if (!loaded) return;
  const raw = JSON.stringify(save);
  try {
    if (yt) yt.game.saveData(raw).catch(() => {});
    else localStorage.setItem(KEY, raw);
  } catch { /* storage blocked: the game still works for this session */ }
}
export const sendScore = (value: number) => { yt?.engagement.sendScore({ value }).catch(() => {}); };
export const firstFrameReady = () => yt?.game.firstFrameReady();
export const gameReady = () => yt?.game.gameReady();
export const hostAudioOn = () => yt ? yt.system.isAudioEnabled() : true;
/** Android's Back button. handler returns false when there is nothing left to go back to. */
export async function onBack(handler: () => boolean) {
  if (import.meta.env.MODE !== 'android') return;
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', () => { if (!handler()) void App.exitApp(); });
}
export function onHost(h: { pause(): void; resume(): void; audio(on: boolean): void }) {
  yt?.system.onPause(h.pause);
  yt?.system.onResume(h.resume);
  yt?.system.onAudioEnabledChange(h.audio);
}
