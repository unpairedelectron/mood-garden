// The first evening, and every time you come back. One person, one fire, one
// thing planted; and the next day, what became of it.

import { grow, since } from './growing';
import { bloom, folded } from './memory';
import { MOOD_BY_ID, type MoodId } from './moods';
import type { Person } from './people';
import type { TreeSave } from './state';
import type { Exchange } from './talk';
import { treeHeight } from './forest';
import { heightAt, shore } from './terrain';
import { dayKey } from './wishes';
import type { Action, World } from './world';

const x = (say: string, a: string, ra: string, b: string, rb: string): Exchange => ({ say, a: [a, ra], b: [b, rb] });
/** Where the first evening has got to. */
export const EVE = { arrive: 0, greeted: 1, asked: 2, planted: 4, said: 5, over: 9, returned: 10 } as const;

const DUSK = 20.05;
const HELLO = 'There you are. Come and sit. I kept it going.';
const FIRST = x('Most people see the smoke before they see me. Long day?', 'Very long', 'Then you have picked the right log. Nothing here needs anything from you.', 'Not so bad', 'Good. Sit anyway. The fire does not mind a good mood.');
const INVITE = 'Everyone plants something on their first night. Pick whatever is true today. It does not have to be a nice one.';
/** What she sees you did, and what she asks once you sit again. */
const AFTER: Record<MoodId, [string, Exchange]> = {
  joy: ['An acorn. So it was a good day after all.', x('My mother said joy is the one people forget to plant. They think it will keep.', 'It never keeps', 'No. But an oak does. You can come and lean on it later.', 'I nearly forgot', 'Nearly is fine. It is in the ground now.')],
  calm: ['That one likes quiet. You chose well.', x('Listen. The fire, and nothing else. When did you last hear so little?', 'I cannot remember', 'Then stay until you can. There is plenty of wood.', 'This morning', 'Lucky. Most people have to walk a long way for it.')],
  love: ['Jacaranda. That is somebody, is it not? You need not say who.', x('It flowers before it has leaves, that tree. It cannot wait.', 'I know the feeling', 'I thought you might. It showed in your hands.', 'That sounds foolish', 'It is. It is also the best week of the year.')],
  hope: ['A fir. It weighs almost nothing, that seed. Did you notice?', x('I planted one the winter I could not see past the next week.', 'And then?', 'Next week came. Then another. The tree did not hurry me.', 'Is it still there?', 'You walked past it on the way in. It is the tall one.')],
  courage: ['A pine. It will take the wind for all the others.', x('Something hard tomorrow, or something hard today?', 'Tomorrow', 'Then it will already be standing when you get there.', 'Today', 'And you still knelt down and planted a tree. Look at you.')],
  sorrow: ['The olive. Thank you for bringing that one here.', x('We do not have to talk. I can just put another log on.', 'I would like that', 'Good. I am in no hurry at all.', 'It helps a little', 'A little is a fair amount, some evenings.')],
};
const SECRET = 'You told it something. I did not hear, and I will not ask. That stays between you two.';
const NIGHT = 'I think that is all for one day. It does its growing when nobody is watching, so go and sleep. Come and see it tomorrow.';
/** The day after. */
const AGAIN: Record<MoodId, Exchange> = {
  joy: x('You came back. So did the sun, and look at your oak.', 'It is so tall', 'They shoot up when they start from something good.', 'I had to see it', 'I know. I have been out twice this morning to look myself.'),
  calm: x('You came back. I have hardly moved. It seemed a shame to disturb it.', 'Quiet night?', 'The quietest. One owl, and he apologised.', 'I slept well', 'Good. It suits you.'),
  love: x('You came back. I watered around it, not on it. It is not mine to water.', 'That was kind', 'It is a small thing. Small things are most of it.', 'Did it flower?', 'Not yet. It is thinking about it. You can tell.'),
  hope: x('You came back. I hoped you would, which seems right, for that tree.', 'I said I would', 'You did not, actually. But you looked like it.', 'I nearly did not', 'Nearly. And here you are with leaves in your hair.'),
  courage: x('You came back. How did it go, the hard thing?', 'It is done', 'Then sit down. That is the part people skip.', 'Not yet', 'It will keep. The pine is up, whatever happens.'),
  sorrow: x('You came back. I am glad. No other reason needed.', 'Me too', 'Good. There is tea, and there is saying nothing. Both are free.', 'It still aches', 'Yes. It may, for a while. The olive does not mind how long.'),
};

const up = (m: number) => (m < 0.45 ? 'your ankle' : m < 0.85 ? 'your knee' : m < 1.25 ? 'your waist' : m < 1.7 ? 'your shoulder' : '');
/** How far it has come, in words you can picture. */
export function change(before: number, after: number): string {
  if (after - before < 0.15) return after > 1.7 ? 'It has been standing here, keeping your place.' : '';
  const a = up(before), b = up(after);
  if (a && !b) return `It came up to ${a} when you left. Now it is taller than you.`;
  if (a && a !== b) return `It came up to ${a} when you left. Now it reaches ${b}.`;
  const m = Math.round((after - before) * 10) / 10;
  return `It has grown ${m >= 1.95 ? `${Math.round(m)} metres` : m >= 0.95 ? 'a metre' : 'a little'} while you were away.`;
}
const WEEK = 7 * 864e5;
/** A sorrow that has come into flower and has not told you yet, or asked a week ago and was told: not yet. */
export const flowering = (trees: TreeSave[], now = Date.now()) => {
  const l = trees.filter((t) => bloom(t, now) > 0 && (!t.asked || (folded(t) && now - t.asked > WEEK)));
  // One that is keeping words for you goes first.
  return l.find(folded) ?? l[0] ?? null;
};
/** Which tree meets you: something you said an even while ago, or else whatever has changed the most. */
export function meets(trees: TreeSave[], was: Map<number, number>, now = Date.now()): TreeSave | null {
  const day = (t: TreeSave) => Math.round((new Date(now).setHours(12, 0, 0, 0) - new Date(t.planted).setHours(12, 0, 0, 0)) / 864e5);
  const old = trees.filter((t) => t.planted > 0 && day(t) >= 1);
  const special = old.filter((t) => [7, 30, 100, 365, 730].includes(day(t)) && t.note && t.mood !== 'sorrow');
  if (special.length) return special[special.length - 1];
  const grew = (t: TreeSave) => treeHeight(t) - treeHeight({ ...t, growth: was.get(t.id) ?? t.growth }) + (t.note && t.mood !== 'sorrow' ? 0.4 : 0);
  return old.reduce<TreeSave | null>((a, t) => (!a || grew(t) > grew(a) ? t : a), null);
}

export interface Card { kind: 'again' | 'night'; mood: MoodId; head: string; words: string; text: string; /** An olive in flower, with something folded away in it. */ ask?: TreeSave }

export class Evening {
  keeper: Person | null = null;
  /** The interface: a quiet card, or none; and a word of help. */
  onCard: (c: Card | null) => void = () => {};
  onHint: (text: string) => void = () => {};
  onChange: () => void = () => {};
  private w: World;
  private t = 0;
  private hint = '';
  private busy = false;
  private told = false;
  private lens = 1;
  private stood: [number, number] = [0, 0];
  private rise: { t: TreeSave; from: number; to: number; k: number } | null = null;
  private away: Map<number, number> = new Map();

  constructor(w: World) {
    this.w = w;
  }
  private get at() {
    return this.w.home.eve;
  }
  private set at(v: number) {
    this.w.home.eve = v;
    this.t = 0;
    this.w.actionIn = 0;
    this.onChange();
  }
  /** Still in the first evening. */
  get on() {
    return this.at < EVE.over;
  }
  /** Showing you round your own forest again. */
  get showing() {
    return !!this.rise;
  }
  private get fire() {
    return this.w.home.builds.find((b) => b.kind === 'fire') ?? null;
  }

  /** Dusk, a clearing, and a light between the trees. */
  start() {
    const w = this.w, s = w.home;
    if (!this.on) return;
    w.env.setHour(DUSK);
    w.env.pace = 0.1;
    w.env.fair();
    if (!this.fire) {
      const [fx, fz] = this.site();
      s.builds.push({ id: s.nextId++, kind: 'fire', x: fx, z: fz, rot: 0.4, made: Date.now() });
      w.refresh();
    }
    const f = this.fire!;
    if (this.at <= EVE.greeted) {
      // Far enough to see it as a glow first.
      this.at = EVE.arrive;
      for (const [d, k] of [12, 11, 13, 10, 9].flatMap((d) => [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2].map((k) => [d, k]))) {
        const a = f.rot + Math.PI + k, X = f.x + Math.sin(a) * d, Z = f.z + Math.cos(a) * d;
        if (shore(X, Z) < 2 || !w.open(X, Z, 1.1) || ![0.3, 0.5, 0.7].every((q) => w.open(f.x + (X - f.x) * q, f.z + (Z - f.z) * q, 0.7))) continue;
        w.pos.set(X, heightAt(X, Z), Z);
        w.turnTo(f.x, f.z);
        break;
      }
    } else w.standBy(f, 4.2);
    void this.seat();
    w.fade = 1;
    w.ground();
  }
  private site(): [number, number] {
    for (let i = 0; i < 260; i++) {
      const a = i * 2.4, r = 4 + i * 0.05, X = -5 + Math.sin(a) * r, Z = -4 + Math.cos(a) * r;
      if (shore(X, Z) > 4 && this.w.open(X, Z, 3.6) && !this.w.finds.spots().some((q) => Math.hypot(q[0] - X, q[1] - Z) < 3)) return [X, Z];
    }
    return [-3, -4];
  }
  private async seat() {
    const f = this.w.builds.list.find((l) => l.save === this.fire || l.save.id === this.fire?.id);
    if (!f || this.keeper) return;
    try {
      this.keeper = await this.w.company.host('elin', f, 0);
    } catch {
      // No connection for her: the evening goes on, and the forest opens up.
      this.finish();
    }
  }

  /** If you have wandered off, or have not found it yet: which way the fire is. */
  lead(): { x: number; z: number; n: string } | null {
    const f = this.fire;
    if (!f || this.w.ritual.on || this.rise || this.w.visiting) return null;
    const far = Math.hypot(f.x - this.w.pos.x, f.z - this.w.pos.z) > 7;
    if (!far || !(this.on ? this.at !== EVE.arrive || this.t > 14 : this.keeper && this.hint)) return null;
    return { x: f.x, z: f.z, n: 'The fire' };
  }

  offers(): Action[] | null {
    const w = this.w, f = this.fire;
    if (this.rise && this.rise.k < 1) return [];
    if (!this.on || !f) return null;
    if (w.doings.talk) return w.doings.byFire([]);
    const d = Math.hypot(f.x - w.pos.x, f.z - w.pos.z), sit: Action[] = !w.seat && d < 4.4 ? [{ id: 'sit', label: 'Sit by the fire' }] : [];
    if (this.at === EVE.greeted || this.at === EVE.planted) return sit;
    if (this.at === EVE.asked) return this.told || !w.seat ? [{ id: 'evePlant', label: 'Plant something' }] : [];
    if (this.at === EVE.said) return this.told ? [{ id: 'eveNight', label: 'Goodnight' }, { id: 'eveStay', label: 'Stay a while' }] : [];
    return [];
  }
  act(id: string) {
    if (id === 'evePlant') this.w.kneel();
    else if (id === 'eveNight') this.goodnight();
    else if (id === 'eveStay') this.finish();
  }
  /** Something has been planted. */
  grew(t: TreeSave) {
    if (!this.on) return;
    this.told = false;
    this.at = EVE.planted;
    const p = this.keeper;
    if (p) this.w.doings.say(p, AFTER[t.mood][0]);
  }
  private goodnight() {
    const t = this.w.home.trees[this.w.home.trees.length - 1];
    this.finish();
    if (!t) return;
    const tomorrow = treeHeight({ ...t, growth: grow(t.growth, 20 * 3600) });
    this.w.dim = 0.62;
    this.onCard({ kind: 'night', mood: t.mood, head: 'Goodnight', words: t.mood === 'sorrow' ? '' : t.note, text: `Your ${MOOD_BY_ID[t.mood].tree.toLowerCase()} is in the ground. By this time tomorrow it will be ${tomorrow > 1.7 ? 'taller than you' : 'up to your shoulder'}.${t.mood === 'sorrow' ? ` In about three months it will flower${t.note ? ', and it will keep what you told it until then' : ''}.` : ''}` });
  }
  /** The evening is yours now. */
  private finish() {
    this.at = EVE.over;
    this.w.home.homed = dayKey();
    this.w.env.pace = 1;
    this.say('');
    this.w.company.release();
    this.w.setZoom((this.lens = 1));
    this.w.store();
  }
  private say(h: string) {
    if (h === this.hint) return;
    this.hint = h;
    this.onHint(h);
  }

  /** Back again after a night or more. True if there is something to show. */
  back(was: Map<number, number>, hours: number): boolean {
    const w = this.w, s = w.home;
    if (this.on || hours < 4 || s.homed === dayKey()) return false;
    const olive = flowering(s.trees), t = olive ?? meets(s.trees, was);
    if (!t) return false;
    this.away = was;
    s.homed = dayKey();
    const from = Math.min(t.growth, this.away.get(t.id) ?? t.growth);
    this.rise = { t, from, to: t.growth, k: 0 };
    const tall = treeHeight(t), a = treeHeight({ ...t, growth: from }), gap = 2.3 + Math.min(4, tall * 0.35);
    if (s.settings.time === 'drift') w.env.setHour(9.2);
    w.env.fair();
    w.standBy(t, gap);
    w.ground();
    // You to one side, the tree to the other.
    w.yaw = w.yawT = w.yaw + 0.42;
    w.pitchT = w.pitch = Math.min(0.16, tall * 0.02);
    this.stood = [w.pos.x, w.pos.z];
    if (t.growth - from > 0.004) t.growth = from;
    w.refresh();
    const def = MOOD_BY_ID[t.mood];
    if (olive) {
      const first = !olive.asked;
      olive.asked = Date.now();
      this.onCard({ kind: 'again', mood: 'sorrow', head: first ? 'Your olive is in flower' : 'Still in flower', words: '', text: `You planted it ${since(t.planted)}, when something hurt.${folded(t) ? ' You told it something then. It has kept it for you. Are you ready to hear it?' : ' Look what it has made of it.'}`, ...(folded(t) ? { ask: t } : {}) });
    } else this.onCard({ kind: 'again', mood: t.mood, head: `${since(t.planted).replace(/^./, (c) => c.toUpperCase())}, for ${def.name.toLowerCase()}`, words: t.mood === 'sorrow' ? '' : t.note, text: change(a, tall) });
    if (s.eve === EVE.over && this.fire) void this.seat();
    return true;
  }

  update(dt: number) {
    const w = this.w, f = this.fire;
    if (this.rise) {
      const r = this.rise, was = r.k;
      r.k = Math.min(1, r.k + dt / 6.5);
      const k = r.k < 0.2 ? 0 : (r.k - 0.2) / 0.8;
      r.t.growth = r.from + (r.to - r.from) * k * k * (3 - 2 * k);
      if (was < 0.2 && r.k >= 0.2 && r.to - r.from > 0.004) w.audio.sprout(['joy', 'calm', 'love', 'hope', 'courage', 'sorrow'].indexOf(r.t.mood));
      w.forest.resize();
      if (r.k >= 1) {
        this.rise = null;
        w.refresh();
        this.onChange();
        if (this.keeper) this.say('Someone is by the fire');
      }
    }
    const p = this.keeper;
    if (!f || !p || w.visiting) return;
    const d = Math.hypot(f.x - w.pos.x, f.z - w.pos.z), seated = !!w.seat?.fire;
    this.t += dt;
    // Lean in a little while the two of you talk.
    if (this.on) {
      const want = seated && w.dist > 1 && !this.busy ? 1.12 : seated && w.dist > 1 ? 1.34 : 1;
      if (Math.abs(want - this.lens) > 0.004) w.setZoom((this.lens += (want - this.lens) * Math.min(1, dt * 0.9)));
    }
    if (!this.on) {
      // The day after: she is still there, and has something to say.
      if (w.home.eve === EVE.over && !this.rise && !this.busy && w.home.homed === dayKey() && this.hint) {
        if (d < 5.2 && Math.hypot(w.pos.x - this.stood[0], w.pos.z - this.stood[1]) > 0.8 && w.vel.length() < 0.3) {
          this.busy = true;
          this.say('');
          w.face(p.root.position.x, p.root.position.z);
          const t = w.home.trees[w.home.trees.length - 1];
          w.doings.converse(p, AGAIN[t?.mood ?? 'calm'], () => {
            this.busy = false;
            w.home.eve = EVE.returned;
            this.keeper = null;
            w.company.release();
            w.store();
          });
        }
      }
      return;
    }
    if (w.ritual.on) {
      this.say('');
      return;
    }
    if (this.at === EVE.arrive) {
      if (this.t > 5) this.say('Walk toward the light');
      if (d < 6.5) {
        this.say('');
        w.doings.say(p, HELLO);
        p.gesture('wave', 2.4);
        this.at = EVE.greeted;
      }
    } else if (this.at === EVE.greeted) {
      if (seated && !this.busy && this.t > 1.8) {
        this.busy = true;
        w.doings.converse(p, FIRST, () => {
          this.busy = false;
          this.told = false;
          this.at = EVE.asked;
        });
      } else if (!seated) this.t = 0;
    } else if (this.at === EVE.asked) {
      if (!this.told && this.t > 0.8) {
        w.doings.say(p, INVITE);
        this.told = true;
        w.actionIn = 0;
      }
    } else if (this.at === EVE.planted) {
      if (seated && !this.busy && this.t > 1.8) {
        this.busy = true;
        const t = w.home.trees[w.home.trees.length - 1];
        w.doings.converse(p, AFTER[t?.mood ?? 'calm'][1], () => {
          this.busy = false;
          this.told = false;
          this.at = EVE.said;
          if (t?.note) w.doings.say(p, SECRET);
        });
      } else if (!seated && !this.busy) {
        this.t = Math.min(this.t, 1);
        this.say(d > 5 ? 'Go back to the fire' : '');
      } else this.say('');
    } else if (this.at === EVE.said) {
      // A while of nothing but the fire.
      if (!this.told && this.t > 11) {
        this.told = true;
        w.doings.say(p, NIGHT);
        w.actionIn = 0;
      }
    }
  }
}
