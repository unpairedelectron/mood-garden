import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KEY, applyAway, freshSave, loadSave, tidy, writeSave, type Save } from '../../src/state';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
});
const planted = (n: number): Save => {
  const s = freshSave();
  for (let i = 0; i < n; i++) s.trees.push({ id: i + 1, mood: (['joy', 'calm', 'love', 'hope', 'courage', 'sorrow'] as const)[i % 6], note: `note ${i}`, planted: 1e12 + i, x: Math.cos(i) * 20, z: Math.sin(i) * 20, rot: i, growth: 0.5 });
  s.nextId = n + 1;
  return s;
};

describe('the save', () => {
  it('comes back as it was written', () => {
    const s = planted(12);
    s.kin.push({ kind: 'deer', name: 'Clover', trust: 3, fed: 5 });
    s.guide = { deer: 4, joy: -1 };
    writeSave(s);
    const back = loadSave();
    expect(back.trees).toEqual(s.trees);
    expect(back.kin).toEqual(s.kin);
    expect(back.guide).toEqual(s.guide);
  });
  it('keeps old saves that know nothing of newer features', () => {
    const { kin, day, lanterns, guide, sky, builds, glades, ...old } = planted(5) as Save & Record<string, unknown>;
    void [kin, day, lanterns, guide, sky, builds, glades];
    const s = tidy(old)!;
    expect(s.trees).toHaveLength(5);
    expect(s.glades).toEqual(['home']);
    expect(s.kin).toEqual([]);
  });
  it('falls back to the last good copy when the newest is damaged', () => {
    writeSave(planted(7));
    loadSave();
    store.set(KEY, store.get(KEY)!.slice(0, 200));
    expect(loadSave().trees).toHaveLength(7);
  });
  it('starts afresh when there is nothing to save from', () => {
    store.set(KEY, 'null');
    expect(loadSave().trees).toHaveLength(0);
  });
  it('refuses what is not a save', () => {
    for (const q of [null, 1, 'x', [], {}, { v: 1 }, { v: 2 }, { v: 2, trees: 'no' }]) expect(tidy(q)).toBeNull();
  });
  it('makes any damaged save safe to load', () => {
    const base = JSON.stringify({ ...planted(9), builds: [{ id: 3, kind: 'cabin', x: 1, z: 30, rot: 0, made: 1 }] });
    const junk = [null, -1, 1e300, 'x', [], {}, true, 'NaN'];
    let seed = 5;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let i = 0; i < 4000; i++) {
      const o = JSON.parse(base), keys = Object.keys(o);
      const at = rnd(3) ? o : rnd(2) ? o.trees[rnd(9)] : o.settings;
      const ks = at === o ? keys : Object.keys(at);
      const k = ks[rnd(ks.length)];
      if (at !== o || !['v', 'trees'].includes(k)) at[k] = junk[rnd(junk.length)];
      const s = tidy(o)!;
      expect(new Set([...s.trees, ...s.builds].map((q) => q.id)).size).toBe(s.trees.length + s.builds.length);
      for (const t of s.trees) if (![t.x, t.z, t.rot, t.growth, t.planted].every(Number.isFinite) || Math.hypot(t.x, t.z) > 110) throw new Error(JSON.stringify(t));
      expect(s.nextId).toBeGreaterThan(Math.max(0, ...s.trees.map((t) => t.id)));
      expect(['auto', 'low', 'medium', 'high']).toContain(s.settings.quality);
    }
  });
  it('grows trees while you are away, never past full height', () => {
    const s = planted(3);
    s.lastSeen = Date.now() - 864e5 * 3;
    applyAway(s);
    for (const t of s.trees) {
      expect(t.growth).toBeGreaterThan(0.5);
      expect(t.growth).toBeLessThanOrEqual(1.25);
    }
  });
});
