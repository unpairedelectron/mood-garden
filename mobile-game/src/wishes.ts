// Three small things to do each day. No streaks, nothing lost by missing a day.
// Finishing all three gives you a sky lantern to release at night.

import type { Save } from './state';

export type Deed = 'beyond' | 'swing' | 'hay' | 'skim' | 'soak' | 'plant' | 'photo' | 'animal' | 'sit' | 'breathe' | 'row' | 'water' | 'lookout' | 'feed' | 'sunrise' | 'night' | 'above' | 'far' | 'sleep' | 'walk' | 'talk' | 'help' | 'sneak' | 'stroke' | 'tend' | 'smell' | 'toast' | 'stars';
interface Wish { id: Deed; text: string; when?: (s: Save, grown: number) => boolean }
const has = (...k: string[]) => (s: Save) => s.builds.some((b) => k.includes(b.kind));
const WISHES: Wish[] = [
  { id: 'plant', text: 'Plant how you feel' },
  { id: 'photo', text: 'Take a picture you like' },
  { id: 'row', text: 'Take the boat out on the pond', when: (s) => s.level >= 2 },
  { id: 'lookout', text: 'Climb to the lookout' },
  { id: 'above', text: 'See your forest from the sky' },
  { id: 'water', text: 'Stand by the water at dusk or dawn' },
  { id: 'walk', text: 'Walk three hundred paces' },
  { id: 'far', text: 'Visit a glade you do not hold yet', when: (s) => s.glades.length < 9 },
  { id: 'animal', text: 'Photograph an animal', when: (_s, g) => g >= 2 },
  { id: 'feed', text: 'Offer an apple to an animal', when: (_s, g) => g >= 8 },
  { id: 'sneak', text: 'Creep up on an animal without startling it', when: (s, g) => g >= 2 && s.level >= 1 },
  { id: 'talk', text: 'Talk with someone you meet' },
  { id: 'help', text: 'Do someone a small favour', when: (s) => s.level >= 2 },
  { id: 'tend', text: 'Look after a tree: water it, or rest a hand on it' },
  { id: 'smell', text: 'Stop and smell the flowers' },
  { id: 'toast', text: 'Toast bread over a fire', when: (s) => s.level >= 2 && has('fire')(s) },
  { id: 'stars', text: 'Lie back and look at the sky' },
  { id: 'night', text: 'Be out under the stars' },
  { id: 'sunrise', text: 'Watch the sun come up' },
  { id: 'sit', text: 'Sit by a fire', when: has('fire') },
  { id: 'breathe', text: 'Breathe with the fire for a minute', when: has('fire') },
  { id: 'beyond', text: 'Walk somewhere beyond your forest' },
  { id: 'swing', text: 'Sit on the swing under Grandmother Tree', when: (s) => s.places.includes('tree') },
  { id: 'hay', text: 'Lie down in the hay at Linden Farm', when: (s) => s.places.includes('farm') },
  { id: 'skim', text: 'Skim a stone across Long Lake', when: (s) => s.places.includes('lake') },
  { id: 'soak', text: 'Put your feet in the Warm Springs', when: (s) => s.places.includes('springs') },
  { id: 'sleep', text: 'Sleep till morning', when: has('cabin', 'round', 'tent') },
];
const TEXT = Object.fromEntries(WISHES.map((w) => [w.id, w.text])) as Record<Deed, string>;
export const wishText = (d: Deed) => TEXT[d] ?? '';

export const dayKey = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;

/** Deal today's three, the same ones all day long. */
export function today(s: Save, grown: number): Save['day'] {
  const key = dayKey();
  if (s.day.key === key && s.day.ids.length === 3 && s.day.ids.every((d) => TEXT[d])) return s.day;
  let seed = [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const pool = WISHES.filter((w) => w.id !== 'plant' && (!w.when || w.when(s, grown)));
  const ids: Deed[] = ['plant'];
  while (ids.length < 3) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    ids.push(pool.splice((seed >>> 8) % pool.length, 1)[0].id);
  }
  return (s.day = { key, ids, done: [] });
}
/** Note a deed. Returns what it changed. */
export function deed(s: Save, d: Deed, grown: number): 'none' | 'one' | 'all' {
  if (!s.ever.includes(d)) s.ever.push(d);
  const t = today(s, grown);
  if (!t.ids.includes(d) || t.done.includes(d)) return 'none';
  t.done.push(d);
  if (t.done.length < 3) return 'one';
  s.lanterns = Math.min(30, s.lanterns + 1);
  return 'all';
}
