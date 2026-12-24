// What the lake accepts, and who sits with whom. No names and no words exist
// here: a person is a figure, a seat, a breath and a feeling.

import { LENGTH, PERIOD } from '../../src/session';

/** People in one circle, and people one lake will hold. */
export const CIRCLE = 12, FULL = 300;
/** Longest message anyone may send. */
export const LONGEST = 200;

export interface Told { /** Which timetable their game knows. */ v: number; /** When their circle begins. */ s: number; /** Breathing in. */ h: 0 | 1; /** What they give, or -1. */ g: number; /** Their seat. */ p: number; /** Who they walk as. */ w: string; /** What they have on. */ d: string }

const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
/** Read a message, or nothing if any part of it is not exactly what it should be. */
export function read(raw: string | ArrayBuffer, now: number): Told | null {
  if (typeof raw !== 'string' || raw.length > LONGEST) return null;
  let q: Record<string, unknown>;
  try {
    q = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!q || typeof q !== 'object') return null;
  const { v, s, h, g, p, w, d } = q, k = PERIOD * 1000;
  // Only circles on the timetable: the one that is on, or the next.
  if (!whole(s, now - (LENGTH + 90) * 1000, now + k + 30000) || s % k) return null;
  if (!whole(v, 1, 99) || !whole(h, 0, 1) || !whole(g, -1, 5) || !whole(p, 1, 21)) return null;
  if (typeof w !== 'string' || !/^[a-z]{2,12}$/.test(w) || typeof d !== 'string' || !/^\d{4}$/.test(d)) return null;
  return { v, s, h: h as 0 | 1, g, p, w, d };
}
/** Fill a circle before opening another, so that people meet. */
export function seatIn(sizes: Map<string, number>, v: number, s: number): string {
  let best = '', most = -1, n = 0;
  for (const [key, size] of sizes) {
    if (!key.startsWith(`${v}/${s}/`)) continue;
    n = Math.max(n, Number(key.split('/')[2]) + 1);
    if (size < CIRCLE && size > most) {
      best = key;
      most = size;
    }
  }
  return best || `${v}/${s}/${n}`;
}
/** A person breathes in and out twelve times a minute at the very most; this allows far more, and no floods. */
export class Patience {
  private left = 20;
  private at: number;
  constructor(now: number) {
    this.at = now;
  }
  allows(now: number): boolean {
    this.left = Math.min(20, this.left + ((now - this.at) / 1000) * 5);
    this.at = now;
    return --this.left >= 0;
  }
}
