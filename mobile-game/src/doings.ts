// Small things to do: by the fire, with the people you meet, for the trees, and
// with the animals. Every one of them is something you can see happen.

import * as THREE from 'three';
import type { Animal } from './animals';
import type { PersonId } from './cast';
import { natural, U } from './env';
import type { Person } from './people';
import { buzz } from './native';
import { DRINK, STANDS, THIRST, grow } from './growing';
import type { TreeSave } from './state';
import { LIVES, isLife, next as nextOf, remembers, told } from './lives';
import { folded, turned } from './memory';
import { AFTER, ERRANDS, HELLO, MURMURS, TALKS, THANKS, type ErrandKind, type Exchange } from './talk';
import { heightAt, shore } from './terrain';
import { treeHeight } from './forest';
import type { Action, World } from './world';
import { MOOD_BY_ID } from './moods';

interface Line { p: Person; text: string; left: number }
interface Flying { o: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; lift: number; done: () => void }
interface Errand { kind: ErrandKind; who: PersonId; got: number; spots: { x: number; z: number; o: THREE.Object3D; halo: THREE.Sprite }[] }

const secs = (s: string) => 1.7 + s.length * 0.052;
const pick = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const UP = new THREE.Vector3(0, 1, 0);
const V = new THREE.Vector3();
/** When bread on a stick is done, and when it is overdone. */
export const GOLDEN = 7, DARK = 14;
export const toasted = (t: number): 'pale' | 'golden' | 'dark' => (t < GOLDEN ? 'pale' : t < DARK ? 'golden' : 'dark');
/** How well an animal knows you. */
export const STAGES = ['Wary of you', 'Curious about you', 'Knows you', 'Trusts you', 'Your friend'];
export const stage = (trust: number) => STAGES[Math.min(4, Math.max(0, Math.floor(trust)))];

export class Doings {
  readonly group = new THREE.Group();
  readonly lines: Line[] = [];
  /** Who you are talking to, and what you could say. */
  talk: { p: Person; ex: Exchange | null; ready: boolean; then?: () => void } | null = null;
  errand: Errand | null = null;
  /** Your hands reach for these while tending or stroking. */
  hands: [THREE.Vector3 | null, THREE.Vector3 | null] | null = null;
  gaze: THREE.Vector3 | null = null;
  private w: World;
  private toast: { t: number; bread: THREE.MeshLambertMaterial; said: number } | null = null;
  private more = false;
  private queue: { left: number; f: () => void }[] = [];
  private flying: Flying[] = [];
  private busy = 0;
  private aside = 14;
  private drops: THREE.Points;
  private dropV = new Float32Array(90 * 3);
  private pouring = 0;
  private helped = new Set<Person>();
  private gust = 0;
  private stroking: { a: Animal; t: number; x: number; z: number } | null = null;
  /** Where to stand for what you are doing. */
  closer: [number, number] | null = null;
  private apple: { a: Animal; o: THREE.Object3D; hand: boolean; t: number } | null = null;
  private mugGeo: THREE.BufferGeometry[] = [];
  private mugMat: THREE.Material[] = [];
  private halo: THREE.Texture;

  constructor(w: World, halo: THREE.Texture) {
    this.w = w;
    this.halo = halo;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3).fill(-99), 3));
    this.drops = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xbfd6e6, map: halo, size: 0.026, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
    this.drops.frustumCulled = false;
    this.drops.visible = false;
    this.ring.visible = false;
    this.ring.renderOrder = 3;
    this.ring.layers.set(1);
    this.group.add(this.drops, this.ring);
    const cup = new THREE.LatheGeometry([[0, 0.002], [0.036, 0.002], [0.039, 0.006], [0.0395, 0.082], [0.041, 0.085], [0.0375, 0.085], [0.036, 0.01], [0, 0.008]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
    const rim = new THREE.TorusGeometry(0.0395, 0.0018, 6, 28).rotateX(Math.PI / 2).translate(0, 0.085, 0), ear = new THREE.TorusGeometry(0.024, 0.0042, 8, 18, Math.PI * 1.1).rotateZ(-Math.PI * 0.55).scale(0.8, 1, 1).translate(0.04, 0.045, 0), tea = new THREE.CircleGeometry(0.0365, 24).rotateX(-Math.PI / 2).translate(0, 0.07, 0);
    this.mugGeo = [cup, rim, ear, tea];
    const m = (c: number, key: string) => natural(new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }), { key });
    this.mugMat = [m(0xd9d4c6, 'mug'), m(0x23364d, 'mug'), m(0xd9d4c6, 'mug'), m(0x3a1d0c, 'mug')];
  }
  private get me() {
    return this.w.company.me;
  }
  private mug() {
    const g = new THREE.Group();
    this.mugGeo.forEach((q, i) => g.add(new THREE.Mesh(q, this.mugMat[i])));
    return g;
  }
  private later(left: number, f: () => void) {
    this.queue.push({ left, f });
  }
  /** Someone says something: it stands beside them while their mouth moves. */
  say(p: Person, text: string) {
    for (let i = this.lines.length - 1; i >= 0; i--) if (this.lines[i].p === p) this.lines.splice(i, 1);
    this.lines.push({ p, text, left: secs(text) + 1.2 });
    p.speak(Math.min(4.5, secs(text) * 0.7));
  }

  /** Someone who lives out there greets you, or has something to say about an errand. */
  greet(p: Person, text: string, wave = true) {
    const me = this.me;
    if (!me) return;
    this.face(p.root.position.x, p.root.position.z);
    if (wave) {
      me.gesture('wave', 2.6);
      if (p.pose === 'stand') p.gesture('wave', 2.8);
      this.w.ev.deed('talk');
    }
    this.later(wave ? 1.5 : 0.3, () => this.say(p, text));
  }
  /** Reach for something, or look at it, for a while. */
  hold(hands: [THREE.Vector3 | null, THREE.Vector3 | null] | null, gaze: THREE.Vector3 | null, secs: number) {
    this.hands = hands;
    this.gaze = gaze;
    this.busy = secs;
    if (gaze) this.face(gaze.x, gaze.z);
  }

  /** Put down whatever you are doing. */
  stop() {
    this.toast = null;
    this.more = false;
    this.busy = 0;
    this.pouring = 0;
    this.drops.visible = false;
    this.hands = this.gaze = null;
    this.stroking = null;
    if (this.apple?.hand) this.apple = null;
    this.me?.busyWith(null);
    if (this.talk) {
      this.talk = null;
      this.queue.length = 0;
    }
  }
  /** Leaving this forest, or the evening is over. */
  clear() {
    this.stop();
    this.lines.length = 0;
    this.queue.length = 0;
    for (const f of this.flying.splice(0)) this.group.remove(f.o);
    this.drop();
    this.endErrand();
  }

  // ---------------------------------------------------------- what is offered
  /** By a fire: things to do while you sit. */
  byFire(tunes: Action[]): Action[] {
    const up: Action = { id: 'stand', label: 'Stand up' };
    if (this.talk) return this.talking();
    if (this.toast) return [{ id: 'eat', label: 'Take it out' }];
    if (this.more) return [{ id: 'warm', label: 'Warm your hands' }, { id: 'mug', label: 'Hot drink' }, { id: 'breathe', label: 'Breathe' }, this.w.env.day > 0.5 ? { id: 'night', label: 'Wait for night' } : { id: 'morning', label: 'Wait for morning' }, ...tunes, { id: 'less', label: 'Back' }];
    const who = this.w.company.seated();
    return [...(who.length ? [{ id: 'talk' as const, label: 'Talk' }] : []), { id: 'toast', label: 'Toast bread' }, { id: 'log', label: 'Add a log' }, { id: 'more', label: 'More' }, up];
  }
  private talking(): Action[] {
    const t = this.talk!;
    return t.ready && t.ex ? [{ id: 'say0', label: t.ex.a[0] }, { id: 'say1', label: t.ex.b[0] }] : [];
  }
  /** Someone out for a walk, close enough to speak to. */
  withPerson(): Action[] {
    if (this.talk) return this.talking();
    const c = this.w.company, v = c.wanderer;
    if (!v || Math.hypot(v.x - this.w.pos.x, v.z - this.w.pos.z) > 3.4) return [];
    const name = v.p.def.name, e = this.errand;
    if (!v.greeted) return [{ id: 'hello', label: `Say hello to ${name}` }];
    const o: Action[] = [];
    if (e && e.got >= ERRANDS[e.kind].of) return [{ id: 'give', label: ERRANDS[e.kind].back }];
    o.push({ id: 'talk', label: 'Talk' });
    if (!e && !this.helped.has(v.p)) o.push({ id: 'help', label: 'Can I help?' });
    o.push(v.along ? { id: 'apart', label: 'Part ways' } : { id: 'along', label: 'Walk together' });
    return o;
  }
  /** Something for an errand lying at your feet. */
  toGather(): Action[] {
    const s = this.spot(1.7);
    return s ? [{ id: 'gather', label: this.errand!.kind === 'posy' ? 'Pick this flower' : 'Pick it up' }] : [];
  }
  /** The tree or flowers in front of you. */
  withPlants(): Action[] {
    const o: Action[] = [], t = this.tree();
    if (t && folded(t) && turned(t)) o.push({ id: 'unfold', label: 'Read what you told it' });
    if (t && t.growth < 1 && Date.now() - (t.drank ?? 0) > THIRST * 1000) o.push({ id: 'water', label: 'Water it' });
    else if (t && t.growth >= STANDS) o.push({ id: 'touch', label: 'Rest your hand on it' });
    if (this.w.forest.flowerNear(this.w.save.trees, this.w.pos.x, this.w.pos.z, 1.5)) o.push({ id: 'smell', label: 'Smell the flowers' });
    return o;
  }
  private tree(): TreeSave | null {
    const P = this.w.pos;
    let best: TreeSave | null = null, bd = 1.7;
    for (const t of this.w.save.trees) {
      const d = Math.hypot(t.x - P.x, t.z - P.z) - 0.18 - treeHeight(t) * 0.032;
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }
  get busyFeeding() {
    return !!this.apple;
  }
  get idle() {
    return !this.busy && !this.toast && !this.talk && !this.stroking && !this.apple;
  }

  // ------------------------------------------------------------------ doing it
  /** True if this was one of ours. */
  act(id: string): boolean {
    const w = this.w, me = this.me, fire = w.seat?.fire ? w.builds.nearest(['fire'], w.pos.x, w.pos.z, 5) : null;
    switch (id) {
      case 'more': this.more = true; return true;
      case 'less': this.more = false; return true;
      case 'warm':
        me?.busyWith('warm');
        this.busy = 14;
        w.company.copy('warm');
        return true;
      case 'mug':
        me?.busyWith('mug', this.mug());
        this.busy = 45;
        w.audio.pour();
        if (this.w.company.seated().length) this.later(2, () => w.company.seated().slice(0, 1).forEach((p) => p.busyWith('mug', this.mug())));
        return true;
      case 'log': {
        if (!fire || !me) return true;
        const o = w.builds.stick(0.46, 0.042);
        me.busyWith('offer', o);
        this.busy = 1.1;
        this.later(0.9, () => {
          const from = me.itemAt(new THREE.Vector3());
          me.busyWith(null);
          this.busy = 0;
          o.rotation.set(0, me.heading + 1.1, 0);
          this.throw(o, from, new THREE.Vector3(fire.save.x + (Math.random() - 0.5) * 0.2, fire.y + 0.32, fire.save.z), 0.75, 0.5, () => {
            w.builds.fed = fire;
            w.builds.flare = 1;
            w.audio.crackle();
            buzz('soft');
            w.company.seated().forEach((p) => (p.smile = 0.9));
            this.later(7, () => this.group.remove(o));
          });
        });
        w.ev.deed('sit');
        return true;
      }
      case 'toast': {
        if (!me) return true;
        const g = new THREE.Group(), mat = natural(new THREE.MeshLambertMaterial({ color: 0xf2dcae }), { key: 'bread' }), b = new THREE.SphereGeometry(1, 20, 14), p = b.attributes.position;
        // Dough wound round the end of a stick.
        for (let i = 0; i < p.count; i++) {
          const z = p.getZ(i), a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + 0.13 * Math.sin(z * 9 + a);
          p.setXYZ(i, p.getX(i) * 0.03 * k, p.getY(i) * 0.03 * k, z * 0.085);
        }
        b.computeVertexNormals();
        const bread = new THREE.Mesh(b, mat), tilt = new THREE.Group();
        bread.position.z = 1.36;
        tilt.add(w.builds.stick(1.42, 0.0085), bread);
        tilt.rotation.x = -0.03;
        g.add(tilt);
        me.busyWith('stick', g);
        this.toast = { t: 0, bread: mat, said: 0 };
        w.ev.toast('Hold it over the embers, and watch the colour.');
        return true;
      }
      case 'eat': {
        if (!this.toast || !me) return true;
        const how = toasted(this.toast.t), with_ = w.company.seated(), color = this.toast.bread.color.clone();
        const piece = () => {
          const g = new THREE.Group();
          g.add(new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10).scale(1, 1, 1.4), natural(new THREE.MeshLambertMaterial({ color }), { key: 'bread' })));
          return g;
        };
        this.toast = null;
        me.busyWith('smell', piece());
        this.busy = 4.5;
        w.ev.toast({ pale: 'Warm, soft and a little doughy.', golden: 'Golden all the way round.', dark: 'Quite black. Still tastes of the evening.' }[how]);
        if (how === 'golden') buzz('good');
        if (with_[0]) this.later(1.6, () => {
          with_[0].busyWith('smell', piece());
          this.say(with_[0], pick(THANKS[how]));
          this.later(4, () => with_[0].busyWith(null));
        });
        w.ev.deed('toast');
        return true;
      }
      case 'talk': this.begin(); return true;
      case 'say0': case 'say1': this.answer(id === 'say0' ? 'a' : 'b'); return true;
      case 'hello': {
        const v = w.company.wanderer;
        if (!v || !me) return true;
        v.greeted = true;
        v.stay = 14;
        me.gesture('wave', 2.6);
        this.face(v.x, v.z);
        this.later(0.7, () => {
          v.p.gesture('wave', 2.8);
          this.later(1.7, () => this.say(v.p, pick(HELLO)));
        });
        w.audio.deliver(2);
        w.ev.deed('talk');
        return true;
      }
      case 'along': case 'apart': {
        const v = w.company.wanderer;
        if (v) {
          v.along = id === 'along';
          this.say(v.p, v.along ? pick(['With pleasure. You lead.', 'Lovely. No hurry.']) : pick(['Thank you for the walk.', 'I will wander on, then.']));
        }
        return true;
      }
      case 'help': this.ask(); return true;
      case 'gather': this.gather(); return true;
      case 'give': this.give(); return true;
      case 'unfold': {
        const t = this.tree();
        if (t) w.ev.unfold(t);
        return true;
      }
      case 'water': this.water(); return true;
      case 'touch': this.touch(); return true;
      case 'smell': this.smell(); return true;
      case 'stroke': {
        const a = w.closest(3.2);
        if (a && me) {
          const d = Math.hypot(w.pos.x - a.pos.x, w.pos.z - a.pos.z) || 1, r = { deer: 0.72, stag: 0.95, fox: 0.6 }[a.kind];
          this.stroking = { a, t: 0, x: a.pos.x + ((w.pos.x - a.pos.x) / d) * r, z: a.pos.z + ((w.pos.z - a.pos.z) / d) * r };
          a.hold = 9;
          w.ev.deed('stroke');
        }
        return true;
      }
      case 'apple': {
        const a = w.meant && !w.meant.gone ? w.meant : w.closest(9);
        if (a) this.offer(a);
        return true;
      }
    }
    return false;
  }
  private face(x: number, z: number) {
    if (this.me && !this.w.seat) this.me.heading = Math.atan2(x - this.w.pos.x, z - this.w.pos.z);
  }
  private throw(o: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, dur: number, lift: number, done: () => void) {
    this.group.add(o);
    o.position.copy(from);
    this.flying.push({ o, from: from.clone(), to, t: 0, dur, lift, done });
  }

  // --------------------------------------------------------------- talking
  private begin() {
    const w = this.w, me = this.me, v = w.company.wanderer, seated = w.company.seated();
    const due = (q: Person) => (isLife(q.def.id) && nextOf(w.home, q.def.id) ? 0 : 1) + (isLife(q.def.id) ? w.home.lives[q.def.id].small * 0.1 : 0);
    const p = w.seat?.fire ? seated.sort((a, b) => due(a) - due(b))[0] : (w.beyond.near(3.6)?.p ?? v?.p), id = p?.def.id;
    if (!p || !me || !isLife(id)) return;
    if (v && p === v.p) v.stay = 90;
    this.face(p.root.position.x, p.root.position.z);
    w.ev.deed('talk');
    const H = w.home, tale = nextOf(H, id), small = TALKS[id][H.lives[id].small] ?? null, line = remembers(H, id, w.gone) || (tale || small ? '' : pick(AFTER));
    w.gone = 0;
    const go = () => {
      if (tale) this.converse(p, tale.talk[0], () => this.converse(p, tale.talk[1], () => {
        told(H, id);
        w.audio.found();
        w.ev.toast(`${p.def.name} told you: “${tale.name}”. ${H.lives[id].n === LIVES[id].tells.length ? 'You know the whole of it now.' : 'There will be more, another day.'}`);
      }));
      else if (small) this.converse(p, small, () => H.lives[id].small++);
      else this.talk = null;
      w.actionIn = 0;
    };
    if (!line) return go();
    this.talk = { p, ex: null, ready: false };
    this.say(p, line);
    me.gesture('listen', 5);
    this.later(secs(line) + 0.4, go);
  }
  /** A particular conversation with someone, and what follows it. */
  converse(p: Person, ex: Exchange, then: () => void) {
    this.talk = { p, ex, ready: false, then };
    this.say(p, ex.say);
    this.me?.gesture('listen', 5);
    this.later(Math.min(3.2, secs(ex.say) * 0.6), () => {
      if (this.talk) this.talk.ready = true;
      this.w.actionIn = 0;
    });
  }
  private answer(k: 'a' | 'b') {
    const t = this.talk, w = this.w, me = this.me;
    if (!t?.ex || !t.ready || !me) return;
    const [mine, theirs] = t.ex[k], id = t.p.def.id;
    t.ready = false;
    this.say(me, mine);
    this.later(Math.min(2.6, secs(mine) * 0.8), () => {
      this.say(t.p, theirs);
      me.gesture('listen', 5);
      t.p.smile = 0.9;
      this.later(secs(theirs), () => {
        if (Math.random() < 0.5) me.gesture('laugh', 3);
        const then = t.then;
        this.talk = null;
        then?.();
        const n = (w.home.bonds[id] = (w.home.bonds[id] ?? 0) + 1);
        if (n === 4) {
          w.home.seeds = Math.min(20, w.home.seeds + 2);
          w.audio.found();
          w.ev.toast(`${t.p.def.name} is a friend now, and gives you two old seeds. Your next trees will come up as saplings.`);
        }
        w.store();
        w.actionIn = 0;
      });
    });
  }

  // ---------------------------------------------------------------- errands
  private ask() {
    const v = this.w.company.wanderer, w = this.w;
    if (!v || this.errand) return;
    const kind = pick(['posy', 'wood', 'hat'] as const), d = ERRANDS[kind], spots: Errand['spots'] = [];
    for (let i = 0; i < 400 && spots.length < d.of; i++) {
      const a = Math.random() * 6.28, r = kind === 'hat' ? 13 + Math.random() * 7 : 5 + Math.random() * 9, x = v.x + Math.sin(a) * r, z = v.z + Math.cos(a) * r;
      if (shore(x, z) < 2 || Math.hypot(x, z) > 72 || !w.open(x, z, 0.7) || spots.some((s) => Math.hypot(s.x - x, s.z - z) < 3)) continue;
      const o = kind === 'hat' ? w.builds.prop('hat') : kind === 'wood' ? w.builds.stick(0.55, 0.016) : w.forest.sample(pick(['flower_gazania', 'dandelion_01', 'celandine_01']));
      o.position.set(x, heightAt(x, z) + (kind === 'wood' ? 0.05 : 0.01), z);
      o.rotation.y = a * 3;
      if (kind === 'posy') o.scale.setScalar(1.5);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, color: 0xffd98a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      halo.position.set(x, o.position.y + 0.25, z);
      halo.scale.setScalar(0.9);
      halo.layers.set(1);
      this.group.add(o, halo);
      spots.push({ x, z, o, halo });
    }
    if (spots.length < d.of) return this.endErrand();
    this.errand = { kind, who: v.p.def.id, got: 0, spots };
    this.helped.add(v.p);
    v.stay = 600;
    this.face(v.x, v.z);
    this.say(v.p, d.ask);
    this.later(3, () => w.ev.toast(`${d.go}. The needle shows the way.`));
  }
  private spot(max: number) {
    let best: Errand['spots'][number] | null = null;
    for (const s of this.errand?.spots ?? []) {
      const d = Math.hypot(s.x - this.w.pos.x, s.z - this.w.pos.z);
      if (d < max) { max = d; best = s; }
    }
    return best;
  }
  /** Where the errand leads next. */
  lead(): { x: number; z: number; n: string } | null {
    const e = this.errand, v = this.w.company.wanderer;
    if (!e) return null;
    const s = this.spot(1e9);
    if (s) return { x: s.x, z: s.z, n: e.kind === 'hat' ? 'The hat' : e.kind === 'posy' ? 'A wild flower' : 'A dry stick' };
    return v ? { x: v.x, z: v.z, n: v.p.def.name } : null;
  }
  private gather() {
    const e = this.errand, s = this.spot(1.9), w = this.w;
    if (!e || !s) return;
    this.face(s.x, s.z);
    w.crouch = 1.5;
    e.spots.splice(e.spots.indexOf(s), 1);
    this.group.remove(s.halo);
    this.later(0.7, () => {
      this.group.remove(s.o);
      w.audio.rustle();
      e.got++;
      buzz('soft');
      w.ev.toast(ERRANDS[e.kind].one(e.got, ERRANDS[e.kind].of));
      w.actionIn = 0;
    });
  }
  private bunch(kind: ErrandKind) {
    const g = new THREE.Group();
    if (kind === 'hat') g.add(this.w.builds.prop('hat'));
    else for (let i = 0; i < 3; i++) {
      const o = kind === 'wood' ? this.w.builds.stick(0.5, 0.014) : this.w.forest.sample(['flower_gazania', 'dandelion_01', 'celandine_01'][i]);
      if (kind === 'wood') {
        o.position.set((i - 1) * 0.028, i === 1 ? 0.03 : 0.012, -0.2);
        o.rotation.y = (i - 1) * 0.1;
      } else {
        o.scale.setScalar(0.95);
        o.rotation.set(0.1 * (i - 1), i, 0.18 * (i - 1));
      }
      g.add(o);
    }
    return g;
  }
  private give() {
    const e = this.errand, v = this.w.company.wanderer, me = this.me, w = this.w;
    if (!e || !v || !me) return;
    const thing = this.bunch(e.kind);
    this.face(v.x, v.z);
    me.busyWith('offer', thing);
    this.busy = 3;
    v.stay = 30;
    this.endErrand();
    this.later(1.7, () => {
      me.busyWith(null);
      this.busy = 0;
      if (e.kind === 'hat') void w.company.give(v.p, 'hat');
      else v.p.busyWith(e.kind === 'posy' ? 'smell' : 'offer', thing);
      v.p.smile = 1;
      this.say(v.p, ERRANDS[e.kind].thanks);
      w.home.lanterns = Math.min(30, w.home.lanterns + 1);
      w.audio.found();
      buzz('good');
      w.ev.toast('For your kindness: a sky lantern, to let go at night.');
      w.ev.deed('help');
      w.ev.change();
      w.store();
      this.later(9, () => v.p.busyWith(null));
    });
  }
  private endErrand() {
    for (const s of this.errand?.spots ?? []) this.group.remove(s.o, s.halo);
    if (this.errand && !this.w.seeking) this.w.ev.needle(null);
    this.errand = null;
  }

  // ----------------------------------------------------------------- plants
  private water() {
    const t = this.tree(), me = this.me, w = this.w;
    if (!t) return;
    t.drank = Date.now();
    this.face(t.x, t.z);
    w.aside(t);
    const g = new THREE.Group(), can = w.builds.prop('can');
    can.rotation.set(0.62, 0, 0);
    can.position.set(0, -0.12, 0.05);
    g.add(can);
    me?.busyWith('pour', g);
    this.busy = 4.4;
    this.pouring = 4;
    this.drops.visible = true;
    w.audio.pour();
    this.later(1.8, () => w.audio.pour());
    this.later(4, () => {
      t.growth = grow(t.growth, DRINK);
      w.refresh();
      w.ev.toast(t.growth >= 1 ? 'That was all it needed.' : pick(['It drinks, and stands a little taller.', 'The earth goes dark and sweet.', 'You can almost hear it.']));
      w.store();
    });
    w.ev.deed('tend');
  }
  private touch() {
    const t = this.tree(), w = this.w;
    if (!t) return;
    this.face(t.x, t.z);
    w.aside(t, 2.7, -0.04, 0.16);
    const y = heightAt(t.x, t.z) + 1.22, r = 0.05 + treeHeight(t) * 0.02, k = Math.atan2(w.pos.x - t.x, w.pos.z - t.z);
    this.hands = [null, new THREE.Vector3(t.x + Math.sin(k + 0.25) * r * 0.35, y, t.z + Math.cos(k + 0.25) * r * 0.35)];
    this.closer = [t.x + Math.sin(k) * (r + 0.31), t.z + Math.cos(k) * (r + 0.31)];
    this.gaze = new THREE.Vector3(t.x, y + 1.6, t.z);
    this.busy = 7;
    this.gust = 1;
    w.audio.rustle();
    const days = Math.floor((Date.now() - t.planted) / 86400000), mood = MOOD_BY_ID[t.mood].name.toLowerCase();
    w.ev.toast(`${days < 1 ? 'Planted today' : days === 1 ? 'Planted yesterday' : `Planted ${days} days ago`}, for ${mood}. ${pick(['The bark is warm.', 'Something hums, very low.', 'The leaves answer.'])}`);
    w.ev.deed('tend');
  }
  private smell() {
    const f = this.w.forest.flowerNear(this.w.save.trees, this.w.pos.x, this.w.pos.z, 1.9), w = this.w, me = this.me;
    if (!f || !me) return;
    this.face(f.x, f.z);
    w.aside(f, 2.2, -0.08, 0.05, -0.45);
    w.crouch = 1.4;
    this.busy = 7;
    this.later(1.4, () => {
      const g = new THREE.Group(), o = w.forest.sample(f.kind);
      o.scale.setScalar(0.95);
      o.position.y = -0.1;
      g.add(o);
      me.busyWith('smell', g);
      w.ev.toast(pick(['Honey, and a little pepper.', 'It smells the way June feels.', 'Green first, then sweet.', 'Faint. You have to be patient with it.']));
    });
    w.ev.deed('smell');
  }

  // ---------------------------------------------------------------- animals
  /** Whoever you are busy with, so the camera can keep you both in the picture. */
  get partner(): { x: number; z: number; long: number } | null {
    const a = this.apple?.a ?? this.stroking?.a;
    if (a) return { x: a.pos.x, z: a.pos.z, long: { deer: 0.7, stag: 0.95, fox: 0.45 }[a.kind] };
    const t = this.talk?.p.root.position;
    return t && !this.w.seat ? { x: t.x, z: t.z, long: 0.35 } : null;
  }
  /** A soft ring of light under the animal you mean. */
  private ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd58a, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  private mark(dt: number) {
    const a = this.apple?.a ?? this.w.meant, m = this.ring.material as THREE.MeshBasicMaterial, on = a && !a.gone && !this.w.photo ? 0.42 + 0.16 * Math.sin(U.uTime.value * 2.6) : 0;
    m.opacity += (on - m.opacity) * Math.min(1, dt * 5);
    this.ring.visible = m.opacity > 0.01;
    if (!a) return;
    const s = { deer: 0.8, stag: 1.1, fox: 0.55 }[a.kind];
    this.ring.scale.set(s, 1, s);
    this.ring.position.set(a.pos.x, a.pos.y + 0.05, a.pos.z);
    // Lie along the slope.
    const e = 0.5, nx = heightAt(a.pos.x - e, a.pos.z) - heightAt(a.pos.x + e, a.pos.z), nz = heightAt(a.pos.x, a.pos.z - e) - heightAt(a.pos.x, a.pos.z + e);
    this.ring.quaternion.setFromUnitVectors(UP, V.set(nx, 2 * e, nz).normalize());
  }
  /** Hold out an apple. One that knows you eats from your hand; a shy one gets it rolled over. */
  offer(a: Animal) {
    const w = this.w, me = this.me, trust = a.kin?.trust ?? 0, hand = !!me && trust >= 2;
    this.drop();
    this.face(a.pos.x, a.pos.z);
    const o = w.builds.prop('apple');
    o.scale.multiplyScalar(1.15);
    const wrap = new THREE.Group();
    o.position.y = -0.005;
    wrap.add(o);
    this.apple = { a, o: wrap, hand, t: 0 };
    a.onAte = () => {
      if (this.apple?.a === a) this.drop();
      const kin = a.kin;
      if (kin) {
        kin.fed = Date.now();
        kin.trust = Math.min(9, kin.trust + 1);
      }
      buzz('soft');
      w.audio.deliver(4);
      const who = kin?.name || { deer: 'The deer', stag: 'The stag', fox: 'The fox' }[a.kind];
      w.ev.toast(!kin ? `${who} enjoyed that.` : kin.trust === 2 && !kin.name ? `${who} knows you now. You could give it a name.` : kin.trust === 3 ? `${who} trusts you. It would let you stroke it.` : kin.trust === 4 ? `${who} is your friend. You can walk together now.` : hand ? `${who} ate from your hand.` : `${who} is a little less shy of you.`);
      w.ev.deed('feed');
      w.actionIn = 0;
      w.store();
    };
    if (me) me.busyWith('offer', wrap);
    if (hand) {
      if (a.kind === 'fox') w.crouch = 40;
      a.offer(this.muzzle(new THREE.Vector3()), true);
      w.ev.toast(`${a.kin?.name || { deer: 'The deer', stag: 'The stag', fox: 'The fox' }[a.kind]} has seen the apple. Hold still.`, true);
      return;
    }
    const d = Math.min(2.4, Math.hypot(a.pos.x - w.pos.x, a.pos.z - w.pos.z) * 0.6), k = Math.atan2(a.pos.x - w.pos.x, a.pos.z - w.pos.z), x = w.pos.x + Math.sin(k) * d, z = w.pos.z + Math.cos(k) * d, to = new THREE.Vector3(x, heightAt(x, z) + 0.02, z);
    a.wait = 3;
    this.later(1.3, () => {
      if (this.apple?.o !== wrap) return;
      const from = me ? me.itemAt(new THREE.Vector3()) : V.copy(w.pos).setY(w.pos.y + 1).clone();
      me?.busyWith(null);
      this.throw(wrap, from, to, 0.8, 0.35, () => a.offer(to));
      w.ev.toast('You roll it over. Stay still and let it come.', true);
    });
  }
  /** The spot on the ground under your open hand. */
  private muzzle(out: THREE.Vector3) {
    const h = this.me!.heading;
    return out.set(this.w.pos.x + Math.sin(h) * 0.62, this.w.pos.y, this.w.pos.z + Math.cos(h) * 0.62);
  }
  private drop() {
    if (!this.apple) return;
    this.group.remove(this.apple.o);
    if (this.me?.doing === 'offer') this.me.busyWith(null);
    if (this.apple.a.kind === 'fox') this.w.crouch = 0;
    this.apple = null;
  }

  // ------------------------------------------------------------------- time
  update(dt: number, moving: number) {
    const w = this.w, me = this.me;
    // Words last as long as they take to read, and only within earshot.
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i], q = l.p.root.position;
      if ((l.left -= dt) <= 0 || Math.hypot(q.x - this.w.pos.x, q.z - this.w.pos.z) > 13) this.lines.splice(i, 1);
    }
    for (const q of [...this.queue]) if ((q.left -= dt) <= 0 && this.queue.includes(q)) {
      this.queue.splice(this.queue.indexOf(q), 1);
      q.f();
    }
    for (const f of [...this.flying]) {
      f.t = Math.min(1, f.t + dt / f.dur);
      f.o.position.lerpVectors(f.from, f.to, f.t).y += Math.sin(f.t * Math.PI) * f.lift;
      f.o.rotation.x += dt * 5 * (1 - f.t);
      if (f.t >= 1) {
        this.flying.splice(this.flying.indexOf(f), 1);
        f.done();
      }
    }
    // Walking off puts things down.
    if (moving > 0.35 && !w.seat && (this.busy || this.stroking || this.apple?.hand || (this.talk && Math.hypot(this.talk.p.root.position.x - w.pos.x, this.talk.p.root.position.z - w.pos.z) > 4.5))) {
      if (this.apple?.hand) {
        this.apple.a.refuse();
        this.drop();
      }
      this.stop();
    }
    if (this.closer && this.busy) {
      w.pos.x += (this.closer[0] - w.pos.x) * Math.min(1, dt * 2.4);
      w.pos.z += (this.closer[1] - w.pos.z) * Math.min(1, dt * 2.4);
    } else this.closer = null;
    if (this.busy && (this.busy -= dt) <= 0) {
      this.busy = 0;
      me?.busyWith(null);
      this.hands = this.gaze = null;
    }
    if (this.toast) {
      const T = this.toast, k = (T.t += dt), c = T.bread.color;
      if (k < GOLDEN) c.setRGB(0.88, 0.7, 0.4).lerp(new THREE.Color(0.62, 0.3, 0.07), k / GOLDEN);
      else c.setRGB(0.62, 0.3, 0.07).lerp(new THREE.Color(0.018, 0.012, 0.01), Math.min(1, (k - GOLDEN) / (DARK - GOLDEN + 3)));
      const s = k > DARK ? 2 : k > GOLDEN ? 1 : 0;
      if (s > T.said) {
        T.said = s;
        w.ev.toast(s === 1 ? 'It has turned golden.' : 'It is catching. Quick.');
      }
    }
    if (this.pouring > 0) this.sprinkle(dt);
    else if (this.drops.visible) this.drops.visible = false;
    if (this.gust > 0) {
      this.gust = Math.max(0, this.gust - dt / 5);
      U.uWind.value += Math.sin(this.gust * Math.PI) * dt * 2.2;
    }
    this.mark(dt);
    const A = this.apple;
    if (A) {
      A.t += dt;
      if (A.hand) A.a.offer(this.muzzle(V), true, true);
      A.o.children[0].scale.setScalar(1.15 * (1 - 0.6 * Math.floor(A.a.bites * 3) / 3));
      if (A.a.gone || A.t > 45 || (A.t > 6 && !A.a.hungry)) this.drop();
    }
    const S = this.stroking;
    if (S && me) {
      S.t += dt;
      w.pos.x += (S.x - w.pos.x) * Math.min(1, dt * 2.2);
      w.pos.z += (S.z - w.pos.z) * Math.min(1, dt * 2.2);
      this.face(S.a.pos.x, S.a.pos.z);
      const y = S.a.pos.y + { deer: 0.92, stag: 1.35, fox: 0.42 }[S.a.kind], k = Math.sin(S.t * 1.7) * 0.13, f = S.a.facing;
      if (S.a.kind === 'fox') w.crouch = 1;
      this.hands = S.t > 0.9 ? [null, new THREE.Vector3(S.a.pos.x + Math.sin(f) * (0.1 + k), y, S.a.pos.z + Math.cos(f) * (0.1 + k))] : null;
      this.gaze = V.copy(S.a.pos).setY(y + 0.25).clone();
      if (S.t > 7.5) {
        this.stroking = null;
        this.hands = this.gaze = null;
        w.ev.toast(pick(['Its coat is warmer than you expected.', 'It leans into your hand.', 'You can feel it breathe.']));
      }
    }
    for (const s of this.errand?.spots ?? []) s.halo.material.opacity = 0.3 + 0.25 * Math.sin(U.uTime.value * 2 + s.x);
    if (this.errand && !w.company.wanderer) this.endErrand();
    // Talk across the fire, when nobody is talking to you.
    const by = w.company.seated();
    if (w.seat?.fire && by.length && !this.talk && (this.aside -= dt) < 0) {
      this.aside = 16 + Math.random() * 14;
      const [a, b] = by, m = Math.random();
      if (b && m < 0.6 && !this.lines.length) {
        const [p, q] = pick(MURMURS);
        this.say(a, p);
        this.later(secs(p), () => this.say(b, q));
      } else if (m < 0.8) {
        a.busyWith('warm');
        this.later(9, () => a.doing === 'warm' && a.busyWith(null));
      } else {
        a.busyWith('mug', this.mug());
        this.later(24, () => a.doing === 'mug' && a.busyWith(null));
      }
    }
    if (this.talk) this.gaze = this.talk.p.head.getWorldPosition(this.gaze ?? new THREE.Vector3());
    else if (this.apple) this.gaze = (this.gaze ?? new THREE.Vector3()).copy(this.apple.a.pos).add(V.set(0, { deer: 1, stag: 1.5, fox: 0.4 }[this.apple.a.kind], 0));
    else if (!this.busy && !this.stroking) this.gaze = null;
  }
  /** Water from the can, for as long as you keep pouring. */
  shower() {
    this.pouring = 0.85;
    this.drops.visible = true;
  }
  private sprinkle(dt: number) {
    this.pouring -= dt;
    const a = this.drops.geometry.attributes.position as THREE.BufferAttribute, me = this.me, h = me?.heading ?? 0;
    const from = me ? me.itemAt(V) : V.copy(this.w.pos);
    // Out of the rose at the end of the spout.
    const x = from.x + Math.sin(h) * 0.27, y = from.y - 0.13, z = from.z + Math.cos(h) * 0.27;
    for (let i = 0; i < a.count; i++) {
      if (a.getY(i) < this.w.pos.y + 0.02 && this.pouring > 0.7 && Math.random() < dt * 5) {
        a.setXYZ(i, x + (Math.random() - 0.5) * 0.07, y + Math.random() * 0.03, z + (Math.random() - 0.5) * 0.07);
        this.dropV.set([Math.sin(h) * 0.55 + (Math.random() - 0.5) * 0.25, 0.1, Math.cos(h) * 0.55 + (Math.random() - 0.5) * 0.25], i * 3);
      } else if (a.getY(i) > -50) {
        this.dropV[i * 3 + 1] -= dt * 7;
        a.setXYZ(i, a.getX(i) + this.dropV[i * 3] * dt, a.getY(i) + this.dropV[i * 3 + 1] * dt, a.getZ(i) + this.dropV[i * 3 + 2] * dt);
      }
    }
    a.needsUpdate = true;
  }
}
