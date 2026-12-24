// Slow movement, one breath at a time. Each pose is a set of numbers, so that any
// of them can melt into the next, and every body, whatever its size, can do it.

export type PoseId = 'stand' | 'reach' | 'lean' | 'warrior' | 'tree' | 'heart' | 'rest' | 'belly' | 'lift' | 'bow' | 'twist' | 'side' | 'palms';
/** One hand: where it is from between the shoulders (x is out to its own side), where fingers and palm point, where the elbow goes. */
type Hand = [x: number, y: number, z: number, fx: number, fy: number, fz: number, nx: number, ny: number, nz: number, ex: number, ey: number, ez: number];
/** One foot, from under the hips: out to its own side, up, forward; then how far the toes turn out, and the knee. */
type Foot = [x: number, y: number, z: number, out: number, knee: number];
export interface Shape {
  /** Sits on the ground with crossed legs, 0..1. */
  sit: number;
  /** Hips: toward the left, down. */
  hip: [number, number];
  /** Spine: turn, forward, toward the left. */
  spine: [number, number, number];
  /** Head on top of that: turn, forward. */
  head: [number, number];
  /** How much the arms go with the spine. */
  carry: number;
  L: Hand;
  R: Hand;
  fL: Foot;
  fR: Foot;
}
const FOOT: Foot = [0.1, 0, 0, 0.12, 0], D = Math.PI / 180;
const both = (h: Hand): Pick<Shape, 'L' | 'R'> => ({ L: h, R: h });
const base = (sit = 0): Shape => ({ sit, hip: [0, 0], spine: [0, 0, 0], head: [0, 0], carry: 1, ...both([0.25, -0.5, 0.04, 0.05, -1, 0.05, -1, 0, 0, 0.6, 0, -1]), fL: FOOT, fR: FOOT });
/** The arm sweeping out and up beside you, 0 hanging to 1 overhead. */
const sweep = (k: number): Hand => {
  const a = k * 170 * D, s = Math.sin(a), c = Math.cos(a);
  return [0.17 + s * 0.5, -c * 0.52, 0.05, s, -c, 0, -Math.max(0, -c), s, Math.max(0, c) + 0.05, 0.5, -0.3, -0.6];
};
const HEART: Hand = [0.012, -0.13, 0.23, 0, 1, 0.12, -1, 0, 0, 1, -0.55, 0], KNEE: Hand = [0.27, -0.36, 0.24, 0.25, -0.45, 0.85, 0.05, -1, -0.4, 1, -0.5, -0.5];
const OVER: Hand = [0.02, 0.56, 0.05, 0, 1, 0, -1, 0, 0, 1, 0, -0.2];

/** The shape of a pose at this point of the breath (1 full, 0 empty). `left` is the side it favours. */
export function shape(id: PoseId, v: number, left = true): Shape {
  const s = left ? 1 : -1, flip = (q: Shape): Shape => (left ? q : { ...q, hip: [-q.hip[0], q.hip[1]], spine: [-q.spine[0], q.spine[1], -q.spine[2]], head: [-q.head[0], q.head[1]], L: q.R, R: q.L, fL: q.fR, fR: q.fL });
  switch (id) {
    case 'stand': return { ...base(), spine: [0, -0.03 * v, 0], ...both([0.26, -0.49, 0.05, 0.08, -1, 0.1, -0.4, 0, 0.9, 0.6, 0, -1]) };
    case 'reach': return { ...base(), spine: [0, 0.03 - 0.1 * v, 0], head: [0, 0.08 - 0.3 * v], ...both(sweep(v)) };
    case 'lean': return flip({ ...base(), hip: [-0.05 * (1 - v), 0], spine: [0, 0, 0.46 * (1 - v) + 0.06], head: [0, -0.05], R: [0.05, 0.55, 0.03, -0.25, 1, 0, -0.9, -0.3, 0, 1, 0, -0.3], L: [0.24, -0.5, 0.06, 0.1, -1, 0.05, -1, 0, 0, 0.6, 0, -1] });
    case 'warrior': return flip({ ...base(), hip: [0.16, 0.2 - 0.05 * v], head: [1.15, -0.04], ...both([0.69, 0.02, 0, 1, 0, 0, 0, -1, 0, 0, -0.2, -1]), fL: [0.52, 0, 0, 1.4, 1], fR: [0.56, 0, 0, 0.15, 0.1] });
    case 'tree': return flip({ ...base(), hip: [-0.085, 0.005], spine: [0, -0.02, 0], fR: [0.02, 0, 0, 0.1, 0], fL: [-0.115, 0.4, 0.03, 0.4, 2], ...both(mixHand(HEART, OVER, ease(v))) });
    case 'heart': return { ...base(), spine: [0, 0.05 + 0.16 * (1 - v), 0], head: [0, 0.12 + 0.24 * (1 - v)], ...both(HEART) };
    case 'rest': return { ...base(1), spine: [0, 0.03 - 0.05 * v, 0], ...both(KNEE) };
    case 'belly': return { ...base(1), spine: [0, 0.03 - 0.06 * v, 0], head: [0, 0.14], ...both([0.05, -0.33, 0.155 + 0.02 * v, -1, -0.12, 0.2, 0.1, 0, -1, 1, -0.6, -0.1]) };
    case 'lift': return { ...base(1), spine: [0, 0.03 - 0.1 * v, 0], head: [0, 0.05 - 0.28 * v], ...both(mixHand(KNEE, sweep(1), v, sweep(0.52))) };
    case 'side': return flip({ ...base(1), spine: [0, 0, 0.42 * (1 - v) + 0.05], R: [0.06, 0.55, 0.03, -0.3, 1, 0, -0.9, -0.3, 0, 1, 0, -0.3], L: [0.4, -0.4 + 0.06 * v, 0.02, 0.9, -0.35, 0.2, 0, -1, 0, 0.3, 0.3, -1] });
    case 'twist': return flip({ ...base(1), spine: [0.35 + 0.4 * (1 - v), -0.03, 0], head: [0.3 * (1 - v), 0], carry: 0, R: [-0.17, -0.36, 0.24, -0.45, -0.4, 0.8, 0.2, -1, -0.2, 1, -0.4, 0.2], L: [0.2, -0.5, -0.2, 0.5, -0.15, -0.9, 0, -1, 0, 0.6, 0.2, -1] });
    case 'bow': return { ...base(1), spine: [0, 0.12 + 0.72 * (1 - v), 0], head: [0, 0.1 + 0.2 * (1 - v)], carry: 0, ...both([0.2, -0.36 + 0.04 * v, 0.34 + 0.2 * (1 - v), -0.1, -0.12, 1, 0, -1, 0.05, 1, 0.2, -0.2]) };
    case 'palms': return { ...base(1), spine: [0, 0.03 + 0.13 * (1 - v), 0], head: [0, 0.08 + 0.26 * (1 - v)], ...both(HEART) };
  }
  return base(s ? 0 : 0);
}
const ease = (k: number) => k * k * (3 - 2 * k);
function mixHand(a: Hand, b: Hand, k: number, via?: Hand): Hand {
  if (via) return k < 0.5 ? mixHand(a, via, k * 2) : mixHand(via, b, k * 2 - 1);
  return a.map((v, i) => v + (b[i] - v) * k) as Hand;
}
/** Somewhere between two shapes. */
export function mix(a: Shape, b: Shape, k: number): Shape {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const l = <T extends number[]>(p: T, q: T) => p.map((v, i) => v + (q[i] - v) * k) as T, n = (p: number, q: number) => p + (q - p) * k;
  // Arms that would pass through the body go round it instead.
  const hand = (p: Hand, q: Hand) => { const h = l(p, q); h[2] += Math.sin(k * Math.PI) * 0.1; return h; };
  return { sit: n(a.sit, b.sit), hip: l(a.hip, b.hip), spine: l(a.spine, b.spine), head: l(a.head, b.head), carry: n(a.carry, b.carry), L: hand(a.L, b.L), R: hand(a.R, b.R), fL: l(a.fL, b.fL), fR: l(a.fR, b.fR) };
}
