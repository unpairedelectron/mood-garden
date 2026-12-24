// Save data for the grove.

import { grow } from './growing';
import { MOODS, MOOD_BY_ID, type MoodId } from './moods';
import { FRIENDS, PERSON, isPerson, type PersonId } from './cast';
import { BEFORE, SIGN } from './before';
import { tidyGifts, tidyLeft, type Gift, type Left } from './kind';
import { LIVES, LIVING, isLife, newLives, type Life, type LifeId } from './lives';
import { LEVELS, settled } from './levels';
import { mirror } from './native';
import { isPlace, isSecret, parcelOf, type PlaceId, type SecretId } from './places';
import { dry } from './terrain';
import type { Deed } from './wishes';
import { BARE, tidyWear, type Wear } from './wearing';

export interface TreeSave {
  id: number;
  mood: MoodId;
  note: string;
  planted: number;
  x: number;
  z: number;
  rot: number;
  /** 0 = just planted, 1 = full grown. */
  growth: number;
  /** When it was last watered. */
  drank?: number;
  /** When words left with a sorrow were unfolded again, and what you said back. */
  read?: number;
  back?: string;
  /** When it last asked whether you were ready. */
  asked?: number;
}
export type BuildKind = 'cabin' | 'round' | 'fire' | 'lantern' | 'bench' | 'table' | 'barrel' | 'basket' | 'tent' | 'mat';
export interface BuildSave { id: number; kind: BuildKind; x: number; z: number; rot: number; made: number }
export const FIND_IDS = ['lamp', 'tea', 'spyglass', 'clock', 'radio', 'compass', 'chest', 'ukulele', 'rocker'] as const;
export type FindId = (typeof FIND_IDS)[number];
/** An animal that has come to know you. */
export interface Kin { kind: 'deer' | 'stag' | 'fox'; name: string; trust: number; fed: number }
export interface Settings {
  quality: 'auto' | 'low' | 'medium' | 'high';
  /** drift: the day moves on while you watch. clock: always your real time. */
  time: 'drift' | 'clock';
  hemisphere: 'north' | 'south';
  season: 'auto' | 'spring' | 'summer' | 'autumn';
  music: boolean;
  text: 'normal' | 'large' | 'larger';
  motion: 'full' | 'calm';
  hand: 'left' | 'right';
  look: 'slow' | 'normal' | 'fast';
  buzz: boolean;
  power: 'smooth' | 'saver';
  /** How you walk about: seen from just behind, or through your own eyes. */
  ground: 'behind' | 'eyes';
}
export interface Save {
  v: 2;
  trees: TreeSave[];
  nextId: number;
  px: number;
  pz: number;
  yaw: number;
  lastSeen: number;
  sound: boolean;
  /** Creatures the player has already been told about. */
  met: string[];
  tutorial: number;
  settings: Settings;
  /** Everything ever felt here, kept even when a tree is let go: [time, mood]. */
  log: [number, MoodId][];
  /** Trodden ground, packed 4 bits per cell. */
  paths: string;
  builds: BuildSave[];
  /** Glades the player holds. */
  glades: string[];
  /** What friends see: a forest name and a short name for you. */
  forestName: string;
  nick: string;
  /** Whether friends may visit. */
  open: boolean;
  kin: Kin[];
  /** Today's three small wishes. */
  day: { key: string; ids: Deed[]; done: Deed[] };
  /** Sky lanterns ready to release. */
  lanterns: number;
  /** Field guide pages, each with the album picture that fills it. */
  guide: Record<string, number>;
  /** Wonders already seen in the sky. */
  sky: string[];
  /** Who you are here; empty until chosen. */
  who: PersonId | '';
  /** Seconds spent in the forest. */
  lived: number;
  level: number;
  /** Everything done at least once. */
  ever: Deed[];
  finds: FindId[];
  /** Fireside pieces heard to know them again. */
  heard: string[];
  /** Old seeds from the chest: trees that start half grown. */
  seeds: number;
  /** The day the chest was last opened, and when tea was last had. */
  chest: string;
  tea: number;
  /** What you have on. */
  wear: Wear;
  /** How many talks you have had with each person. */
  bonds: Record<string, number>;
  /** Out beyond the forest: places reached, wonders found, people greeted. */
  places: PlaceId[];
  secrets: SecretId[];
  folk: PersonId[];
  /** Whose parcel you are carrying, and whose have arrived. */
  parcel: PersonId | '';
  sent: PersonId[];
  /** Most skips of one stone. */
  skim: number;
  /** Biscuit: 0 lost, 1 at your heel, 2 home again. */
  dog: 0 | 1 | 2;
  /** The days of the last chess move, ribbon tied, and gnome met. */
  chess: string;
  ribbon: string;
  gnome: string;
  /** How far the first evening has got (see evening.ts). */
  eve: number;
  /** The day your forest last showed you round. */
  homed: string;
  /** When you first came here. */
  begun: number;
  /** How far each of the three has got with their story. */
  lives: Record<LifeId, Life>;
  /** Whose pages you have found, of those who lived here before; and what you wrote in the book yourself (1 is the first line). */
  pages: PersonId[];
  signed: number;
  /** What strangers have left here, what you have left elsewhere, and every gift that ever arrived. */
  gifts: Gift[];
  left: Left[];
  had: string[];
  /** Circles you have sat in, and how many people you shared them with. */
  breathed: [number, number];
  /** Seeds given to you in a circle, waiting for you to be home. */
  handed: { mood: MoodId; note: string }[];
}

export const KEY = 'moodgarden.grove.v1';
export const GARDEN_RADIUS = 74;
/** Room for trees: each glade beyond the first adds some. */
export const maxTrees = (s: Save) => 120 + 10 * (s.glades.length - 1);

/** A first guess from the time zone; it can be changed in Settings. */
function guessHemisphere(): 'north' | 'south' {
  try {
    const now = new Date();
    const jan = new Date(now.getFullYear(), 0, 1).getTimezoneOffset();
    const jul = new Date(now.getFullYear(), 6, 1).getTimezoneOffset();
    if (jan !== jul) return jan < jul ? 'south' : 'north'; // whoever is on summer time in January is south
    return /^(Australia|Antarctica)|Auckland|Johannesburg|Sao_Paulo|Buenos|Santiago|Lima|Jakarta|Maputo|Harare/.test(Intl.DateTimeFormat().resolvedOptions().timeZone) ? 'south' : 'north';
  } catch {
    return 'north';
  }
}

export function freshSave(): Save {
  return {
    v: 2, trees: [], nextId: 1, px: 0, pz: 6, yaw: 0.55, lastSeen: Date.now(), sound: true, met: [], tutorial: 0,
    settings: { quality: 'auto', time: 'drift', hemisphere: guessHemisphere(), season: 'auto', music: true, text: 'normal', motion: calmMotion() ? 'calm' : 'full', hand: 'left', look: 'normal', buzz: true, power: 'smooth', ground: 'behind' }, log: [], paths: '',
    builds: [], glades: ['home'], forestName: '', nick: '', open: false, kin: [], day: { key: '', ids: [], done: [] }, lanterns: 1, guide: {}, sky: [],
    who: '', lived: 0, level: 0, ever: [], finds: [], heard: [], seeds: 0, chest: '', tea: 0, wear: { ...BARE }, bonds: {},
    places: [], secrets: [], folk: [], parcel: '', sent: [], skim: 0, dog: 0, chess: '', ribbon: '', gnome: '', eve: 0, homed: '',
    begun: 0, lives: newLives(), pages: [], signed: 0, gifts: [], left: [], had: [], breathed: [0, 0], handed: [],
  };
}
const calmMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const BUILD_KINDS: readonly BuildKind[] = ['cabin', 'round', 'fire', 'lantern', 'bench', 'table', 'barrel', 'basket', 'tent', 'mat'];
const CHOICES: { [K in keyof Settings]: readonly Settings[K][] } = {
  quality: ['auto', 'low', 'medium', 'high'], time: ['drift', 'clock'], hemisphere: ['north', 'south'], season: ['auto', 'spring', 'summer', 'autumn'], music: [true, false],
  text: ['normal', 'large', 'larger'], motion: ['full', 'calm'], hand: ['left', 'right'], look: ['slow', 'normal', 'fast'], buzz: [true, false], power: ['smooth', 'saver'], ground: ['behind', 'eyes'],
};
const num = (v: unknown, d: number, lo = -1e15, hi = 1e15) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const arr = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((q) => q !== null && typeof q === 'object') : []);
const words = (v: unknown, max: number) => (Array.isArray(v) ? [...new Set(v.filter((q): q is string => typeof q === 'string' && q.length < 24))].slice(0, max) : []);

/** Read a save from any source, old or damaged, and keep every part that makes sense. Null if it is not a save. */
export function tidy(raw: unknown): Save | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  if (s.v !== 2 || !Array.isArray(s.trees)) return null;
  const f = freshSave(), ids = new Set<number>();
  const uid = (v: unknown) => {
    let id = Math.floor(num(v, 0, 0));
    while (!id || ids.has(id)) id = Math.max(0, ...ids) + 1;
    ids.add(id);
    return id;
  };
  const spot = (q: Record<string, unknown>): [number, number] => dry(num(q.x, 0, -GARDEN_RADIUS, GARDEN_RADIUS), num(q.z, 0, -GARDEN_RADIUS, GARDEN_RADIUS), 2);
  const trees = arr(s.trees).filter((t) => typeof t.mood === 'string' && Object.hasOwn(MOOD_BY_ID, t.mood)).slice(0, 200).map((t): TreeSave => {
    const [x, z] = spot(t);
    return { id: uid(t.id), mood: t.mood as MoodId, note: str(t.note, 120), planted: num(t.planted, Date.now(), 0), x, z, rot: num(t.rot, 0), growth: num(t.growth, 1, 0, 1), ...(num(t.drank, 0, 0) ? { drank: num(t.drank, 0, 0) } : {}), ...(num(t.read, 0, 0) ? { read: num(t.read, 0, 0) } : {}), ...(str(t.back, 120) ? { back: str(t.back, 120) } : {}), ...(num(t.asked, 0, 0) ? { asked: num(t.asked, 0, 0) } : {}) };
  });
  const builds = arr(s.builds).filter((b) => BUILD_KINDS.includes(b.kind as BuildKind)).slice(0, 72).map((b): BuildSave => {
    const [x, z] = spot(b);
    return { id: uid(b.id), kind: b.kind as BuildKind, x, z, rot: num(b.rot, 0), made: num(b.made, 0, 0) };
  });
  const settings = { ...f.settings } as Record<string, unknown>, old = (s.settings ?? {}) as Record<string, unknown>;
  for (const [k, list] of Object.entries(CHOICES)) if ((list as readonly unknown[]).includes(old[k])) settings[k] = old[k];
  const log = Array.isArray(s.log)
    ? s.log.filter((q): q is [number, MoodId] => Array.isArray(q) && Number.isFinite(q[0]) && typeof q[1] === 'string' && Object.hasOwn(MOOD_BY_ID, q[1])).slice(-4000)
    : trees.map((t): [number, MoodId] => [t.planted, t.mood]);
  const guide: Record<string, number> = {};
  if (s.guide && typeof s.guide === 'object') for (const [k, v] of Object.entries(s.guide)) if (k.length < 16 && Number.isInteger(v)) guide[k] = v as number;
  const bonds: Record<string, number> = {};
  if (s.bonds && typeof s.bonds === 'object') for (const [k, v] of Object.entries(s.bonds)) if (isPerson(k)) bonds[k] = Math.floor(num(v, 0, 0, 999));
  const told = (s.lives ?? {}) as Record<string, Record<string, unknown> | undefined>, lives = newLives();
  for (const id of LIVING) {
    const l = told[id] ?? {};
    lives[id] = { n: Math.floor(num(l.n, 0, 0, LIVES[id].tells.length)), day: str(l.day, 12), tree: Math.floor(num(l.tree, Math.max(0, ...trees.map((t) => t.id)), 0)), small: Math.floor(num(l.small, 0, 0, 99)) };
  }
  // A forest from before the pages: whoever was your friend out there is known already, and can still be you.
  const pages = Array.isArray(s.pages) ? words(s.pages, 20) : BEFORE.map((p) => p.id).filter((id) => (bonds[id] ?? 0) >= FRIENDS || s.who === id);
  const day = (s.day ?? {}) as Record<string, unknown>;
  const held = [...new Set(['home', ...words(s.glades, 9)])];
  const level = Math.floor(num(s.level, settled(trees.length, held.length), 0, LEVELS.length - 1));
  const [px, pz] = dry(num(s.px, f.px, -212, 212), num(s.pz, f.pz, -212, 212));
  return {
    v: 2, trees, builds, settings: settings as unknown as Settings, log, guide, px, pz, yaw: num(s.yaw, f.yaw),
    nextId: Math.max(num(s.nextId, 1, 1), 1 + Math.max(0, ...ids)), lastSeen: Math.min(Date.now(), num(s.lastSeen, Date.now(), 0)), sound: s.sound !== false,
    met: words(s.met, 90), sky: words(s.sky, 10), tutorial: num(s.tutorial, 0, 0, 9), paths: str(s.paths, 60000),
    glades: held, forestName: str(s.forestName, 24), nick: str(s.nick, 16), open: s.open === true,
    kin: arr(s.kin).filter((k) => ['deer', 'stag', 'fox'].includes(k.kind as string)).slice(0, 8).map((k) => ({ kind: k.kind as Kin['kind'], name: str(k.name, 16), trust: num(k.trust, 0, 0, 9), fed: num(k.fed, 0, 0) })),
    day: { key: str(day.key, 12), ids: words(day.ids, 3) as Deed[], done: words(day.done, 3) as Deed[] }, lanterns: num(s.lanterns, 1, 0, 30),
    who: isPerson(s.who) && !isLife(s.who) ? s.who : '', level, lived: Math.max(LEVELS[level].mins * 60, num(s.lived, 0, 0)), ever: words(s.ever, 40) as Deed[], finds: words(s.finds, 12).filter((f): f is FindId => (FIND_IDS as readonly string[]).includes(f)), heard: words(s.heard, 20),
    seeds: Math.floor(num(s.seeds, 0, 0, 20)), chest: str(s.chest, 12), tea: num(s.tea, 0, 0), wear: tidyWear(s.wear), bonds,
    places: words(s.places, 20).filter(isPlace), secrets: words(s.secrets, 30).filter(isSecret), folk: words(s.folk, 30).filter(isPerson), parcel: isPerson(s.parcel) && parcelOf(s.parcel) ? s.parcel : '', sent: words(s.sent, 20).filter((q): q is PersonId => isPerson(q) && !!parcelOf(q)),
    skim: Math.floor(num(s.skim, 0, 0, 99)), dog: Math.floor(num(s.dog, 0, 0, 2)) as 0 | 1 | 2, chess: str(s.chess, 12), ribbon: str(s.ribbon, 12), gnome: str(s.gnome, 12),
    eve: Math.floor(num(s.eve, isPerson(s.who) || trees.length ? 10 : 0, 0, 10)), homed: str(s.homed, 12),
    begun: Math.min(Date.now(), num(s.begun, isPerson(s.who) || trees.length ? Math.min(Date.now(), ...log.map(([t]) => t).filter((t) => t > 0)) : 0, 0)), lives,
    pages: pages.filter((q): q is PersonId => isPerson(q) && !!PERSON[q].far), signed: Math.floor(num(s.signed, 0, 0, SIGN.length)),
    gifts: tidyGifts(s.gifts), left: tidyLeft(s.left), breathed: Array.isArray(s.breathed) ? [num(s.breathed[0], 0, 0), num(s.breathed[1], 0, 0)] : [0, 0], handed: Array.isArray(s.handed) ? s.handed.filter((q) => q && MOODS.some((m) => m.id === q.mood)).slice(0, 12).map((q) => ({ mood: q.mood, note: str(q.note, 120) })) : [], had: Array.isArray(s.had) ? [...new Set(s.had.filter((q): q is string => typeof q === 'string' && q.length < 90))].slice(-200) : [],
  };
}

const read = (key: string): Save | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? tidy(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
};
/** The forest on this device. If it is damaged, the copy from the last good start steps in. */
export function loadSave(): Save {
  const main = read(KEY), save = main ?? read(KEY + '.bak');
  if (main) {
    try {
      localStorage.setItem(KEY + '.bak', JSON.stringify(main));
    } catch {
      /* storage is full or unavailable */
    }
  }
  return save ?? freshSave();
}
/** False once the device refuses to keep the forest, so the player can be told. */
export let saving = true;
export function writeSave(s: Save, seen = Date.now()) {
  s.lastSeen = seen;
  const text = JSON.stringify(s);
  try {
    localStorage.setItem(KEY, text);
    saving = true;
  } catch {
    saving = false;
  }
  mirror(KEY, text);
}
export function clearSave() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(KEY + '.bak');
  } catch {
    /* storage unavailable */
  }
  mirror(KEY, '');
}
export interface Away { hours: number; grown: number; /** How big each tree was when you left. */ was: Map<number, number> }
/** Trees keep growing while the app is closed. */
export function applyAway(s: Save): Away {
  const away = Math.max(0, (Date.now() - s.lastSeen) / 1000), was = new Map<number, number>();
  let grown = 0;
  for (const t of s.trees) {
    was.set(t.id, t.growth);
    t.growth = grow(t.growth, away);
    if (was.get(t.id)! < 1 && t.growth >= 1) grown++;
  }
  return { hours: away / 3600, grown, was };
}
export const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
