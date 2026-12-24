// Breathing together. People sit down round a fire in the open, move slowly in
// time with one another, and the forest breathes with them.

import * as THREE from 'three';
import { LAKESIDE_FIRE } from './beyond';
import { U } from './env';
import type { Friend } from './friends';
import { MOODS, type MoodId } from './moods';
import type { Person } from './people';
import { ahead, bodyAt, giver, IN, isDawn, LENGTH, momentAt, nextStart, PLAN, seatAt, SEATS, type Moment } from './session';
import { heightAt, LAKE } from './terrain';
import { glowTexture, type World } from './world';

/** The clearing by Long Lake where circles meet. */
export const LAKESIDE = LAKESIDE_FIRE;
/** The way from there to the middle of the water, as the sun counts it. */
const OVER_WATER = Math.atan2(LAKE.z - LAKESIDE.z, LAKE.x - LAKESIDE.x);
/** Where people in the shared circle say they are. */
export const TOGETHER = '~lake';
export interface CircleEnd { dawn: boolean; with: number; leader: string; got: MoodId | null; from: 'someone' | 'leader' | null; picture: Blob | null }
interface Place { x: number; z: number; start: number; dawn: boolean; kind: 'lake' | 'alone' | 'home'; }

export class Circle {
  readonly group = new THREE.Group();
  at: Place | null = null;
  seat = 1;
  /** Your finger is down: you are breathing in. */
  held = false;
  /** What you are giving, as a number of a feeling. */
  gift = -1;
  m: Moment = momentAt(-1);
  /** How closely everyone here is breathing as one, and what that has built up to. */
  close = 0;
  energy = 0;
  /** You took part with your own breath, not only by watching. */
  took = 0;
  /** Everyone you have shared this circle with. */
  readonly met = new Set<string>();
  onMoment: (m: Moment, was: Moment | null) => void = () => {};
  onEnd: (e: CircleEnd) => void = () => {};
  private leader: Person | null = null;
  private w: World;
  private from: [number, number, number] | null = null;
  private restore: (() => void) | null = null;
  private lights: THREE.Sprite[] = [];
  private wave = 9;
  private power = 0;
  private picture: Blob | null = null;
  private shot = false;
  private answered = false;
  private ended = false;
  private stag = false;
  private ask = 0;

  constructor(w: World) {
    this.w = w;
    for (let i = 0; i < 24; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffc27a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0 }));
      s.layers.set(1);
      s.visible = false;
      this.lights.push(s);
      this.group.add(s);
    }
  }
  get on() {
    return !!this.at;
  }
  private get lakeside() {
    return this.at?.kind !== 'home';
  }
  /** Whoever leads sits with their back to the lake, so that you look out over it. */
  private place(i: number) {
    return seatAt(i, this.at!.x, this.at!.z, this.lakeside ? Math.PI / 2 - OVER_WATER : 0);
  }
  get shared() {
    return this.at?.kind === 'lake';
  }
  /** Where to be saved as standing, if the game closes meanwhile. */
  get home() {
    return this.from;
  }
  get dawn() {
    return !!this.at?.dawn;
  }
  get leaderId() {
    return this.at?.dawn ? ('noor' as const) : ('elin' as const);
  }
  get leaderName() {
    return this.at?.dawn ? 'Noor' : 'Elin';
  }
  /** The other real people sitting here. */
  get company(): Friend[] {
    const a = this.at;
    return a && a.kind !== 'alone' ? this.w.friends.filter((f) => f.ring && Math.abs(f.ring.start - a.start) < 1500) : [];
  }
  /** What to tell the others. */
  get told(): [number, number, number, number] | null {
    return this.at && this.at.kind !== 'alone' ? [this.at.start, this.held ? 1 : 0, this.gift, this.seat] : null;
  }
  private get now() {
    return Date.now() + ahead(this.company.map((f) => f.ring!.skew));
  }
  /** Seconds since it began; below zero while waiting. */
  get t() {
    return this.at ? (this.now - this.at.start) / 1000 : 0;
  }
  seatOf(f: Friend) {
    return this.place(Math.max(1, Math.min(21, f.ring?.seat ?? 1)));
  }

  async join(kind: Place['kind'], spot: { x: number; z: number } = LAKESIDE, start = 0, dawn?: boolean) {
    const w = this.w, ask = ++this.ask;
    if (this.at) return;
    const begin = start || (kind === 'lake' ? nextStart(Date.now()) : Date.now() + 5000);
    this.restore = w.env.mark();
    const from: [number, number, number] | null = kind === 'home' ? null : [w.pos.x, w.pos.z, w.yaw];
    this.at = { x: spot.x, z: spot.z, start: begin, kind, dawn: dawn ?? (kind === 'lake' ? isDawn(begin) : new Date().getHours() < 14) };
    this.from = from;
    this.gift = -1;
    this.energy = this.close = this.took = this.power = 0;
    this.wave = 9;
    this.picture = null;
    this.shot = this.answered = this.ended = this.stag = this.held = false;
    this.met.clear();
    this.m = momentAt(-1);
    this.light();
    w.env.fair();
    if (from) await w.goTo(spot.x, spot.z + 4, 0);
    if (ask !== this.ask) return;
    this.seat = 0;
    this.choose();
    const sun = U.uSunDir.value;
    w.gather({ x: spot.x, z: spot.z }, this.lakeside ? -OVER_WATER - Math.PI / 2 + 0.42 : Math.atan2(-sun.x, -sun.z));
    this.sit();
    const p = await w.company.call(this.leaderId);
    if (ask !== this.ask || !this.at) return;
    this.leader = p;
    const [x, z, face] = this.place(0);
    p.root.position.set(x, w.around().floor(x, z), z);
    p.heading = face;
    this.group.add(p.root);
    this.onMoment(this.m, null);
  }
  /** An empty place, and if two people pick the same one, one of them moves up. */
  private choose() {
    const w = this.w, others = this.company, taken = new Set(others.map((f) => f.ring!.seat));
    if (this.seat && !others.some((f) => f.ring!.seat === this.seat && f.peer < w.myPeer)) return;
    // Sit opposite whoever leads if you can, so that you see them.
    for (const i of [4, 3, 5, 2, 6, 1, 7, ...Array.from({ length: 14 }, (_, k) => SEATS + k)]) {
      const [x, z] = this.place(i);
      if (taken.has(i) || !w.open(x, z, 0.35)) continue;
      this.seat = i;
      return;
    }
    this.seat ||= 4;
  }
  private sit() {
    const [x, z, face] = this.place(this.seat), s = this.w.seat;
    if (s && Math.hypot(s.x - x, s.z - z) < 0.01) return;
    this.w.seat = { kind: 'ground', x, z, face, top: 0 };
  }
  /** Sunrise is the evening told backwards: out of the stars, into gold. */
  private light() {
    const p = this.m.p, dawn = this.at!.dawn;
    this.w.env.hold = dawn ? 20.25 - p * 2.45 : 17.75 + p * 2.4;
    this.w.env.aim = this.lakeside ? OVER_WATER : null;
  }
  /** Get up and go back to where you were. */
  leave() {
    if (!this.at) return;
    this.ask++;
    const back = this.from;
    if (this.leader) this.group.remove(this.leader.root);
    this.leader = null;
    this.at = this.from = null;
    this.held = false;
    this.w.env.hold = this.w.env.aim = null;
    this.restore?.();
    U.uPulse.value.set(0, 0, 0, 0);
    this.w.builds.breath = 1;
    for (const s of this.lights) s.visible = false;
    if (this.w.company.me) this.w.company.me.flow = null;
    this.w.stand();
    this.w.disperse();
    if (back) void this.w.goTo(...back);
  }

  update(dt: number) {
    const a = this.at, w = this.w;
    if (!a) return;
    const t = this.t, was = this.m, m = (this.m = momentAt(t)), folk = this.company;
    for (const f of folk) this.met.add(f.peer);
    if (dt) {
      this.choose();
      this.sit();
    }
    this.light();
    // ---- breathing as one
    const live = m.phase === 'breathe', want = m.rising;
    if (live) {
      const mine = this.held === want ? 1 : 0, all = [mine, ...folk.map((f) => (f.ring!.held === want ? 1 : 0))], k = all.reduce((x, y) => x + y, 0) / all.length;
      if (this.held && want) this.took += dt;
      // Watching is welcome too: the leader's breath alone keeps the forest awake.
      this.close += ((this.took > 1 || folk.some((f) => f.ring!.held) ? 0.25 + 0.75 * k : 0.35) - this.close) * Math.min(1, dt * 1.2);
      this.energy = Math.min(1, this.energy + (dt / LENGTH) * (0.35 + this.close * 1.05));
    }
    // ---- a wave of light goes out through the trees with every breath out
    if (live && was.phase === 'breathe' && was.rising && !m.rising) {
      this.wave = 0;
      this.power = (0.7 + 1.1 * this.close) * (0.5 + 0.5 * this.energy) * Math.min(1.5, 1 + folk.length * 0.08);
    }
    if (m.phase === 'answer' && !this.answered) {
      this.answered = true;
      this.wave = 0;
      this.power = 1.8;
      w.audio.answer(folk.length + 2);
      if (!a.dawn) w.wonders.release(a.x, a.z, w.yaw, 8 + (folk.length + 1) * 4 + Math.round(this.energy * 8));
    }
    if (m.phase === 'answer' && this.wave > 0.8) this.wave = 0;
    this.wave += dt / 8.5;
    const reach = 14 + 60 * this.energy;
    U.uPulse.value.set(a.x, a.z, this.wave ** 1.5 * reach, this.wave < 1 ? this.power * Math.sin(Math.min(1, this.wave * 5) * Math.PI * 0.5) * (1 - this.wave) ** 0.8 : 0);
    w.builds.breath = live ? 0.6 + m.v * (0.5 + 0.5 * this.close) : m.phase === 'answer' ? 1.35 : 1;
    // Something comes to see, once it is quiet enough.
    if (live && !this.stag && this.energy > 0.45) {
      this.stag = true;
      const h = w.yaw + 0.5;
      for (const r of [15, 12]) {
        const x = a.x - Math.sin(h) * r, z = a.z - Math.cos(h) * r;
        if (!w.open(x, z, 1)) continue;
        void w.life.animals.summon('deer', x, z);
        break;
      }
    }
    // The one to keep: everybody a tree, arms up. Come too late for that, and it is the lights instead.
    const trees = live && PLAN[m.step].pose === 'tree' && !PLAN[m.step].left && m.into > IN - 0.3 && m.into < IN + 2;
    if (!this.shot && (trees || (m.phase === 'answer' && t > LENGTH + 7))) {
      this.shot = true;
      void w.capture().then((b) => (this.picture = b));
    }
    // ---- bodies
    if (this.leader) {
      const [x, z, face] = this.place(0), p = this.leader;
      this.hold(p, t, 0);
      p.heading = face;
      p.root.position.set(x, w.around().floor(x, z), z);
      p.gaze = null;
      p.smile = 0.5;
      p.update(dt, 0);
    }
    this.glow(dt, folk);
    if (m.phase !== was.phase || m.step !== was.step || m.rising !== was.rising) this.onMoment(m, was);
    if (m.phase === 'over' && !this.ended) {
      this.ended = true;
      const theirs = giver(this.seat, folk.map((f) => ({ seat: f.ring!.seat, gift: f.ring!.gift }))), lead = Math.floor(a.start / 1000 / 7) % MOODS.length;
      this.onEnd({ dawn: a.dawn, with: this.met.size, leader: this.leaderName, got: this.gift < 0 ? null : MOODS[theirs >= 0 ? theirs : lead].id, from: this.gift < 0 ? null : theirs >= 0 ? 'someone' : 'leader', picture: this.picture });
    }
  }
  /** Hold a body in the pose of the moment, each a touch behind or ahead of the rest. */
  hold(p: Person, t: number, lag: number) {
    const f = bodyAt(t - lag);
    p.flow = f;
    p.pose = f.sit > 0.5 ? 'floor' : 'stand';
    p.top = 0;
    p.dozing = this.m.phase === 'breathe' && f.sit > 0.9 && this.m.step !== 5;
    p.sole = null;
  }
  /** A small warmth at the heart of everyone who is breathing in. */
  private glow(dt: number, folk: Friend[]) {
    const live = this.m.phase === 'breathe', y = bodyAt(this.t).sit > 0.5 ? 0.55 : 1.2;
    const all: [number, number, number][] = [[...this.place(this.seat).slice(0, 2), this.held ? 1 : 0] as [number, number, number], [...this.place(0).slice(0, 2), this.m.rising ? 1 : 0] as [number, number, number], ...folk.map((f) => [...this.seatOf(f).slice(0, 2), f.ring!.held ? 1 : 0] as [number, number, number])];
    this.lights.forEach((s, i) => {
      const q = all[i];
      s.visible = !!q && this.w.dist > 0.8;
      if (!q) return;
      const to = live ? q[2] * 0.42 + 0.03 : 0;
      s.material.opacity += (to - s.material.opacity) * Math.min(1, dt * 1.4);
      s.scale.setScalar(0.7 + s.material.opacity * 1.9);
      const yy = heightAt(q[0], q[1]) + y;
      s.position.set(q[0], s.position.y ? s.position.y + (yy - s.position.y) * Math.min(1, dt * 1.6) : yy, q[1]);
    });
  }
  get step() {
    return PLAN[this.m.step];
  }
}
