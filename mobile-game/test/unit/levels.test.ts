import { describe, expect, it } from 'vitest';
import { BUILD_KINDS, freshSave, tidy, type Save } from '../../src/state';
import { LEVELS, cap, opensAt, progress, rise } from '../../src/levels';

const lived = (s: Save, m: number) => ({ ...s, lived: m * 60 });
describe('settling in', () => {
  it('starts with a lantern and a blanket, nothing else', () => {
    const s = freshSave();
    expect(BUILD_KINDS.filter((k) => cap(k, s.level) > 0)).toEqual(['lantern', 'mat']);
  });
  it('needs both time and deeds', () => {
    const s = freshSave();
    s.log = [[1, 'joy'], [2, 'calm'], [3, 'love']];
    expect(rise(s)).toBe(false);
    s.lived = 4 * 60;
    expect(rise(s)).toBe(true);
    expect(s.level).toBe(1);
    expect(rise(lived(s, 999))).toBe(false); // hours alone are not enough
  });
  it('opens everything in the end, never takes back, and never asks for something still locked', () => {
    for (const k of BUILD_KINDS) {
      expect(opensAt(k)).toBeGreaterThanOrEqual(0);
      for (let l = 1; l < LEVELS.length; l++) expect(cap(k, l)).toBeGreaterThanOrEqual(cap(k, l - 1));
    }
    LEVELS.reduce((m, l) => (expect(l.mins).toBeGreaterThanOrEqual(m), l.mins), 0);
    const asks = (l: number) => LEVELS[l].needs(freshSave(), 0).map((n) => n.text).join();
    expect(asks(opensAt('fire'))).not.toMatch(/fire/);
    expect(asks(opensAt('cabin'))).not.toMatch(/cabin/);
    for (let l = 0; l < LEVELS.length; l++) {
      if (/your fire/.test(asks(l))) expect(l).toBeGreaterThan(opensAt('fire'));
      if (/your cabin/.test(asks(l))) expect(l).toBeGreaterThan(opensAt('cabin'));
    }
  });
  it('leaves older forests everything they could already build', () => {
    const old = (glades: string[]) => { const { level: _l, lived: _v, who: _w, finds: _f, ever: _e, ...s } = freshSave(); return tidy({ ...s, glades, trees: [{ mood: 'joy', x: 3, z: 3 }] })!; };
    const a = old(['home']), b = old(['home', 'east', 'south', 'west']);
    for (const k of ['cabin', 'fire', 'lantern'] as const) expect(cap(k, a.level)).toBeGreaterThan(0);
    for (const k of BUILD_KINDS) expect(cap(k, b.level)).toBeGreaterThan(0);
    expect(a.lived).toBe(LEVELS[a.level].mins * 60);
    expect(progress(a).next!.share).toBeLessThan(1);
  });
  it('mends damaged fields', () => {
    const s = tidy({ ...freshSave(), who: 'nobody', level: 99, lived: 'x', finds: ['lamp', 'gold', 'lamp'], ever: [3, 'sit'], seeds: 1e9, heard: null })!;
    expect([s.who, s.level, s.finds, s.ever, s.seeds, s.heard]).toEqual(['', LEVELS.length - 1, ['lamp'], ['sit'], 20, []]);
    expect(tidy(JSON.parse(JSON.stringify({ ...freshSave(), who: 'ren', level: 2, lived: 800, finds: ['tea'] })))).toMatchObject({ who: 'ren', level: 2, lived: 800, finds: ['tea'] });
  });
});
