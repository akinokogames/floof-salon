// Who comes to the salon, what they ask for, and how the work is paid. No rendering here.
import { BREEDS, STYLES, rng, type BreedId, type Brush, type DyeId, type Mess, type StyleId, type Zone } from './dog.ts';
import type { WearId } from './draw.ts';

export type Quirk = 'wiggly' | 'shy' | 'sleepy' | 'ticklish';
export type Step = Brush | 'wear';
export type Client = {
  name: string; breed: BreedId; seed: number; quote: string; steps: Step[]; mess: Mess;
  style?: StyleId; dye?: { zone: Zone; color: DyeId }; wear?: WearId; quirk?: Quirk;
};
export const QUIRKS: Record<Quirk, { name: string; tip: string }> = {
  wiggly: { name: 'Wiggly', tip: 'Never sits still' },
  shy: { name: 'Shy', tip: 'Scared of the dryer and clippers. Pet often!' },
  sleepy: { name: 'Sleepy', tip: 'Dozes off. Loud tools wake them with a start' },
  ticklish: { name: 'Ticklish', tip: 'Jumps when scrubbed or brushed' },
};
export const WEAR: Record<WearId, { name: string; price: number }> = {
  bow: { name: 'Red bow', price: 0 }, bandana: { name: 'Bandana', price: 0 }, bowtie: { name: 'Bow tie', price: 60 }, shades: { name: 'Sunglasses', price: 80 },
  flowers: { name: 'Flower crown', price: 100 }, collar: { name: 'Gold tag', price: 120 }, party: { name: 'Party hat', price: 140 }, tophat: { name: 'Top hat', price: 180 }, crown: { name: 'Crown', price: 300 },
};
export const COLORS: Record<DyeId, { name: string; price: number }> = {
  rose: { name: 'pink', price: 0 }, sky: { name: 'blue', price: 0 }, sun: { name: 'yellow', price: 50 }, mint: { name: 'mint', price: 70 }, lilac: { name: 'purple', price: 90 }, coral: { name: 'coral', price: 110 },
};
export type ToolId = 'soap' | 'rinse' | 'dry' | 'brush' | 'clip';
export const TOOLS: Record<ToolId, { name: string; img: string }> = {
  soap: { name: 'Sponge', img: 'sponge' }, rinse: { name: 'Shower', img: 'shower' }, dry: { name: 'Dryer', img: 'dryer' }, brush: { name: 'Brush', img: 'brush' }, clip: { name: 'Clippers', img: 'clipper' },
};
export const TOOL_PRICE = [45, 110, 220];
export const ROOMS = { room: { name: 'Classic', price: 0 }, sea: { name: 'Seaside', price: 160 }, night: { name: 'Evening', price: 260 } };
export type RoomId = keyof typeof ROOMS;

const NAMES = 'Biscuit Mochi Waffles Pepper Olive Nacho Peanut Maple Ziggy Truffle Button Noodle Bean Pickle Muffin Otis Clover Toffee Hazel Gizmo Pudding Rufus Dumpling Juno Barley Figgy Tofu Sprout Winnie Bruno Kiwi Poppy Marble Sesame Ravioli Tulip'.split(' ');
const MUDDY = ['Found the only puddle in town. Twice.', 'We said "stay". It was a garden bed.', 'Went out white. Came home brown.', 'Rolled in something. We do not ask.'];
const MATTED = ['Chased a cat through a hedge.', 'Took a nap in a pile of leaves.', 'Has not met a brush since spring.'];
const LONG = ['We cannot find the eyes any more.', 'Gets mistaken for a rug.', 'Big party tonight. Make it special!', 'Ready for a brand new look.', 'Photo day tomorrow!'];
const FANCY = ['Wants to turn heads at the park.', 'Has a date with the poodle next door.', 'Famous on our street. Needs a new look.'];

const FIRST: Client[] = [
  { name: 'Biscuit', breed: 'golden', seed: 11, quote: MUDDY[0], steps: ['soap', 'rinse', 'dry'], mess: { mud: .9, tangle: 0 } },
  { name: 'Snowy', breed: 'samoyed', seed: 24, quote: 'Went out white. Came home brown.', steps: ['brush', 'soap', 'rinse', 'dry'], mess: { mud: 1, tangle: .8 } },
  { name: 'Mop', breed: 'sheepdog', seed: 5, quote: 'We cannot find the eyes any more.', steps: ['brush', 'clip'], style: 'puppy', mess: { mud: 0, tangle: .7 } },
  { name: 'Coco', breed: 'poodle', seed: 31, quote: 'Dog show today. Make her a star!', steps: ['soap', 'rinse', 'dry', 'clip', 'wear'], style: 'poodle', wear: 'bow', mess: { mud: .6, tangle: 0 } },
  { name: 'Ember', breed: 'pom', seed: 42, quote: 'Wants a pink tail. Do not ask why.', steps: ['brush', 'dye', 'wear'], dye: { zone: 'tail', color: 'rose' }, mess: { mud: 0, tangle: .8 }, quirk: 'wiggly' },
  { name: 'Bear', breed: 'bernese', seed: 58, quote: 'He heard there is a lion cut?', steps: ['soap', 'rinse', 'dry', 'clip'], style: 'lion', mess: { mud: .8, tangle: 0 }, quirk: 'sleepy' },
];

export function makeClient(index: number, own: { wear: WearId[]; dyes: DyeId[] }): Client {
  if (index < FIRST.length) return FIRST[index];
  const r = rng(index * 7919 + 17), pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const breed = pick(Object.keys(BREEDS) as BreedId[]), kind = index % 3;
  const wash = kind !== 1 || r() < .3, brush = !wash || r() < .55, clip = kind !== 0 || r() < .25, dye = !clip || r() < .25;
  const quirk = r() < .7 ? pick(Object.keys(QUIRKS) as Quirk[]) : undefined;
  const steps: Step[] = [];
  if (brush) steps.push('brush');
  if (wash) steps.push('soap', 'rinse', 'dry');
  if (clip) steps.push('clip');
  if (dye) steps.push('dye');
  if (index % 2 || !clip) steps.push('wear');
  const zones: Zone[] = ['tail', 'ears', 'chest', 'paws', 'body', ...(BREEDS[breed] as { fringe?: number }).fringe ? ['fringe' as const] : []];
  return {
    name: NAMES[(index * 11 + 3) % NAMES.length], breed, seed: Math.floor(r() * 1e6),
    quote: pick(clip ? LONG : wash ? MUDDY : brush && r() < .5 ? MATTED : FANCY), steps,
    mess: { mud: wash ? .6 + r() * .5 : 0, tangle: brush ? .6 + r() * .4 : 0 },
    style: clip ? pick(Object.keys(STYLES) as StyleId[]) : undefined,
    dye: dye ? { zone: pick(zones), color: pick(own.dyes) } : undefined,
    wear: steps.includes('wear') && r() < .7 ? pick(own.wear) : undefined, quirk,
  };
}

export type Work = { mood: number; slip: number; splash: number; seconds: number; dyeMatch: number; worn: WearId[]; cuddled: boolean };
export function grade(c: Client, w: Work) {
  const careful = w.slip < .08 && w.splash < 1.6, happy = w.mood >= 60;
  const wishes = [
    ...c.dye ? [{ text: `${cap(COLORS[c.dye.color].name)} ${ZONE_NAMES[c.dye.zone]}`, ok: w.dyeMatch >= .7 }] : [],
    ...w.cuddled ? [{ text: 'Best cuddles ever', ok: true }] : [],
    ...c.wear ? [{ text: WEAR[c.wear].name, ok: w.worn.includes(c.wear) }] : [],
  ];
  const stars = 1 + Number(careful) + Number(happy);
  const speed = Math.max(0, Math.round(15 - Math.max(0, w.seconds - 14 * c.steps.length) / 5));
  return { stars, careful, happy, wishes, speed, coins: 15 + stars * 8 + wishes.filter(x => x.ok).length * 15 + speed };
}
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const ZONE_NAMES: Record<Zone, string> = { tail: 'tail', hind: 'legs', feet: 'feet', body: 'body', chest: 'chest', legs: 'legs', paws: 'paws', head: 'head', muzzle: 'nose', beard: 'beard', ears: 'ears', fringe: 'fringe' };
