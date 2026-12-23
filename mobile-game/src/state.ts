// Save data for the grove.

import type { MoodId } from './moods';
import { dry } from './terrain';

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
}
export type BuildKind = 'cabin' | 'round' | 'fire' | 'lantern' | 'bench' | 'table' | 'barrel' | 'basket';
export interface BuildSave { id: number; kind: BuildKind; x: number; z: number; rot: number; made: number }
export interface Settings {
  quality: 'auto' | 'low' | 'medium' | 'high';
  /** drift: the day moves on while you watch. clock: always your real time. */
  time: 'drift' | 'clock';
  hemisphere: 'north' | 'south';
  season: 'auto' | 'spring' | 'summer' | 'autumn';
  music: boolean;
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
}

const KEY = 'moodgarden.grove.v1';
/** Seconds of play (or away time) for a tree to reach full size. */
export const GROW_SECONDS = 300;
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
    settings: { quality: 'auto', time: 'drift', hemisphere: guessHemisphere(), season: 'auto', music: true }, log: [], paths: '',
    builds: [], glades: ['home'], forestName: '', nick: '', open: false,
  };
}
export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Save>;
      if (s.v === 2 && Array.isArray(s.trees)) {
        const f = freshSave();
        const out: Save = { ...f, ...s, settings: { ...f.settings, ...s.settings } } as Save;
        // Groves from before the pond existed: move any drowned tree to the bank, and seed the log.
        for (const t of out.trees) [t.x, t.z] = dry(t.x, t.z, 2);
        [out.px, out.pz] = dry(out.px, out.pz);
        if (!['auto', 'spring', 'summer', 'autumn'].includes(out.settings.season)) out.settings.season = 'auto';
        if (!s.log) out.log = out.trees.map((t) => [t.planted, t.mood]);
        return out;
      }
    }
  } catch {
    /* storage unavailable or corrupt */
  }
  return freshSave();
}
export function writeSave(s: Save) {
  s.lastSeen = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
}
export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}
/** Trees keep growing while the app is closed (capped at a day). Returns how many matured. */
export function applyAway(s: Save): number {
  const away = Math.min(24 * 3600, Math.max(0, (Date.now() - s.lastSeen) / 1000));
  let grown = 0;
  for (const t of s.trees) {
    const before = t.growth;
    t.growth = Math.min(1, t.growth + away / GROW_SECONDS);
    if (before < 1 && t.growth >= 1) grown++;
  }
  return grown;
}
export const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
