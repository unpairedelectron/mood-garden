// Settling in. The forest opens a little at a time: some hours lived there, and
// a few things done, before the next thing can be built. Nothing is ever lost.

import { FRIENDS, PEOPLE } from './cast';
import type { BuildKind, Save } from './state';
import type { Deed } from './wishes';

export interface Need { text: string; have: number; of: number }
interface Level { name: string; /** Minutes lived in the forest. */ mins: number; says: string; /** Things to do and to wear that open here. */ opens?: string[]; caps: Partial<Record<BuildKind, number>>; needs: (s: Save, grown: number) => Need[] }
const done = (s: Save, d: Deed, text: string): Need => ({ text, have: s.ever.includes(d) ? 1 : 0, of: 1 });
const trees = (s: Save, of: number): Need => ({ text: `Plant ${of} trees`, have: s.log.length, of });
const glades = (s: Save, of: number): Need => ({ text: `Hold ${of} glades`, have: s.glades.length, of });
const finds = (s: Save, of: number): Need => ({ text: of === 1 ? 'Find something hidden in the grass' : `Find ${of} hidden keepsakes`, have: s.finds.length, of });
const places = (s: Save, of: number): Need => ({ text: of === 1 ? 'Follow a trail out to somewhere new' : `Find ${of} places beyond your forest`, have: s.places.length, of });
const pals = (s: Save, of: number): Need => ({ text: of === 1 ? 'Make a friend out beyond the forest' : `Make ${of} friends out beyond the forest`, have: PEOPLE.filter((p) => p.far && (s.bonds[p.id] ?? 0) >= FRIENDS).length, of });
const wonders = (s: Save, of: number): Need => ({ text: `Come across ${of} hidden wonders`, have: s.secrets.length, of });

/** What must be done to reach each level, and how many of each thing may then be built. */
export const LEVELS: Level[] = [
  { name: 'Newcomer', mins: 0, says: 'A lantern to see by, and a blanket to lie on', opens: ['scarf', 'glasses', 'oat'], caps: { lantern: 2, mat: 1 }, needs: () => [] },
  { name: 'Fire Keeper', mins: 4, says: 'You can build a campfire of your own, warm your hands at it, and pitch a tent. You can creep up on animals, and there is a knitted hat to wear', opens: ['warm', 'log', 'sneak', 'beanie', 'moss'], caps: { fire: 2, tent: 1 }, needs: (s) => [trees(s, 3)] },
  { name: 'Listener', mins: 12, says: 'You can take the boat out, toast bread on the fire, and build benches. There are headphones to wear', opens: ['board', 'toast', 'help', 'phones', 'rust'], caps: { bench: 2, lantern: 5, mat: 3 }, needs: (s) => [trees(s, 6), done(s, 'sit', 'Sit by your fire')] },
  { name: 'Cabin Builder', mins: 25, says: 'You can build a log cabin, brew hot drinks, and walk with people you meet. There is a shawl to wear', opens: ['mug', 'along', 'shawl'], caps: { cabin: 1 }, needs: (s) => [trees(s, 10), finds(s, 1)] },
  { name: 'Settler', mins: 45, says: 'You can build tables, rain barrels and another fire, and stroke an animal that trusts you. There is a sun hat to wear', opens: ['stroke', 'hat', 'dusk'], caps: { table: 2, barrel: 2, fire: 3, bench: 4, lantern: 9, tent: 2 }, needs: (s) => [done(s, 'sleep', 'Sleep out, or in your cabin, till morning'), glades(s, 2), places(s, 1)] },
  { name: 'Friend of the Wild', mins: 75, says: 'Animals that trust you will walk with you, and you can build a feeding basket', opens: ['follow'], caps: { basket: 1 }, needs: (s) => [finds(s, 3), { text: 'Let an animal get to know you', have: Math.min(2, Math.max(0, ...s.kin.map((k) => k.trust))), of: 2 }] },
  { name: 'Stone Layer', mins: 110, says: 'You can build a stone roundhouse, and wear a crown of flowers', opens: ['crown'], caps: { round: 1, fire: 4, barrel: 4 }, needs: (s) => [glades(s, 4), { text: 'Photograph 5 things for the field guide', have: Object.keys(s.guide).length, of: 5 }, places(s, 4)] },
  { name: 'Keeper', mins: 160, says: 'A second cabin, a second roundhouse, and more of everything', caps: { cabin: 2, round: 2, bench: 8, lantern: 16, table: 6, basket: 2, tent: 5, mat: 8 }, needs: (s) => [trees(s, 30), { text: 'Hear 5 fireside tunes', have: s.heard.length, of: 5 }, finds(s, 5), pals(s, 1), wonders(s, 4)] },
  { name: 'Heart of the Forest', mins: 240, says: 'Build as much as you like', caps: { cabin: 5, round: 5, fire: 5, barrel: 8, basket: 4 }, needs: (s) => [glades(s, 7), finds(s, 8), places(s, 8), wonders(s, 10)] },
];
/** How many of this may stand at a level; 0 while it is still to come. */
export function cap(kind: BuildKind, level: number): number {
  let n = 0;
  for (const l of LEVELS.slice(0, level + 1)) n = Math.max(n, l.caps[kind] ?? 0);
  return n;
}
/** The level that first allows this. */
export const opensAt = (kind: BuildKind) => LEVELS.findIndex((l) => l.caps[kind]);

export interface Progress { level: number; name: string; next: { name: string; says: string; needs: Need[]; share: number } | null }
export function progress(s: Save, grown = 0): Progress {
  const now = LEVELS[s.level], up = LEVELS[s.level + 1];
  if (!up) return { level: s.level, name: now.name, next: null };
  const needs = [{ text: `Spend ${up.mins} minutes in the forest`, have: Math.floor(s.lived / 60), of: up.mins }, ...up.needs(s, grown)].map((n) => ({ ...n, have: Math.min(n.have, n.of) }));
  return { level: s.level, name: now.name, next: { name: up.name, says: up.says, needs, share: needs.reduce((a, n) => a + n.have / n.of, 0) / needs.length } };
}
/** Move up if everything asked for is done. */
export function rise(s: Save, grown = 0): boolean {
  const p = progress(s, grown);
  if (!p.next || p.next.needs.some((n) => n.have < n.of)) return false;
  s.level++;
  return true;
}
/** Where a forest from before levels existed belongs: everything it could already build stays open. */
export const settled = (trees: number, held: number) => (!trees && held < 2 ? 0 : held >= 2 ? 6 : 3);

/** The level that opens a thing to do or wear; 0 if it was never closed. */
export const perkAt = (id: string) => Math.max(0, LEVELS.findIndex((l) => l.opens?.includes(id)));
/** When something still closed will open, in words; '' if it is open now. */
export function closed(id: string, s: Save): string {
  const at = perkAt(id);
  if (at <= s.level) return '';
  const left = Math.ceil(LEVELS[at].mins - s.lived / 60);
  return `Opens at level ${at + 1}, ${LEVELS[at].name}${left > 0 ? `: about ${left} more ${left === 1 ? 'minute' : 'minutes'} in the forest` : ''}`;
}
