// Fireside music. Ten pieces, each with its own key, pace and players. The
// shape of a piece stays; its melody is written anew every time it is played.

export type Player = 'piano' | 'harp' | 'flute' | 'cello' | 'marimba' | 'uke';
export interface Note { /** Beats from the start. */ t: number; midi: number; /** Beats. */ d: number; v: number; by: Player }
interface Piece { id: string; name: string; bpm: number; meter: 3 | 4; root: number; minor?: boolean; a: number[]; b: number[]; lead: Player; high?: number; comp: Player; style: 'arp' | 'waltz' | 'pick' | 'strum' | 'pulse' | 'still'; bass?: Player }
export interface Tune { id: string; name: string; bpm: number; beats: number; notes: Note[] }

export const PIECES: Piece[] = [
  { id: 'embers', name: 'Embers', bpm: 70, meter: 4, root: 50, a: [0, 5, 3, 4], b: [3, 0, 1, 4], lead: 'flute', comp: 'harp', style: 'arp', bass: 'cello' },
  { id: 'longway', name: 'The Long Way Home', bpm: 96, meter: 3, root: 55, a: [0, 4, 5, 3], b: [3, 0, 3, 4], lead: 'piano', high: 12, comp: 'uke', style: 'waltz' },
  { id: 'water', name: 'Slow Water', bpm: 58, meter: 4, root: 53, a: [0, 2, 3, 0], b: [5, 3, 0, 4], lead: 'cello', comp: 'piano', style: 'arp' },
  { id: 'moth', name: 'Moth and Lantern', bpm: 88, meter: 3, root: 57, minor: true, a: [0, 5, 2, 6], b: [3, 0, 5, 4], lead: 'marimba', high: 12, comp: 'harp', style: 'waltz', bass: 'cello' },
  { id: 'grass', name: 'Tall Grass', bpm: 92, meter: 4, root: 48, a: [0, 3, 0, 4], b: [5, 3, 0, 4], lead: 'flute', high: 12, comp: 'marimba', style: 'pulse' },
  { id: 'stars', name: 'First Stars', bpm: 54, meter: 4, root: 52, minor: true, a: [0, 5, 3, 6], b: [2, 6, 5, 4], lead: 'piano', high: 12, comp: 'harp', style: 'still', bass: 'cello' },
  { id: 'friends', name: 'Old Friends', bpm: 78, meter: 4, root: 48, a: [0, 5, 3, 4], b: [3, 4, 0, 5], lead: 'uke', high: 12, comp: 'uke', style: 'strum', bass: 'cello' },
  { id: 'roof', name: 'Rain on the Roof', bpm: 66, meter: 4, root: 58, a: [0, 4, 5, 3], b: [1, 4, 0, 0], lead: 'harp', high: 0, comp: 'piano', style: 'still' },
  { id: 'fern', name: 'Fern', bpm: 72, meter: 4, root: 57, a: [0, 3, 0, 4], b: [5, 3, 1, 4], lead: 'uke', comp: 'uke', style: 'pick' },
  { id: 'goodnight', name: 'Goodnight, Small Things', bpm: 76, meter: 3, root: 55, a: [0, 3, 0, 4], b: [5, 1, 3, 4], lead: 'piano', high: 12, comp: 'piano', style: 'waltz' },
];
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
/** Rhythms for two bars of melody: [beat, length]. */
const RHYTHMS: Record<3 | 4, [number, number][][]> = {
  3: [[[0, 2], [2, 1], [3, 3]], [[0, 1], [1, 1], [2, 1], [3, 2], [5, 1]], [[0, 3], [3, 1], [4, 1], [5, 1]], [[1, 1], [2, 1], [3, 3]]],
  4: [[[0, 1.5], [1.5, 0.5], [2, 2], [4, 3]], [[0, 1], [1, 1], [2, 1], [3, 1], [4, 2], [6, 2]], [[0, 3], [3, 1], [4, 1.5], [5.5, 0.5], [6, 2]], [[1, 1], [2, 1], [3, 1], [4, 4]], [[0, 2], [2, 1.5], [3.5, 0.5], [4, 3]]],
};

export function compose(p: Piece, rand: () => number = Math.random): Tune {
  const scale = p.minor ? MINOR : MAJOR, notes: Note[] = [], M = p.meter;
  const deg = (d: number) => p.root + scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  const pick = <T>(a: T[]) => a[Math.floor(rand() * a.length)];
  const put = (t: number, midi: number, d: number, v: number, by: Player) => notes.push({ t: Math.max(0, t + (rand() - 0.5) * 0.035), midi, d, v: v * (0.88 + rand() * 0.24), by });

  /** Four bars of tune over four chords: a two-bar idea, then its answer. */
  const phrase = (chords: number[], close: boolean) => {
    const out: { t: number; deg: number; d: number }[] = [], idea = pick(RHYTHMS[M]), rise = rand() < 0.5 ? 1 : -1;
    let at = pick([7, 9, 11]);
    const steps = idea.map(() => pick([1, 1, 2, -1, 0]) * rise);
    for (let half = 0; half < 2; half++) idea.forEach(([t, d], i) => {
      const beat = half * 2 * M + t, chord = chords[Math.floor(beat / M) % 4], last = half === 1 && i === idea.length - 1;
      at += half ? -steps[i] : steps[i];
      if (at > 13) at -= 2;
      if (at < 5) at += 2;
      // Strong beats rest on the chord; between them the tune walks.
      if (t % M < 0.1 || d >= 2 || last) {
        const tones = [0, 2, 4].flatMap((k) => [chord + k, chord + k + 7, chord + k - 7]).filter((q) => q >= 4 && q <= 14);
        at = tones.reduce((b, q) => (Math.abs(q - at) < Math.abs(b - at) ? q : b));
      }
      if (last && close) at = 7;
      out.push({ t: beat, deg: at, d: last ? Math.max(d, M - (beat % M)) : d });
    });
    return out;
  };
  const accompany = (t: number, c: number, soft: number, end = false) => {
    const lo = [c, c + 4, c + 7], hi = [c + 7, c + 9, c + 11, c + 14], by = p.comp;
    if (end) return [c, c + 4, c + 7, c + 9, c + 14].forEach((q, i) => put(t + i * 0.18, deg(q), M * 2, 0.34 * soft, by));
    if (p.style === 'arp') [lo[0], lo[1], hi[0], hi[1], hi[2], hi[1], hi[0], lo[1]].forEach((q, i) => put(t + i * 0.5, deg(q), 2, (i ? 0.26 : 0.36) * soft, by));
    else if (p.style === 'waltz') { put(t, deg(c), 3, 0.38 * soft, by); for (const b of [1, 2]) for (const q of [c + 4, c + 7, c + 9]) put(t + b + (q - c) * 0.008, deg(q), 1, 0.2 * soft, by); }
    else if (p.style === 'pick') [c, c + 7, c + 4, c + 9, c + 4, c + 7, c + 4, c + 9].forEach((q, i) => put(t + i * 0.5, deg(q), 1.5, (i % 4 ? 0.24 : 0.38) * soft, by));
    else if (p.style === 'strum') for (const [b, v] of [[0, 0.3], [1.5, 0.17], [2, 0.25], [3, 0.15], [3.5, 0.17]]) [c + 7, c + 9, c + 11, c + 14].forEach((q, i) => put(t + b + (b % 1 ? 3 - i : i) * 0.03, deg(q), 1.2, v * soft, by));
    else if (p.style === 'pulse') [c, c + 7, c + 9, c + 7, c + 4, c + 7, c + 9, c + 11].forEach((q, i) => put(t + i * 0.5, deg(q) + 12, 0.5, (i % 4 ? 0.2 : 0.32) * soft, by));
    else [c, c + 7, c + 9, c + 11].forEach((q, i) => put(t + i * 0.22, deg(q), M, 0.27 * soft, by));
    if (p.bass) put(t, deg(c) - (deg(c) > 55 ? 24 : 12), M, 0.34 * soft, p.bass);
  };
  const A = phrase(p.a, false), A2 = [...A.slice(0, Math.ceil(A.length / 2)), ...phrase(p.a, true).filter((n) => n.t >= 2 * M)], B = phrase(p.b, false), B2 = phrase(p.b, true);
  // in – A – A′ – B – A′ – (B – A′) – out
  const form: [number[], typeof A | null, number][] = [[p.a.slice(0, 2), null, 0.8], [p.a, A, 0.9], [p.a, A2, 1], [p.b, B, 1], [p.a, A2, 1], ...((20 * M * 60) / p.bpm < 50 || rand() < 0.6 ? ([[p.b, B2, 0.9], [p.a, A, 0.85], [p.a, A2, 0.8]] as [number[], typeof A, number][]) : [])];
  let t = 0;
  for (const [chords, tune, loud] of form) {
    chords.forEach((c, i) => accompany(t + i * M, c, loud));
    tune?.forEach((n) => {
      const m = deg(n.deg) + (p.high ?? (p.root < 54 ? 12 : 0));
      put(t + n.t, p.lead === 'cello' ? m - 12 : m, n.d * 0.95, 0.52 * loud, p.lead);
    });
    t += chords.length * M;
  }
  accompany(t, 0, 0.8, true);
  notes.sort((x, y) => x.t - y.t);
  return { id: p.id, name: p.name, bpm: p.bpm, beats: t + M * 2, notes };
}

/** Deals pieces like a shuffled deck: nothing returns until everything has been heard. */
export class Jukebox {
  private deck: Piece[] = [];
  private last = '';
  /** Next time, a piece led by this player. */
  want: Player | null = null;
  next(rand: () => number = Math.random): Tune {
    if (!this.deck.length) {
      this.deck = [...PIECES];
      for (let i = this.deck.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
      }
      if (this.deck.at(-1)!.id === this.last) this.deck.unshift(this.deck.pop()!);
    }
    const k = this.want ? this.deck.findIndex((q) => q.lead === this.want) : -1, any = this.want ? PIECES.filter((q) => q.lead === this.want) : [];
    const p = k >= 0 ? this.deck.splice(k, 1)[0] : any.length ? any[Math.floor(rand() * any.length)] : this.deck.pop()!;
    this.want = null;
    this.last = p.id;
    return compose(p, rand);
  }
}
