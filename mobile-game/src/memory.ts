// What the forest makes of what you planted: when a sorrow comes into flower,
// how a place feels when different feelings grow side by side, and the story
// they tell when you walk them in the order you lived them.

import { MOODS, type MoodId } from './moods';
import type { TreeSave } from './state';

const DAY = 864e5;
/** Days a sorrow takes before its first flowers: planted in March, it blooms in June. */
export const TURNS = 84;
const LASTS = 34;
const days = (t: TreeSave, now: number) => (now - t.planted) / DAY;
/** Has this sorrow been through its first season? */
export const turned = (t: TreeSave, now = Date.now()) => t.mood === 'sorrow' && t.planted > 0 && days(t, now) >= TURNS;
/** How far into flower it is, 0..1. It comes back every year at the same time. */
export function bloom(t: TreeSave, now = Date.now()): number {
  if (!turned(t, now) || t.growth < 0.6) return 0;
  const d = (days(t, now) - TURNS) % 365;
  return d > LASTS ? 0 : Math.min(1, 0.35 + d / 5, (LASTS - d) / 8);
}
/** Words left with a sorrow stay folded until you ask for them. */
export const folded = (t: TreeSave) => t.mood === 'sorrow' && !!t.note && !t.read;

// ------------------------------------------------------- how a place feels
export type Mix = Record<MoodId, number>;
export interface Feel { /** Shares that add up to one. */ mix: Mix; /** How strongly it is felt here, 0..1. */ much: number }
const REACH = 24;
export function feel(trees: TreeSave[], x: number, z: number): Feel {
  const mix = Object.fromEntries(MOODS.map((m) => [m.id, 0])) as Mix;
  let sum = 0;
  for (const t of trees) {
    if (t.growth < 0.15) continue;
    const d = Math.hypot(t.x - x, t.z - z);
    if (d >= REACH) continue;
    const w = Math.min(1, t.growth / 0.6) * (1 - (d / REACH) ** 2);
    mix[t.mood] += w;
    sum += w;
  }
  if (sum) for (const k of Object.keys(mix) as MoodId[]) mix[k] /= sum;
  return { mix, much: Math.min(1, sum / 2.4) };
}

interface Tint { light: [number, number, number]; mist: number; wind: number; bird: number }
/** What each feeling does to the light and the air, and which bird keeps it company. */
export const TINTS: Record<MoodId, Tint> = {
  joy: { light: [1.14, 1.04, 0.84], mist: 0, wind: 0.25, bird: 0 },
  calm: { light: [0.94, 1.03, 1.05], mist: 0.35, wind: -0.35, bird: 2 },
  love: { light: [1.13, 0.96, 0.99], mist: 0.05, wind: -0.1, bird: 3 },
  hope: { light: [1.03, 1.08, 0.91], mist: 0.1, wind: 0.1, bird: 1 },
  courage: { light: [1.14, 0.98, 0.82], mist: 0, wind: 0.7, bird: 6 },
  sorrow: { light: [0.88, 0.96, 1.13], mist: 0.6, wind: -0.2, bird: 5 },
};
export interface Air { light: [number, number, number]; mist: number; wind: number }
export function airOf(f: Feel): Air {
  const o: Air = { light: [1, 1, 1], mist: 0, wind: 0 };
  for (const m of MOODS) {
    const w = f.mix[m.id] * f.much, t = TINTS[m.id];
    for (let i = 0; i < 3; i++) o.light[i] += (t.light[i] - 1) * w;
    o.mist += t.mist * w;
    o.wind += t.wind * w;
  }
  return o;
}
/** Which bird sings next, by what grows here. */
export function birdFor(f: Feel, dice: number, wild: number): number {
  if (dice > 0.25 + f.much * 0.6) return Math.floor(wild * 5);
  let k = wild;
  for (const m of MOODS) if ((k -= f.mix[m.id]) <= 0) return TINTS[m.id].bird;
  return 0;
}

/** Two feelings side by side make somewhere new. */
export interface Pair { of: [MoodId, MoodId]; name: string; line: string }
const p = (a: MoodId, b: MoodId, name: string, line: string): Pair => ({ of: [a, b], name, line });
export const PAIRS: Pair[] = [
  p('joy', 'calm', 'A slow Sunday', 'Joy and calm grow here together. The light has nowhere to be'),
  p('joy', 'love', 'A full table', 'Joy beside love. It is a little warmer here than anywhere else'),
  p('joy', 'hope', 'First day of the holidays', 'Joy and hope have got into the same light. Everything is just about to start'),
  p('joy', 'courage', 'The top of the hill', 'Joy and courage together. The wind is up, and it is on your side'),
  p('joy', 'sorrow', 'Both at once', 'Joy next to sorrow. The light comes through both, and neither one minds'),
  p('calm', 'love', 'Two cups of tea', 'Calm beside love. You could say nothing here for a whole afternoon'),
  p('calm', 'hope', 'Before anyone is up', 'Calm and hope. It is always early in this part of the forest'),
  p('calm', 'courage', 'Deep water', 'Calm and courage hold each other up here. Stand still and you can feel it'),
  p('calm', 'sorrow', 'After the rain', 'Calm has grown up round a sorrow. The mist stays low, and so do the voices'),
  p('love', 'hope', 'A light left on', 'Love and hope, side by side. Somebody is expected'),
  p('love', 'courage', 'Holding hands', 'Love beside courage. You could say the difficult thing here'),
  p('love', 'sorrow', 'An empty chair', 'Love and sorrow grew into one another. It was always the same tree, nearly'),
  p('hope', 'courage', 'The far side', 'Hope and courage. The birds here sound as if they know the way'),
  p('hope', 'sorrow', 'The first green', 'Hope came up beside sorrow. Nobody asked it to'),
  p('courage', 'sorrow', 'Still standing', 'Courage grew next to sorrow, and took the wind for it'),
];
/** The pair that makes this place what it is, if there is one. */
export function pairAt(f: Feel): Pair | null {
  if (f.much < 0.4) return null;
  const [a, b] = MOODS.map((m) => m.id).sort((i, j) => f.mix[j] - f.mix[i]);
  return f.mix[b] < 0.24 ? null : (PAIRS.find((q) => q.of.includes(a) && q.of.includes(b)) ?? null);
}

// --------------------------------------------------- the story you can walk
export interface Stop { tree: TreeSave; /** The month, the first time the walk reaches it. */ head: string; line: string; /** Hour of the day: the whole story is one day long. */ hour: number }
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const count = (n: number) => NUM[n] ?? String(n);
const key = (t: number) => { const d = new Date(t); return d.getFullYear() * 12 + d.getMonth(); };
/** The stops of the walk, oldest first: every month has one, and trees with words come before trees without. */
export function story(trees: TreeSave[], max = 14): Stop[] {
  const all = [...trees].filter((t) => t.planted > 0).sort((a, b) => a.planted - b.planted), months = new Map<number, TreeSave[]>();
  for (const t of all) months.set(key(t.planted), [...(months.get(key(t.planted)) ?? []), t]);
  const chosen = new Set<TreeSave>();
  const opening = [...months.values()].map((l) => l.find((t) => t.note) ?? l[0]);
  // More months than stops: take them evenly, never losing the first or the last.
  const keep = Math.min(max, opening.length);
  for (let i = 0; i < keep; i++) chosen.add(opening[keep === 1 ? 0 : Math.round((i * (opening.length - 1)) / (keep - 1))]);
  if (all.length && chosen.size < max) chosen.add(all[all.length - 1]);
  if (all.length && chosen.size < max) chosen.add(all[0]);
  for (const t of [...all.filter((q) => q.note), ...all.filter((q) => !q.note)]) if (chosen.size < max) chosen.add(t);
  const list = [...chosen].sort((a, b) => a.planted - b.planted), years = new Set(all.map((t) => new Date(t.planted).getFullYear())).size > 1;
  let was = -1;
  return list.map((tree, i): Stop => {
    const k = key(tree.planted), hour = 6.4 + (list.length > 1 ? i / (list.length - 1) : 0.4) * 13.2;
    if (k === was) return { tree, head: '', line: '', hour };
    was = k;
    const d = new Date(tree.planted), l = months.get(k)!, by = MOODS.map((m) => ({ m, n: l.filter((t) => t.mood === m.id).length })).filter((q) => q.n).sort((a, b) => b.n - a.n);
    const most = by[0], rest = l.length - most.n;
    const line = l.length === 1 ? `One tree, for ${most.m.name.toLowerCase()}` : !rest ? `${count(l.length)} trees, all for ${most.m.name.toLowerCase()}` : most.n === by[1].n ? `${count(l.length)} trees, ${most.m.name.toLowerCase()} and ${by[1].m.name.toLowerCase()} mostly` : `${count(l.length)} trees, ${most.n > l.length / 2 ? 'mostly' : 'more than anything'} ${most.m.name.toLowerCase()}`;
    return { tree, head: d.toLocaleDateString('en', years ? { month: 'long', year: 'numeric' } : { month: 'long' }), line: line[0].toUpperCase() + line.slice(1), hour };
  });
}
/** What there is to say at the end of the walk. */
export function ending(trees: TreeSave[], now = Date.now()): string {
  const first = Math.min(now, ...trees.filter((t) => t.planted > 0).map((t) => t.planted)), d = Math.round((now - first) / DAY);
  if (d >= 360) return d < 700 ? 'That was a whole year of you. You walked all the way through it.' : `That was ${count(Math.round(d / 365))} years of you, and you walked all the way through them.`;
  if (d >= 45) return `${count(Math.round(d / 30.4)).replace(/^./, (c) => c.toUpperCase())} months, from the first tree to here. The rest is not planted yet.`;
  return 'That is as far as it goes. The rest is not planted yet.';
}
