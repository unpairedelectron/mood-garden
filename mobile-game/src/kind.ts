// Kind strangers. You can leave one thing in someone's forest: a lantern, a
// bench, or one line chosen from this list. Nothing can be typed, nobody is
// named, and what travels is only a kind, the number of a line, and a place.

import type { Save } from './state';

export type GiftKind = 'lantern' | 'bench' | 'line';
export const GIFTS: { kind: GiftKind; name: string; about: string }[] = [
  { kind: 'lantern', name: 'A lantern', about: 'It will be lit when they wake up' },
  { kind: 'bench', name: 'A bench', about: 'Somewhere to sit, that was not there yesterday' },
  { kind: 'line', name: 'One gentle line', about: 'On a slip of paper, under a stone' },
];
/** The only things anyone can say. Add to the end: what travels is the number. */
export const LINES = [
  'I sat here a while. It helped. Thank you.',
  'You are doing better than you think.',
  'It is all right to rest now.',
  'Whatever it was, you got through today.',
  'Somebody was glad that this place exists.',
  'There is no hurry. There never was.',
  'I hope that somebody makes you laugh tomorrow.',
  'I walked round your trees. They are doing well, and so are you.',
  'Drink some water. Look at the sky. That is enough for now.',
  'It does get lighter. I came back to tell you that.',
  'You do not have to be useful today.',
  'I do not know you, and I wish you well.',
  'Be as kind to yourself as you are to this forest.',
  'The quiet here is a good one. You made it.',
  'I was having a hard day. Then I found your forest.',
  'Keep going, slowly. That counts.',
] as const;
/** Something left in your forest. */
export interface Gift { id: string; kind: GiftKind; line: number; x: number; z: number; at: number; seen: boolean }
/** Something you left in somebody else's. */
export interface Left { to: string; kind: GiftKind; line: number; x: number; z: number; at: number; thanked: boolean }
/** At most this many a day from you, one to a forest; and this many standing in yours. */
export const PER_DAY = 3, ROOM = 24, A_NIGHT = 2;
const DAY = 864e5;

const isKind = (v: unknown): v is GiftKind => v === 'lantern' || v === 'bench' || v === 'line';
const int = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const spot = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 80;
type Raw = Record<string, unknown>;
const list = (v: unknown, max: number): Raw[] => (Array.isArray(v) ? v.filter((q): q is Raw => !!q && typeof q === 'object').slice(-max) : []);

export const tidyGifts = (v: unknown): Gift[] => list(v, ROOM).filter((g) => typeof g.id === 'string' && g.id.length < 90 && isKind(g.kind) && int(g.line, 0, LINES.length - 1) && spot(g.x) && spot(g.z) && int(g.at, 0, 9e15))
  .map((g) => ({ id: g.id as string, kind: g.kind as GiftKind, line: g.line as number, x: g.x as number, z: g.z as number, at: g.at as number, seen: g.seen === true }));
export const tidyLeft = (v: unknown): Left[] => list(v, 30).filter((g) => typeof g.to === 'string' && g.to.length > 0 && g.to.length < 70 && isKind(g.kind) && int(g.line, 0, LINES.length - 1) && spot(g.x) && spot(g.z) && int(g.at, 0, 9e15))
  .map((g) => ({ to: g.to as string, kind: g.kind as GiftKind, line: g.line as number, x: g.x as number, z: g.z as number, at: g.at as number, thanked: g.thanked === true }));

/** Why nothing more can be left here today; '' if it can. */
export function mayLeave(left: Left[], to: string, now = Date.now()): string {
  const day = left.filter((g) => now - g.at < DAY * 0.8);
  if (day.some((g) => g.to === to)) return 'You have left something here today. Once is plenty.';
  return day.length >= PER_DAY ? 'You have been kind enough for one day. Come back tomorrow.' : '';
}

// ------------------------------------------------------- how it travels
export interface Sent { id: string; to: string; kind: GiftKind; line: number; x: number; z: number; at: number }
/** What goes on your own page for others to pick up: never a name, never a word of yours. */
export const pack = (left: Left[]) => left.slice(-20).map((g) => [g.to, GIFTS.findIndex((q) => q.kind === g.kind), g.line, Math.round(g.x * 10), Math.round(g.z * 10), g.at].join('|'));
/** Read somebody else's page. Anything that is not exactly a gift is dropped. */
export function unpack(from: string, v: unknown): Sent[] {
  if (!Array.isArray(v)) return [];
  return v.slice(-20).flatMap((g): Sent[] => {
    const part = typeof g === 'string' && g.length < 140 ? g.split('|') : [];
    if (part.length !== 6 || part.slice(1).some((q) => !/^-?\d{1,16}$/.test(q))) return [];
    const to = part[0], [k, line, x, z, at] = part.slice(1).map(Number);
    if (!to || to.length > 70 || !int(k, 0, GIFTS.length - 1) || !int(line, 0, LINES.length - 1) || !int(x, -800, 800) || !int(z, -800, 800) || !int(at, 0, 9e15)) return [];
    return [{ id: `${from}:${at}`, to, kind: GIFTS[k].kind, line, x: x / 10, z: z / 10, at }];
  });
}
/** The gifts on other people's pages that are for you and have not arrived yet: a couple each night, oldest first. */
export function arriving(sent: Sent[], me: string, s: Pick<Save, 'gifts' | 'had'>, now = Date.now()): Sent[] {
  const have = new Set([...s.had, ...s.gifts.map((g) => g.id)]);
  return sent.filter((g) => g.to === me && g.at <= now + 6e5 && now - g.at < 60 * DAY && !have.has(g.id)).sort((a, b) => a.at - b.at).slice(0, Math.max(0, Math.min(A_NIGHT, ROOM - s.gifts.length)));
}

/** For forests visited by code there is no page to leave it on: it goes back by hand, as a few letters. */
export function giftCode(g: { kind: GiftKind; line: number; x: number; z: number; at: number }): string {
  const n = [GIFTS.findIndex((q) => q.kind === g.kind), g.line, Math.round(g.x * 10) + 800, Math.round(g.z * 10) + 800, Math.floor(g.at / 6e4)].map((v) => v.toString(36));
  const body = n.join('-');
  return `MGK1-${body}-${check(body)}`;
}
const check = (s: string) => ([...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 1296).toString(36).padStart(2, '0');
export function readGift(code: string): Omit<Gift, 'seen'> | null {
  const m = /MGK1-([0-9a-z]+-[0-9a-z]+-[0-9a-z]+-[0-9a-z]+-[0-9a-z]+)-([0-9a-z]{2})(?![0-9a-z])/.exec(code);
  if (!m || check(m[1]) !== m[2]) return null;
  const [k, line, x, z, at] = m[1].split('-').map((v) => parseInt(v, 36));
  if (!int(k, 0, GIFTS.length - 1) || !int(line, 0, LINES.length - 1) || !int(x, 0, 1600) || !int(z, 0, 1600) || !int(at * 6e4, 0, 9e15)) return null;
  return { id: `code:${m[1]}`, kind: GIFTS[k].kind, line, x: (x - 800) / 10, z: (z - 800) / 10, at: at * 6e4 };
}
