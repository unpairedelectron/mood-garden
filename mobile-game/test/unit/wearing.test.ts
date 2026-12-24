import { describe, expect, it } from 'vitest';
import { PEOPLE } from '../../src/cast';
import { BARE, DYES, FACES, HEADS, NECKS, readWear, suits, tidyWear, wearCode } from '../../src/wearing';
import { TALKS, talkFor } from '../../src/talk';

describe('clothes', () => {
  it('survives the trip to a friend and back', () => {
    for (const head of HEADS) for (const face of FACES) for (const neck of NECKS) for (const dye of DYES) {
      const w = { head, face, neck, dye };
      expect(readWear(wearCode(w))).toEqual(w);
    }
  });
  it('ignores nonsense from outside', () => {
    for (const q of [null, 7, {}, 'zzzz', '9999', { head: 'crown<img>', neck: 4 }]) expect(tidyWear(q)).toEqual(BARE);
    expect(readWear('zzzz')).toEqual(BARE);
  });
  it('never hides one thing under another', () => {
    expect(suits('noor', { ...BARE, neck: 'shawl' }).neck).toBe('none');
    expect(suits('kian', { ...BARE, head: 'hat' }).head).toBe('none');
    expect(suits('elin', { ...BARE, head: 'hat' }).head).toBe('hat');
  });
});
describe('conversation', () => {
  it('gives everyone something to say, with two answers each', () => {
    for (const p of PEOPLE) {
      expect(TALKS[p.id].length).toBeGreaterThanOrEqual(4);
      for (const t of TALKS[p.id]) for (const s of [t.say, ...t.a, ...t.b]) {
        expect(s.length).toBeGreaterThan(1);
        expect(s.length).toBeLessThan(130);
      }
      for (const t of TALKS[p.id]) expect(Math.max(t.a[0].length, t.b[0].length)).toBeLessThan(34);
    }
  });
  it('does not repeat itself until everything is said', () => {
    const said = new Set(Array.from({ length: TALKS.mira.length }, (_, i) => talkFor('mira', i)?.say));
    expect(said.size).toBe(TALKS.mira.length);
  });
});
