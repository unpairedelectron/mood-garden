import { describe, expect, it } from 'vitest';
import { change, meets } from '../../src/evening';
import { grow, left, since, sizeWord, wait } from '../../src/growing';
import { freshSave, tidy, type TreeSave } from '../../src/state';

const DAY = 86400, now = new Date('2026-05-20T19:00:00').getTime();
const tree = (id: number, days: number, o: Partial<TreeSave> = {}): TreeSave => ({ id, mood: 'hope', note: '', planted: now - days * DAY * 1000, x: 0, z: id * 5, rot: 0, growth: 0.5, ...o });

describe('growing in real days', () => {
  it('comes up at once, is a young tree in a day, and is full grown in about a week', () => {
    expect(grow(0, 40)).toBeCloseTo(0.03);
    expect(grow(0, 3600)).toBeLessThan(0.05);
    expect(grow(0, DAY)).toBeGreaterThan(0.2);
    expect(grow(0, DAY)).toBeLessThan(0.35);
    expect(grow(0, 6 * DAY)).toBeLessThan(1);
    expect(grow(0, 7.5 * DAY)).toBe(1);
    expect(grow(1, 99 * DAY)).toBe(1);
  });
  it('makes no difference how the time is cut up', () => {
    let g = 0;
    for (let i = 0; i < 500; i++) g = grow(g, 700);
    expect(g).toBeCloseTo(grow(0, 350000), 6);
    expect(grow(g, left(g) + 1)).toBe(1);
  });
  it('says it plainly', () => {
    expect([sizeWord(0.03), sizeWord(0.2), sizeWord(0.7), sizeWord(1)]).toEqual(['a sapling', 'a young tree', 'nearly grown', 'full grown']);
    expect(wait(0.03)).toBe('about 7 days');
    expect(since(now - 5 * 3600000, now)).toBe('today');
    expect(since(now - 20 * 3600000, now)).toBe('yesterday');
    expect(since(now - 9 * DAY * 1000, now)).toBe('nine days ago');
    expect(since(now - 14 * DAY * 1000, now)).toBe('two weeks ago');
    expect(since(new Date('2026-03-02T12:00:00').getTime(), now)).toBe('in March');
  });
});
describe('coming back', () => {
  it('shows what has changed the most, and never something from today', () => {
    const t = [tree(1, 3, { growth: 1 }), tree(2, 1, { growth: 0.2 }), tree(3, 0, { growth: 0.03 })], was = new Map([[1, 1], [2, 0.03], [3, 0]]);
    expect(meets(t, was, now)?.id).toBe(2);
    expect(meets([t[2]], was, now)).toBeNull();
  });
  it('gives back your words when it has been a week, a month or a year, but leaves sorrow alone', () => {
    const t = [tree(1, 30, { note: 'the exam', growth: 1 }), tree(2, 1, { growth: 0.2 })], was = new Map([[1, 1], [2, 0.03]]);
    expect(meets(t, was, now)?.id).toBe(1);
    t[0].mood = 'sorrow';
    expect(meets(t, was, now)?.id).toBe(2);
  });
  it('describes it in a way you can picture', () => {
    expect(change(0.6, 3)).toBe('It came up to your knee when you left. Now it is taller than you.');
    expect(change(0.4, 1)).toBe('It came up to your ankle when you left. Now it reaches your waist.');
    expect(change(3, 6.1)).toBe('It has grown 3 metres while you were away.');
    expect(change(9, 9)).toBe('It has been standing here, keeping your place.');
  });
  it('gives a first evening to newcomers only', () => {
    expect(tidy(JSON.parse(JSON.stringify(freshSave())))?.eve).toBe(0);
    expect(tidy({ ...freshSave(), eve: undefined, who: 'mira' })?.eve).toBe(10);
    expect(tidy({ ...freshSave(), eve: 2, who: 'mira' })?.eve).toBe(2);
  });
});
