import { describe, expect, it } from 'vitest';
import { shape } from '../../src/flow';
import { ANSWER, BREATH, BREATHS, GIVE, IN, LENGTH, PERIOD, PLAN, SEATS, SETTLE, ahead, bodyAt, giver, isDawn, lung, momentAt, nextStart, seatAt } from '../../src/session';

const flat = (s: ReturnType<typeof bodyAt>) => [s.sit, ...s.hip, ...s.spine, ...s.head, s.carry, ...s.L, ...s.R, ...s.fL, ...s.fR];

describe('the circle keeps one time for everybody', () => {
  it('goes through every part in order and fits before the next one begins', () => {
    expect(momentAt(-5).phase).toBe('wait');
    expect(momentAt(1).phase).toBe('settle');
    expect(momentAt(SETTLE + 0.1).phase).toBe('breathe');
    expect(momentAt(LENGTH + 1).phase).toBe('answer');
    expect(momentAt(LENGTH + ANSWER + 1).phase).toBe('give');
    expect(momentAt(LENGTH + ANSWER + GIVE + 1).phase).toBe('over');
    expect(LENGTH + ANSWER + GIVE).toBeLessThan(PERIOD);
  });
  it('gives each pose the breaths it was promised', () => {
    const seen = PLAN.map(() => 0);
    for (let b = 0; b < BREATHS; b++) seen[momentAt(SETTLE + b * BREATH + 1).step]++;
    expect(seen).toEqual(PLAN.map((p) => p.breaths));
  });
  it('does both sides equally', () => {
    for (const id of ['side', 'twist', 'lean', 'warrior', 'tree'] as const) expect(PLAN.filter((p) => p.pose === id && p.left).map((p) => p.breaths)).toEqual(PLAN.filter((p) => p.pose === id && !p.left).map((p) => p.breaths));
  });
  it('breathes in for four and out for six', () => {
    expect(lung(0)).toBeCloseTo(0);
    expect(lung(IN)).toBeCloseTo(1);
    expect(lung(BREATH - 1e-6)).toBeCloseTo(0);
    expect(momentAt(SETTLE + 3.9).rising).toBe(true);
    expect(momentAt(SETTLE + 4.1).rising).toBe(false);
  });
  it('never jerks a body from one pose to another', () => {
    let was = flat(bodyAt(SETTLE - 2));
    for (let t = SETTLE - 2; t < LENGTH + 30; t += 0.05) {
      const now = flat(bodyAt(t));
      now.forEach((v, i) => {
        expect(Number.isFinite(v)).toBe(true);
        expect(Math.abs(v - was[i]), `part ${i} at ${t.toFixed(2)}`).toBeLessThan(0.16);
      });
      was = now;
    }
  });
  it('mirrors a pose for the other side', () => {
    const a = shape('warrior', 0.3), b = shape('warrior', 0.3, false);
    expect(b.L).toEqual(a.R);
    expect(b.hip[0]).toBeCloseTo(-a.hip[0]);
  });
  it('lets you into the one that is on until its last minute, then sends you to the next', () => {
    const k = PERIOD * 1000, on = 2_000_000 * k;
    expect(nextStart(on + 1000)).toBe(on);
    expect(nextStart(on + (LENGTH - 61) * 1000)).toBe(on);
    expect(nextStart(on + (LENGTH - 59) * 1000)).toBe(on + k);
    expect(isDawn(on)).toBe(!isDawn(on + k));
  });
  it('agrees on the time however wrong the clocks are', () => {
    // Three phones, 0, 3 and 9 s fast: each sees the others relative to itself.
    const off = [0, 3000, 9000], all = off.map((me) => me + ahead(off.filter((o) => o !== me).map((o) => o - me)));
    expect(new Set(all).size).toBe(1);
    expect(ahead([1e12, NaN])).toBeLessThanOrEqual(20000);
  });
  it('has a place for everyone, none on top of another', () => {
    const all = Array.from({ length: SEATS + 14 }, (_, i) => seatAt(i, 0, 0));
    for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(all[i][0] - all[j][0], all[i][1] - all[j][1])).toBeGreaterThan(1.6);
  });
  it('passes the gifts one way round, and nobody is given their own', () => {
    const all = [{ seat: 1, gift: 0 }, { seat: 3, gift: 2 }, { seat: 6, gift: 4 }];
    const got = all.map((me) => giver(me.seat, all.filter((q) => q !== me)));
    expect([...got].sort()).toEqual([0, 2, 4]);
    all.forEach((me, i) => expect(got[i]).not.toBe(me.gift));
    expect(giver(1, [{ seat: 2, gift: -1 }])).toBe(-1);
  });
});
