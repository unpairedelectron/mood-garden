import { describe, expect, it } from 'vitest';
import { LIVES, LIVING, next, remembers, told } from '../../src/lives';
import { TURNS } from '../../src/memory';
import { freshSave, tidy, type Save } from '../../src/state';
import { TALKS } from '../../src/talk';

const DAY = 864e5, T0 = new Date(2027, 2, 1, 21).getTime();
const mk = (): Save => ({ ...freshSave(), begun: T0, eve: 10, who: 'mira' });

describe('three lives', () => {
  it('has ten evenings each, over a month, with something new most days', () => {
    const days = LIVING.flatMap((id) => LIVES[id].tells.map((c) => c.day));
    for (const id of LIVING) {
      const l = LIVES[id].tells;
      expect(l).toHaveLength(10);
      for (let i = 1; i < l.length; i++) expect(l[i].day).toBeGreaterThan(l[i - 1].day);
      expect(l[9].day).toBeLessThanOrEqual(30);
      for (const c of l) for (const e of c.talk) for (const s of [e.say, ...e.a, ...e.b]) expect(s.trim().length, c.name).toBeGreaterThan(1);
      expect(TALKS[id].length).toBeGreaterThan(2);
    }
    expect(new Set(days).size).toBeGreaterThanOrEqual(28);
  });
  it('tells one part a day and never more, and waits for you', () => {
    const s = mk();
    expect(next(s, 'elin', T0 + DAY)).toBeNull();
    expect(next(s, 'elin', T0 + 2 * DAY)?.name).toBe(LIVES.elin.tells[0].name);
    told(s, 'elin', T0 + 40 * DAY);
    expect(next(s, 'elin', T0 + 40 * DAY)).toBeNull();
    expect(next(s, 'elin', T0 + 41 * DAY)?.name).toBe(LIVES.elin.tells[1].name);
    for (let i = 1; i < 12; i++) told(s, 'elin', T0 + (40 + i) * DAY);
    expect(s.lives.elin.n).toBe(10);
    expect(next(s, 'elin', T0 + 99 * DAY)).toBeNull();
  });
  it('says nothing before the first evening is over', () => {
    expect(next({ ...mk(), eve: 4 }, 'elin', T0 + 9 * DAY)).toBeNull();
  });
  it('notices what you planted, once, and never says what you wrote', () => {
    const s = mk();
    s.trees = [{ id: 4, mood: 'sorrow', note: 'a private thing', planted: T0, x: 0, z: 0, rot: 0, growth: 1 }];
    const said = remembers(s, 'elin', 0, T0 + DAY);
    expect(said).toMatch(/olive/);
    expect(said).not.toMatch(/private/);
    expect(remembers(s, 'elin', 0, T0 + DAY)).toBe('');
    expect(remembers(s, 'arthur', 0, T0 + DAY)).toMatch(/olive/);
    expect(remembers(s, 'elin', 0, T0 + (TURNS + 2) * DAY)).toMatch(/flower/);
    expect(remembers(s, 'elin', 24 * 9, T0 + (TURNS + 3) * DAY)).toMatch(/There you are/);
  });
  it('brings older forests along: who you were, friends you made, and when you began', () => {
    const { lives: _l, pages: _p, begun: _b, ...old } = { ...freshSave(), who: 'noor', bonds: { walt: 5, mei: 2 }, trees: [{ id: 1, mood: 'joy', note: '', planted: T0, x: 9, z: 9, rot: 0, growth: 1 }], log: [[T0, 'joy']] };
    const s = tidy(JSON.parse(JSON.stringify(old)))!;
    expect(s.who).toBe('');
    expect(s.pages).toEqual(['walt']);
    expect(s.begun).toBe(T0 < Date.now() ? T0 : s.begun);
    expect(s.trees).toHaveLength(1);
    expect(s.eve).toBe(freshSave().eve);
    expect(tidy({ ...old, who: 'ingrid' })!.who).toBe('ingrid');
    expect(tidy({ ...freshSave(), lives: { elin: { n: 99, day: 4 }, bob: {} } })!.lives.elin).toMatchObject({ n: 10, day: '' });
  });
});
