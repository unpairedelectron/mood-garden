import { describe, expect, it } from 'vitest';
import { decodeGrove, encodeGrove } from '../../src/friends';
import { GUIDE } from '../../src/guide';
import { MOODS } from '../../src/moods';
import { freshSave } from '../../src/state';
import { deed, today, wishText } from '../../src/wishes';

describe('daily wishes', () => {
  it('deals three different possible wishes that stay put all day', () => {
    for (let d = 0; d < 400; d++) {
      const s = freshSave();
      const t = today(s, 0);
      expect(new Set(t.ids).size).toBe(3);
      expect(t.ids.every((q) => wishText(q))).toBe(true);
      expect(t.ids).not.toContain('sit'); // no fire has been built
      expect(today(s, 20)).toBe(t);
    }
  });
  it('gives exactly one lantern for all three', () => {
    const s = freshSave(), had = s.lanterns, ids = [...today(s, 0).ids];
    expect(ids.map((d) => deed(s, d, 0))).toEqual(['one', 'one', 'all']);
    expect(ids.map((d) => deed(s, d, 0))).toEqual(['none', 'none', 'none']);
    expect(s.lanterns).toBe(had + 1);
  });
});
describe('forest codes', () => {
  const s = freshSave();
  s.nick = 'Asha';
  s.trees.push({ id: 1, mood: 'joy', note: 'a private thought', planted: 1734567890123, x: 5, z: -7, rot: 1, growth: 1 });
  it('never carry notes or dates', () => {
    const g = decodeGrove(encodeGrove(s))!;
    expect(g.by).toBe('Asha');
    expect(g.trees[0].note).toBe('');
    expect(JSON.stringify(g)).not.toContain('private');
    expect(g.trees[0].planted).not.toBe(1734567890123);
  });
  it('ignore rubbish', () => {
    for (const q of [null, {}, '', 'MG1', 'MG1AAAA', 'x'.repeat(9999)]) expect(decodeGrove(q)).toBeNull();
  });
});
describe('field guide', () => {
  it('has a page for every tree and no page twice', () => {
    expect(new Set(GUIDE.map((p) => p.id)).size).toBe(GUIDE.length);
    for (const m of MOODS) expect(GUIDE.some((p) => p.id === m.id && p.name === m.tree)).toBe(true);
  });
});
