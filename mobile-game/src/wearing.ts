// What there is to wear, and how it is saved.

import type { PersonId } from './cast';

export const HEADS = ['none', 'phones', 'beanie', 'hat', 'crown'] as const;
export const FACES = ['none', 'glasses'] as const;
export const NECKS = ['none', 'shawl', 'scarf'] as const;
export const DYES = ['oat', 'moss', 'rust', 'dusk'] as const;
export interface Wear { head: (typeof HEADS)[number]; face: (typeof FACES)[number]; neck: (typeof NECKS)[number]; dye: (typeof DYES)[number] }
export const BARE: Wear = { head: 'none', face: 'none', neck: 'none', dye: 'oat' };
export const WEAR_NAMES: Record<string, string> = { none: 'Nothing', phones: 'Headphones', beanie: 'Knitted hat', hat: 'Sun hat', crown: 'Flower crown', glasses: 'Glasses', shawl: 'Shawl', scarf: 'Scarf', oat: 'Oat', moss: 'Moss', rust: 'Rust', dusk: 'Dusk' };
export const DYE_CSS: Record<Wear['dye'], string> = { oat: '#d8c7a4', moss: '#7d8a55', rust: '#b0643c', dusk: '#6f7f9c' };
/** What does not suit what someone already has on: a cap, a headscarf. */
export const CLASH: Partial<Record<PersonId, string[]>> = { kian: ['beanie', 'hat', 'crown'], noor: ['shawl', 'scarf'], rowan: ['shawl'] };
/** What of this actually shows on a person. */
export const suits = (id: PersonId, w: Wear): Wear => ({ ...w, head: CLASH[id]?.includes(w.head) ? 'none' : w.head, neck: CLASH[id]?.includes(w.neck) ? 'none' : w.neck });
const pick = <T extends string>(v: unknown, list: readonly T[]): T => (list.includes(v as T) ? (v as T) : list[0]);
/** Read what someone wears from a save or a friend, whatever state it is in. */
export function tidyWear(v: unknown): Wear {
  const w = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return { head: pick(w.head, HEADS), face: pick(w.face, FACES), neck: pick(w.neck, NECKS), dye: pick(w.dye, DYES) };
}
export const wearCode = (w: Wear) => `${HEADS.indexOf(w.head)}${FACES.indexOf(w.face)}${NECKS.indexOf(w.neck)}${DYES.indexOf(w.dye)}`;
export function readWear(code: unknown): Wear {
  const c = typeof code === 'string' && /^\d{4}$/.test(code) ? [...code].map(Number) : [0, 0, 0, 0];
  return { head: HEADS[c[0]] ?? 'none', face: FACES[c[1]] ?? 'none', neck: NECKS[c[2]] ?? 'none', dye: DYES[c[3]] ?? 'oat' };
}
