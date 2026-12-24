import { describe, expect, it } from 'vitest';
import { PEOPLE, FRIENDS, mayBe } from '../../src/cast';
import { EDGE, PARCELS, PLACES, SECRETS, TRAILS, gnomeAt, isPlace, isSecret } from '../../src/places';
import { freshSave, tidy } from '../../src/state';
import { HAIL, TALKS } from '../../src/talk';
import { heightAt, shore } from '../../src/terrain';

describe('the land beyond', () => {
  it('has a home for everyone who lives there', () => {
    const far = PEOPLE.filter((p) => p.far);
    expect(far).toHaveLength(9);
    for (const p of far) {
      expect(PLACES.map((q) => q.name), p.id).toContain(p.far);
      expect(HAIL[p.id]?.length, p.id).toBe(2);
      expect(PARCELS.some((q) => q.from === p.id), p.id).toBe(true);
    }
    expect(Object.keys(TALKS).length).toBeGreaterThan(0);
  });
  it('is inside the edge and joined up by trails', () => {
    for (const p of PLACES) {
      expect(Math.hypot(p.x, p.z)).toBeLessThan(EDGE - 20);
      expect(TRAILS.some((t) => t.to === p.id), p.id).toBe(true);
    }
    for (const t of TRAILS) for (const [x, z] of t.pts) expect(Number.isFinite(heightAt(x, z))).toBe(true);
  });
  it('gives every wonder a hint, and no two the same', () => {
    expect(new Set(SECRETS.map((q) => q.id)).size).toBe(SECRETS.length);
    expect(new Set(SECRETS.map((q) => q.hint)).size).toBe(SECRETS.length);
    for (const q of SECRETS) for (const s of [q.hint, q.about, q.do]) expect(s.trim().length, q.id).toBeGreaterThan(5);
  });
  it('never puts the gnome in the water', () => {
    for (let d = 0; d < 400; d++) {
      const [x, z] = gnomeAt(new Date(2027, 0, 1 + d).toISOString().slice(0, 10));
      expect(shore(x, z), String(d)).toBeGreaterThan(0.2);
      expect(Math.hypot(x, z)).toBeLessThan(EDGE);
    }
  });
  it('carries each parcel to somebody else', () => {
    for (const q of PARCELS) expect(q.from).not.toBe(q.to);
  });
  it('lets you be a neighbour once you are friends', () => {
    expect(mayBe('mira', {})).toBe(true);
    expect(mayBe('walt', { walt: FRIENDS - 1 })).toBe(false);
    expect(mayBe('walt', { walt: FRIENDS })).toBe(true);
  });
  it('keeps what you found, and drops what does not exist', () => {
    const s = tidy({ ...freshSave(), places: ['falls', 'atlantis', 'falls', 3], secrets: ['tv', 'x', null], folk: 'walt', parcel: 'nobody', dog: 99, skim: -4 })!;
    expect(s.places).toEqual(['falls']);
    expect(s.secrets).toEqual(['tv']);
    expect(s.folk).toEqual([]);
    expect(s.parcel).toBe('');
    expect([0, 1, 2]).toContain(s.dog);
    expect(s.skim).toBeGreaterThanOrEqual(0);
    expect(s.places.every(isPlace) && s.secrets.every(isSecret)).toBe(true);
  });
});
