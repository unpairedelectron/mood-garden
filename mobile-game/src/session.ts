// The circle's timetable. Everyone works out where the circle has got to from
// the clock alone, so nobody has to be told and nobody can fall out of step.

import { mix, shape, type PoseId, type Shape } from './flow';

export const IN = 4, OUT = 6, BREATH = IN + OUT;
/** A circle begins by the lake this often, for everyone in the world at once. */
export const PERIOD = 600;
/** Raise this whenever PLAN or its lengths change: people only sit with others who breathe to the same plan. */
export const TIMETABLE = 1;
let off = 0;
/** The time circles go by. The phone's own, or the lake's once it has been asked. */
export const clock = () => Date.now() + off;
export const setClock = (ms: number) => void (off = ms);
/** Seconds to sit down in once it has begun. */
export const SETTLE = 14;
export interface Step { pose: PoseId; left: boolean; breaths: number; cue: string; line: string }
const s = (pose: PoseId, breaths: number, cue: string, line: string, left = true): Step => ({ pose, left, breaths, cue, line });
export const PLAN: Step[] = [
  s('belly', 3, 'Hands on your belly', 'Feel it rise and fall. Nothing to change.'),
  s('lift', 3, 'Arms float up', 'Up as you breathe in, down as you breathe out.'),
  s('side', 1, 'Lean to one side', 'Long and easy, only as far as it is kind.'),
  s('side', 1, 'And the other', 'Both ends of you stay heavy.', false),
  s('twist', 1, 'Turn to look behind', 'Grow tall first, then turn.'),
  s('twist', 1, 'And the other way', 'See who is sitting there.', false),
  s('bow', 2, 'Fold forward', 'Let your head be heavy.'),
  s('stand', 1, 'Come up to standing', 'Slowly. There is no hurry here.'),
  s('reach', 3, 'Reach for the sky', 'Gather it all in, and let it down again.'),
  s('lean', 1, 'Bend like a tree', 'The wind is behind you.'),
  s('lean', 1, 'And the other way', 'Roots down, branches over.', false),
  s('warrior', 2, 'A wide, strong stance', 'Look out along your fingers.'),
  s('warrior', 2, 'And turn', 'The same strength, facing the other way.', false),
  s('tree', 2, 'Stand like a tree', 'Everybody wobbles. Trees do too.'),
  s('tree', 2, 'The other foot', 'Find one still thing and look at it.', false),
  s('heart', 1, 'Hands to your heart', 'Stay with the people round you.'),
  s('rest', 2, 'Sit down again', 'Notice what is different.'),
  s('palms', 3, 'The last three, together', 'Breathe as one.'),
];
export const BREATHS = PLAN.reduce((n, p) => n + p.breaths, 0);
export const LENGTH = SETTLE + BREATHS * BREATH;
/** The forest answers, then everyone gives something. */
export const ANSWER = 22, GIVE = 26;

export type Phase = 'wait' | 'settle' | 'breathe' | 'answer' | 'give' | 'over';
export interface Moment { phase: Phase; step: number; /** Which breath of them all. */ breath: number; left: number; rising: boolean; /** 0 empty to 1 full. */ v: number; /** Seconds into this breath. */ into: number; /** How far through the whole thing. */ p: number }

const swell = (k: number) => 0.5 - 0.5 * Math.cos(k * Math.PI);
export const lung = (into: number) => (into < IN ? swell(into / IN) : 1 - swell((into - IN) / OUT));

/** Where a circle that began `t` seconds ago has got to. */
export function momentAt(t: number): Moment {
  const into = (((t - SETTLE) % BREATH) + BREATH) % BREATH, base = { into, v: lung(into), rising: into < IN, step: 0, breath: 0, left: BREATHS, p: Math.min(1, Math.max(0, t / (LENGTH + ANSWER))) };
  if (t < SETTLE) return { ...base, phase: t < 0 ? 'wait' : 'settle' };
  if (t < LENGTH) {
    const breath = Math.floor((t - SETTLE) / BREATH);
    let step = 0, n = breath;
    while (n >= PLAN[step].breaths) n -= PLAN[step++].breaths;
    return { ...base, phase: 'breathe', step, breath, left: BREATHS - breath };
  }
  const phase: Phase = t < LENGTH + ANSWER ? 'answer' : t < LENGTH + ANSWER + GIVE ? 'give' : 'over';
  return { ...base, phase, step: PLAN.length - 1, breath: BREATHS, left: 0 };
}
/** How a body is held at that moment, melting out of the pose before. */
export function bodyAt(t: number): Shape {
  const m = momentAt(t);
  if (m.phase !== 'breathe') return m.phase === 'answer' || m.phase === 'give' ? mix(shape('palms', m.v), shape('rest', m.v), Math.min(1, (t - LENGTH) / 5)) : shape('rest', m.v);
  let first = 0;
  for (let i = 0; i < m.step; i++) first += PLAN[i].breaths;
  const p = PLAN[m.step], was = m.step ? PLAN[m.step - 1] : null, since = t - SETTLE - first * BREATH, now = shape(p.pose, m.v, p.left);
  const k = Math.min(1, since / 3.6);
  return k >= 1 ? now : mix(was ? shape(was.pose, 0, was.left) : shape('rest', 0), now, k * k * (3 - 2 * k));
}
/** The circle by the lake that you can join now: the one that is on, until its last minute, or else the next. */
export function nextStart(now: number): number {
  const s = now / 1000, on = Math.floor(s / PERIOD) * PERIOD;
  return (s - on < LENGTH - 60 ? on : on + PERIOD) * 1000;
}
/** They take turns: one at sunrise, one at sunset. */
export const isDawn = (start: number) => Math.floor(start / 1000 / PERIOD) % 2 === 0;
/** Everybody goes by whichever clock among them is furthest ahead, so they all agree. */
export const ahead = (skews: number[]) => Math.max(0, ...skews.map((q) => (Number.isFinite(q) ? Math.min(20000, q) : 0)));

export const SEATS = 8, INNER = 3.15, OUTER = 4.9;
/** Seat 0 is whoever leads. Seven more by the fire, then a wider ring behind. */
export function seatAt(i: number, x: number, z: number, turn = 0): [number, number, number] {
  const inner = i < SEATS, a = turn + (inner ? (i * 2 * Math.PI) / SEATS : ((i - SEATS + 0.5) * 2 * Math.PI) / 14), r = inner ? INNER : OUTER;
  return [x + Math.sin(a) * r, z + Math.cos(a) * r, a + Math.PI];
}
/** Whose gift reaches you: the nearest person to your left who gave one, all the way round. */
export function giver(mine: number, others: { seat: number; gift: number }[]): number {
  const near = others.filter((q) => q.gift >= 0).sort((a, b) => ((a.seat - mine + 64) % 64) - ((b.seat - mine + 64) % 64));
  return near[0]?.gift ?? -1;
}
