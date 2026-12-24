import { describe, expect, it } from 'vitest';
import { A_NIGHT, LINES, PER_DAY, ROOM, arriving, giftCode, mayLeave, pack, readGift, tidyGifts, unpack, type Left } from '../../src/kind';

const DAY = 864e5, NOW = 1.8e12;
const left = (to: string, at = NOW, extra: Partial<Left> = {}): Left => ({ to, kind: 'line', line: 3, x: 4.5, z: -7.2, at, thanked: false, ...extra });

describe('kind strangers', () => {
  it('has only gentle things to say, all different', () => {
    expect(new Set(LINES).size).toBe(LINES.length);
    for (const l of LINES) expect(l.length).toBeLessThan(70);
  });
  it('travels as numbers and comes back the same', () => {
    const [g] = unpack('me', JSON.parse(JSON.stringify(pack([left('you')]))));
    expect(g).toEqual({ id: `me:${NOW}`, to: 'you', kind: 'line', line: 3, x: 4.5, z: -7.2, at: NOW });
  });
  it('drops anything that is not exactly a gift', () => {
    const bad = ['you|2|99|0|0|5', 'you|7|0|0|0|5', 'you|2|0|9999|0|5', '|2|0|0|0|5', 'you|2|0|0|0', 'you|2|0|0|0|<b>', ['you', 2, 0, 0, 0, 5], { to: 'you' }, null, 'x'.repeat(500)];
    expect(unpack('a', bad)).toEqual([]);
    expect(unpack('a', 'you|2|0|0|0|5')).toEqual([]);
  });
  it('one to a forest and a few a day', () => {
    expect(mayLeave([], 'a', NOW)).toBe('');
    expect(mayLeave([left('a')], 'a', NOW + 1000)).not.toBe('');
    expect(mayLeave([left('a')], 'b', NOW + 1000)).toBe('');
    expect(mayLeave(Array.from({ length: PER_DAY }, (_, i) => left('q' + i)), 'b', NOW)).not.toBe('');
    expect(mayLeave([left('a')], 'a', NOW + DAY)).toBe('');
  });
  it('arrives a couple a night, only for you, only once, and never past the room there is', () => {
    const sent = Array.from({ length: 5 }, (_, i) => ({ ...unpack('s' + i, pack([left('me', NOW - (5 - i) * 1000)]))[0] })), s = { gifts: [], had: [] as string[] };
    const first = arriving(sent, 'me', s, NOW);
    expect(first).toHaveLength(A_NIGHT);
    expect(first[0].id).toBe(sent[0].id);
    s.had.push(...first.map((g) => g.id));
    expect(arriving(sent, 'me', s, NOW).some((g) => s.had.includes(g.id))).toBe(false);
    expect(arriving(sent, 'other', s, NOW)).toEqual([]);
    expect(arriving(sent, 'me', { had: [], gifts: Array.from({ length: ROOM }, () => ({ id: 'z', kind: 'bench' as const, line: 0, x: 0, z: 0, at: 1, seen: true })) }, NOW)).toEqual([]);
    expect(arriving(sent, 'me', { gifts: [], had: [] }, NOW + 61 * DAY)).toEqual([]);
  });
  it('can be carried back by hand, and a wrong letter is noticed', () => {
    const g = { kind: 'bench' as const, line: 0, x: -31.4, z: 60.2, at: NOW }, code = giftCode(g), back = readGift(`here you go: ${code}!`)!;
    expect(back).toMatchObject({ kind: 'bench', x: -31.4, z: 60.2 });
    expect(Math.abs(back.at - NOW)).toBeLessThan(60000);
    expect(readGift(code.slice(0, -1))).toBeNull();
    expect(readGift(code.replace('MGK1-1', 'MGK1-0'))).toBeNull();
  });
  it('mends damaged saves', () => {
    expect(tidyGifts([{ id: 'a', kind: 'bomb', line: 0, x: 0, z: 0, at: 1 }, { id: 'b', kind: 'lantern', line: 0, x: 0, z: 0, at: 1 }, 4])).toEqual([{ id: 'b', kind: 'lantern', line: 0, x: 0, z: 0, at: 1, seen: false }]);
  });
});
