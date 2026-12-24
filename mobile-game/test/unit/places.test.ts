import { describe, expect, it } from 'vitest';
import { BEFORE, doorOpens } from '../../src/before';
import { LEFT } from '../../src/beyond';
import { PEOPLE, PERSON, YOURS, mayBe } from '../../src/cast';
import { LIVING } from '../../src/lives';
import { EDGE, PARCELS, PLACE, PLACES, SECRETS, TRAILS, gnomeAt, isPlace, isSecret } from '../../src/places';
import { freshSave, tidy } from '../../src/state';
import { heightAt, shore } from '../../src/terrain';

describe('the land beyond', () => {
  it('was home to nine people, and each has a page, a reason and something undelivered', () => {
    const far = PEOPLE.filter((p) => p.far);
    expect(BEFORE.map((p) => p.id).sort()).toEqual(far.map((p) => p.id).sort());
    expect(new Set(BEFORE.map((p) => p.left)).size).toBe(9); // every keepsake was somebody's
    for (const p of BEFORE) {
      expect(PLACE[p.place].name, p.id).toBe(PERSON[p.id].far);
      expect(PARCELS.filter((q) => q.from === p.id).length, p.id).toBe(1);
      expect(PARCELS.filter((q) => q.to === p.id).length, p.id).toBe(1);
      expect(LEFT.some((q) => q.id === p.id && shore(q.x, q.z) > 0.2 && Math.hypot(q.x - PLACE[p.place].x, q.z - PLACE[p.place].z) < PLACE[p.place].r + 8), p.id).toBe(true);
    }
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
  it('lets you walk as somebody once their page is found, and never as the three', () => {
    expect(mayBe('mira', [])).toBe(true);
    expect(mayBe('walt', ['mei'])).toBe(false);
    expect(mayBe('walt', ['walt'])).toBe(true);
    for (const id of LIVING) expect(mayBe(id, [id])).toBe(false);
    expect(YOURS).toHaveLength(18);
  });
  it('opens the small door only for somebody who knows all nine', () => {
    const all = BEFORE.map((p) => p.id);
    expect(doorOpens({ pages: all.slice(1) })).toBe(false);
    expect(doorOpens({ pages: all })).toBe(true);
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
