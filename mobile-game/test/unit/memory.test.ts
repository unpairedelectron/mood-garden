import { describe, expect, it } from 'vitest';
import { flowering } from '../../src/evening';
import { PAIRS, TURNS, airOf, birdFor, bloom, ending, feel, folded, pairAt, story, turned } from '../../src/memory';
import { MOODS, type MoodId } from '../../src/moods';
import { freshSave, tidy, type TreeSave } from '../../src/state';

const DAY = 864e5, NOW = new Date(2027, 5, 1, 12).getTime();
let id = 0;
const tree = (mood: MoodId, ago: number, x = 0, z = 0, extra: Partial<TreeSave> = {}): TreeSave => ({ id: ++id, mood, note: '', planted: NOW - ago * DAY, x, z, rot: 0, growth: 1, ...extra });

describe('a sorrow comes into flower', () => {
  it('planted in March, it flowers in June, for about a month, and again the next year', () => {
    const t = { ...tree('sorrow', 0), planted: new Date(2027, 2, 9).getTime() }, on = (y: number, m: number, d: number) => bloom(t, new Date(y, m, d, 12).getTime());
    expect(on(2027, 4, 20)).toBe(0);
    expect(on(2027, 5, 10)).toBe(1);
    expect(on(2027, 7, 1)).toBe(0);
    expect(on(2028, 5, 10)).toBe(1);
  });
  it('is only for sorrow, and only once the tree has grown', () => {
    expect(bloom(tree('joy', TURNS + 9), NOW)).toBe(0);
    expect(bloom(tree('sorrow', TURNS + 9, 0, 0, { growth: 0.3 }), NOW)).toBe(0);
  });
  it('keeps the words folded until you ask, whatever the date', () => {
    const t = tree('sorrow', 400, 0, 0, { note: 'gone' });
    expect(turned(t, NOW) && folded(t)).toBe(true);
    expect(folded({ ...t, read: NOW })).toBe(false);
    expect(folded(tree('joy', 1, 0, 0, { note: 'sun' }))).toBe(false);
  });
  it('asks once, waits a week when told not yet, and never presses', () => {
    const t = tree('sorrow', TURNS + 4, 0, 0, { note: 'gone' });
    expect(flowering([t], NOW)).toBe(t);
    expect(flowering([{ ...t, asked: NOW - 2 * DAY }], NOW)).toBeNull();
    expect(flowering([{ ...t, asked: NOW - 8 * DAY }], NOW)).not.toBeNull();
    expect(flowering([{ ...t, asked: NOW + 9e10 }], NOW)).toBeNull();
    expect(flowering([{ ...t, note: '', asked: NOW - 8 * DAY }], NOW)).toBeNull();
  });
  it('lets the one that is keeping words go first', () => {
    const old = tree('sorrow', TURNS + 9), kept = tree('sorrow', TURNS + 4, 0, 0, { note: 'gone' });
    expect(flowering([old, kept], NOW)).toBe(kept);
  });
  it('survives saving', () => {
    const s = tidy(JSON.parse(JSON.stringify({ ...freshSave(), trees: [tree('sorrow', 100, 9, 9, { note: 'gone', read: 5, back: 'I know', asked: 7 })] })))!;
    expect(s.trees[0]).toMatchObject({ note: 'gone', read: 5, back: 'I know', asked: 7 });
  });
});

describe('feelings planted together', () => {
  it('has a name for every pair of feelings, once', () => {
    expect(PAIRS).toHaveLength(15);
    expect(new Set(PAIRS.map((p) => [...p.of].sort().join())).size).toBe(15);
    expect(new Set(PAIRS.map((p) => p.name)).size).toBe(15);
  });
  it('feels what is near, and nothing where nothing grows', () => {
    const l = [tree('joy', 9, 0, 0), tree('sorrow', 9, 4, 0), tree('hope', 9, 60, 0)], f = feel(l, 2, 0);
    expect(f.mix.joy).toBeCloseTo(0.5, 5);
    expect(f.mix.hope).toBe(0);
    expect(pairAt(f)?.of).toEqual(expect.arrayContaining(['joy', 'sorrow']));
    const none = feel(l, -70, -70);
    expect(none.much).toBe(0);
    expect(pairAt(none)).toBeNull();
    expect(airOf(none)).toEqual({ light: [1, 1, 1], mist: 0, wind: 0 });
  });
  it('one feeling alone is not a pair', () => {
    expect(pairAt(feel([tree('joy', 9, 0, 0), tree('joy', 9, 3, 0), tree('joy', 9, 0, 3)], 0, 0))).toBeNull();
  });
  it('makes sorrow misty and cool, joy clear and warm, and never extreme', () => {
    const at = (m: MoodId) => airOf(feel([tree(m, 9), tree(m, 9, 2), tree(m, 9, 0, 2)], 0, 0));
    expect(at('sorrow').mist).toBeGreaterThan(at('joy').mist + 0.3);
    expect(at('joy').light[0]).toBeGreaterThan(at('sorrow').light[0]);
    for (const m of MOODS) for (const v of at(m.id).light) expect(Math.abs(v - 1)).toBeLessThan(0.2);
  });
  it('brings the nightingale to sorrow and the woodpecker to courage', () => {
    const f = (m: MoodId) => feel([tree(m, 9), tree(m, 9, 1), tree(m, 9, 2)], 0, 0);
    expect(birdFor(f('sorrow'), 0, 0.5)).toBe(5);
    expect(birdFor(f('courage'), 0, 0.5)).toBe(6);
    for (let i = 0; i < 40; i++) expect(birdFor(f('joy'), Math.random(), Math.random())).toBeLessThan(7);
  });
});

describe('the story you can walk', () => {
  const year = Array.from({ length: 90 }, (_, i) => tree(MOODS[i % 6].id, 364 - i * 4, i, 0, { note: i % 7 ? '' : `day ${i}` }));
  it('goes in the order it was lived, through every month, in one day of light', () => {
    const s = story([...year].reverse());
    expect(s.length).toBeLessThanOrEqual(14);
    expect(s[0].tree).toBe(year[0]);
    expect(s[s.length - 1].tree.planted).toBeGreaterThan(NOW - 35 * DAY);
    for (let i = 1; i < s.length; i++) {
      expect(s[i].tree.planted).toBeGreaterThan(s[i - 1].tree.planted);
      expect(s[i].hour).toBeGreaterThan(s[i - 1].hour);
    }
    expect(s.filter((q) => q.head).length).toBeGreaterThanOrEqual(12);
    expect(s[0].hour).toBeGreaterThan(5);
    expect(s[s.length - 1].hour).toBeLessThan(20);
  });
  it('works for one tree, for none, and for many years', () => {
    expect(story([])).toEqual([]);
    expect(story([year[0]])).toHaveLength(1);
    expect(story(Array.from({ length: 60 }, (_, i) => tree('joy', 3000 - i * 50))).length).toBe(14);
  });
  it('says how long it has been', () => {
    expect(ending([tree('joy', 365)], NOW)).toMatch(/whole year/);
    expect(ending([tree('joy', 730)], NOW)).toMatch(/two years/);
    expect(ending([tree('joy', 92)], NOW)).toMatch(/^Three months/);
    expect(ending([tree('joy', 2)], NOW)).toMatch(/not planted yet/);
  });
});
