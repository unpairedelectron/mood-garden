// Settling in. The forest opens a little at a time: some hours lived there, and
// a few things done, before the next thing can be built. Nothing is ever lost.

import type { BuildKind, Save } from './state';
import type { Deed } from './wishes';

export interface Need { text: string; have: number; of: number }
interface Level { name: string; /** Minutes lived in the forest. */ mins: number; says: string; caps: Partial<Record<BuildKind, number>>; needs: (s: Save, grown: number) => Need[] }
const done = (s: Save, d: Deed, text: string): Need => ({ text, have: s.ever.includes(d) ? 1 : 0, of: 1 });
const trees = (s: Save, of: number): Need => ({ text: `Plant ${of} trees`, have: s.log.length, of });
const glades = (s: Save, of: number): Need => ({ text: `Hold ${of} glades`, have: s.glades.length, of });
const finds = (s: Save, of: number): Need => ({ text: of === 1 ? 'Find something hidden in the grass' : `Find ${of} hidden keepsakes`, have: s.finds.length, of });

/** What must be done to reach each level, and how many of each thing may then be built. */
export const LEVELS: Level[] = [
  { name: 'Newcomer', mins: 0, says: 'A lantern to see by, and a blanket to lie on', caps: { lantern: 2, mat: 1 }, needs: () => [] },
  { name: 'Fire Keeper', mins: 4, says: 'You can build a campfire and pitch a tent beside it', caps: { fire: 1, tent: 1 }, needs: (s) => [trees(s, 3)] },
  { name: 'Listener', mins: 12, says: 'You can build benches and more lanterns', caps: { bench: 2, lantern: 5, mat: 3 }, needs: (s) => [trees(s, 6), done(s, 'sit', 'Sit by your fire')] },
  { name: 'Cabin Builder', mins: 25, says: 'You can build a log cabin', caps: { cabin: 1 }, needs: (s) => [trees(s, 10), finds(s, 1)] },
  { name: 'Settler', mins: 45, says: 'You can build tables, rain barrels and a second fire', caps: { table: 2, barrel: 2, fire: 2, bench: 4, lantern: 9, tent: 2 }, needs: (s) => [done(s, 'sleep', 'Sleep out, or in your cabin, till morning'), glades(s, 2)] },
  { name: 'Friend of the Wild', mins: 75, says: 'You can build a feeding basket', caps: { basket: 1 }, needs: (s) => [finds(s, 3), { text: 'Let an animal get to know you', have: Math.min(2, Math.max(0, ...s.kin.map((k) => k.trust))), of: 2 }] },
  { name: 'Stone Layer', mins: 110, says: 'You can build a stone roundhouse', caps: { round: 1, fire: 3, barrel: 4 }, needs: (s) => [glades(s, 4), { text: 'Photograph 5 things for the field guide', have: Object.keys(s.guide).length, of: 5 }] },
  { name: 'Keeper', mins: 160, says: 'A second cabin, a second roundhouse, and more of everything', caps: { cabin: 2, round: 2, bench: 8, lantern: 16, table: 6, basket: 2, tent: 5, mat: 8 }, needs: (s) => [trees(s, 30), { text: 'Hear 5 fireside tunes', have: s.heard.length, of: 5 }, finds(s, 5)] },
  { name: 'Heart of the Forest', mins: 240, says: 'Build as much as you like', caps: { cabin: 5, round: 5, fire: 5, barrel: 8, basket: 4 }, needs: (s) => [glades(s, 7), finds(s, 8)] },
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
