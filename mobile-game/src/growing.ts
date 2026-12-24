// How a tree grows: in real days, whether or not you are here. A minute brings it
// out of the ground, a night takes it over your head, and a week makes it a tree.

const MIN = 60, HOUR = 3600, DAY = 24 * HOUR;
/** From this size, to this size, in this many seconds. */
const LEGS: [number, number, number][] = [
  [0, 0.03, 40],
  [0.03, 0.2, 20 * HOUR],
  [0.2, 0.6, 2.5 * DAY],
  [0.6, 1, 3.5 * DAY],
];
/** Tall enough to shelter something. */
export const STANDS = 0.3;
/** What one watering is worth, and how long before it can drink again. */
export const DRINK = 6 * HOUR, THIRST = 5 * HOUR;

/** The size of a tree after some more time. */
export function grow(size: number, secs: number): number {
  for (const [a, b, len] of LEGS) {
    if (size >= b) continue;
    const at = Math.max(0, (size - a) / (b - a)), need = (1 - at) * len;
    if (secs < need) return a + (b - a) * (at + secs / len);
    secs -= need;
    size = b;
  }
  return size;
}
/** Seconds until it is full grown. */
export function left(size: number): number {
  let s = 0;
  for (const [a, b, len] of LEGS) if (size < b) s += (1 - Math.max(0, (size - a) / (b - a))) * len;
  return s;
}
export function sizeWord(g: number): string {
  return g >= 1 ? 'full grown' : g >= 0.6 ? 'nearly grown' : g >= 0.15 ? 'a young tree' : g >= 0.03 ? 'a sapling' : 'just come up';
}
/** How long until it is grown, the way you would say it. */
export function wait(g: number): string {
  const s = left(g), d = Math.round(s / DAY);
  return s <= 0 ? '' : d > 1 ? `about ${d} days` : s > 12 * HOUR ? 'about a day' : s > 90 * MIN ? 'a few hours' : 'a little while';
}
/** "yesterday", "nine days ago", "in March". */
export function since(then: number, now = Date.now()): string {
  const a = new Date(then), b = new Date(now), d = Math.round((new Date(b).setHours(12, 0, 0, 0) - new Date(a).setHours(12, 0, 0, 0)) / 864e5);
  const n = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d <= 10) return `${n[d]} days ago`;
  if (d < 28) return `${n[Math.round(d / 7)]} weeks ago`;
  const month = a.toLocaleDateString('en', { month: 'long' });
  return d < 330 ? `in ${month}` : `in ${month} ${a.getFullYear()}`;
}
