import { describe, expect, it } from 'vitest';
import { Jukebox, PIECES, compose } from '../../src/tunes';

describe('fireside tunes', () => {
  it('stay in key, in range and in time', () => {
    for (const p of PIECES) for (let k = 0; k < 30; k++) {
      const t = compose(p), scale = p.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
      const secs = (t.beats * 60) / t.bpm;
      expect(secs).toBeGreaterThan(40);
      expect(secs).toBeLessThan(200);
      for (const n of t.notes) {
        expect(scale).toContain((((n.midi - p.root) % 12) + 12) % 12);
        expect(n.midi).toBeGreaterThanOrEqual(28);
        expect(n.midi).toBeLessThanOrEqual(96);
        expect(n.t + 0.01).toBeGreaterThan(0);
        expect(n.t).toBeLessThan(t.beats);
      }
    }
  });
  it('are never the same twice, and all ten come round before any returns', () => {
    const j = new Jukebox();
    let last = '';
    for (let r = 0; r < 20; r++) {
      const ids = Array.from({ length: PIECES.length }, () => j.next().id);
      expect(new Set(ids).size).toBe(PIECES.length);
      expect(ids[0]).not.toBe(last);
      last = ids.at(-1)!;
    }
    const lead = () => compose(PIECES[0]).notes.map((n) => n.midi).join();
    expect(new Set(Array.from({ length: 12 }, lead)).size).toBeGreaterThan(9);
  });
});
