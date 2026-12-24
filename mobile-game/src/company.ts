// Everyone on foot: you, friends who are visiting, and the two who wander in
// from the trees when a fire is lit after dark.

import * as THREE from 'three';
import type { Live } from './builds';
import type { Circle } from './circle';
import type { PersonId } from './cast';
import type { LifeId } from './lives';
import type { Friend } from './friends';
import { BARE, readWear, type Wear } from './wearing';
import type { Wardrobe } from './wear';
import { People, Person } from './people';
import { heightAt, shore } from './terrain';

/** How a friend sits or lies, as sent over the air. */
export const POSES = ['stand', 'sit', 'floor', 'sleep', 'sleep'] as const;
const pickOne = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export const LOGS = [0, 2.1, -2.1];
interface Around { floor: (x: number, z: number) => number; blocks: [number, number, number][]; me: THREE.Vector3; cam: THREE.Vector3; night: number }
interface Guest { p: Person; fire: Live; log: number; x: number; z: number; stage: 'come' | 'sit' | 'go'; away: number; stuck: number; y?: number; /** Stays whatever the hour. */ keep?: boolean }
interface Shown { who: PersonId; p: Person | null; x: number; z: number; v: number; wear: string }
/** Someone out for a walk in your forest by day. */
export interface Wanderer { p: Person; x: number; z: number; tx: number; tz: number; state: 'walk' | 'look' | 'go'; t: number; life: number; greeted: boolean; along: boolean; /** Seconds they will stand and give you their time. */ stay: number }
/** What each person likes to have on when they visit. */
const DRESS: Partial<Record<PersonId, Partial<Wear>>> = { elin: { neck: 'shawl', dye: 'oat' }, tobi: { head: 'phones' }, freya: { head: 'crown' }, arthur: { neck: 'scarf', dye: 'moss' }, luca: { neck: 'scarf', dye: 'rust' }, ren: { head: 'beanie', dye: 'dusk' }, amara: { face: 'glasses' }, lani: { neck: 'shawl', dye: 'dusk' }, ingrid: { neck: 'scarf', dye: 'dusk' }, walt: { head: 'hat' }, soraya: { neck: 'shawl', dye: 'rust' }, talia: { head: 'crown' }, idris: { head: 'beanie', dye: 'moss' }, maud: { neck: 'shawl', dye: 'oat' }, anton: { face: 'glasses' }, mei: { neck: 'scarf', dye: 'oat' } };

export class Company {
  readonly group = new THREE.Group();
  readonly people = new People();
  wardrobe!: Wardrobe;
  wanderer: Wanderer | null = null;
  private strollIn = 40;
  private calling = false;
  me: Person | null = null;
  /** Hands someone something to play. */
  instrument: () => THREE.Object3D = () => new THREE.Group();
  onArrive: (names: string[]) => void = () => {};
  readonly friends = new Map<string, Shown>();
  private guests: Guest[] = [];
  private coming = false;
  private wait = 7;
  private asked = 0;

  async become(id: PersonId, wear: Wear): Promise<void> {
    const ask = ++this.asked, p = await this.people.make(id);
    await this.wardrobe.dress(p, wear);
    if (ask !== this.asked) return; // someone else was picked meanwhile
    const was = this.me;
    if (was) {
      this.group.remove(was.root);
      p.heading = was.heading;
      p.root.position.copy(was.root.position);
      p.onStep = was.onStep;
    }
    this.me = p;
    this.group.add(p.root);
  }
  /** Someone who visits, in what they like to wear. */
  async call(id: PersonId) {
    const p = await this.people.make(id);
    await this.wardrobe.dress(p, { ...BARE, ...DRESS[id] });
    return p;
  }
  give(p: Person, head: Wear['head']) {
    return this.wardrobe.dress(p, { ...BARE, ...DRESS[p.def.id], head });
  }
  /** Everyone sitting at the fire with you. */
  seated(): Person[] {
    return [...this.guests.filter((g) => g.stage === 'sit').map((g) => g.p), ...this.extra()];
  }
  /** People who live out beyond: at the fire you sit by, the logs they have, and who has something to tell. */
  extra: () => Person[] = () => [];
  held: (fire: Live) => number[] = () => [];
  /** Whoever has the next part of their story to tell. */
  wants: (id: LifeId) => boolean = () => false;
  /** Out walking here, or sitting at a fire. */
  about(id: PersonId) {
    return this.wanderer?.p.def.id === id || this.guests.some((g) => g.p.def.id === id);
  }
  /** One of them does as you do. */
  copy(task: 'warm') {
    const p = this.seated().find((q) => !q.doing && !q.playing);
    if (p) window.setTimeout(() => !p.doing && p.busyWith(task), 1400), window.setTimeout(() => p.doing === task && p.busyWith(null), 13000);
  }
  /** Now and then, by day, somebody strolls through. */
  stroll(dt: number, a: Around, welcome: boolean) {
    const w = this.wanderer;
    if (!w) {
      if (!welcome || a.night > 0.45 || this.calling || this.guests.length || (this.strollIn -= dt) > 0) return;
      this.calling = true;
      const day: LifeId[] = this.wants('elin') && Math.random() < 0.5 ? ['elin'] : ['noor', 'arthur'], due = day.filter((q) => this.wants(q));
      this.call(pickOne(due.length ? due : day)).then((p) => {
        const base = Math.atan2(a.cam.x - a.me.x, a.cam.z - a.me.z);
        for (let i = 0; i < 16; i++) {
          const k = base + (i % 2 ? 1 : -1) * i * 0.2, x = a.me.x + Math.sin(k) * 19, z = a.me.z + Math.cos(k) * 19;
          if (shore(x, z) < 1.5 || Math.hypot(x, z) > 78 || a.blocks.some(([bx, bz, r]) => Math.hypot(bx - x, bz - z) < r + 0.7)) continue;
          this.wanderer = { p, x, z, tx: a.me.x + Math.sin(k + 1) * 5, tz: a.me.z + Math.cos(k + 1) * 5, state: 'walk', t: 40, life: 260, greeted: false, along: false, stay: 0 };
          p.heading = k + Math.PI;
          p.root.position.set(x, a.floor(x, z), z);
          this.group.add(p.root);
          break;
        }
        if (!this.wanderer) this.strollIn = 10;
      }).catch(() => (this.strollIn = 90)).finally(() => (this.calling = false));
      return;
    }
    const d = Math.hypot(a.me.x - w.x, a.me.z - w.z), close = d < 3.6;
    w.life -= dt;
    w.t -= dt;
    w.stay -= dt;
    if (w.state !== 'go' && w.stay <= 0 && !w.along && (w.life < 0 || a.night > 0.7 || !welcome)) {
      w.state = 'go';
      const k = Math.atan2(w.x - a.me.x, w.z - a.me.z);
      w.tx = w.x + Math.sin(k) * 40;
      w.tz = w.z + Math.cos(k) * 40;
    }
    if (w.along) {
      // Beside you, half a step behind.
      const h = this.me?.heading ?? 0;
      w.tx = a.me.x + Math.cos(h) * 1.05 - Math.sin(h) * 0.35;
      w.tz = a.me.z - Math.sin(h) * 1.05 - Math.cos(h) * 0.35;
    } else if (w.state === 'walk' && (w.t < 0 || Math.hypot(w.tx - w.x, w.tz - w.z) < 0.6)) {
      w.state = 'look';
      w.t = 6 + Math.random() * 9;
      if (Math.random() < 0.6) w.p.act('look');
    } else if (w.state === 'look' && w.t < 0 && w.stay <= 0) {
      for (let i = 0; i < 12; i++) {
        const k = Math.random() * 6.28, r = 4 + Math.random() * 10;
        w.tx = a.me.x + Math.sin(k) * r;
        w.tz = a.me.z + Math.cos(k) * r;
        if (shore(w.tx, w.tz) > 1.4 && !a.blocks.some(([bx, bz, q]) => Math.hypot(bx - w.tx, bz - w.tz) < q + 0.8)) break;
      }
      w.state = 'walk';
      w.t = 40;
    }
    const left = Math.hypot(w.tx - w.x, w.tz - w.z), stand = w.along ? left < 0.35 : w.stay > 0 || w.state === 'look' || (close && w.state !== 'go');
    let speed = 0;
    if (!stand) {
      const [vx, vz] = this.steer(w.x, w.z, w.tx, w.tz, a.blocks);
      speed = w.along ? Math.min(1.5, 0.35 + left * 1.2) : 0.78;
      w.x += vx * speed * dt;
      w.z += vz * speed * dt;
      const want = Math.atan2(vx, vz);
      w.p.heading += Math.atan2(Math.sin(want - w.p.heading), Math.cos(want - w.p.heading)) * Math.min(1, dt * 3.5);
    } else if (close && !w.along) {
      const want = Math.atan2(a.me.x - w.x, a.me.z - w.z);
      w.p.heading += Math.atan2(Math.sin(want - w.p.heading), Math.cos(want - w.p.heading)) * Math.min(1, dt * 2.6);
    }
    w.p.gaze = d < 6 ? this.meHead(a) : null;
    w.p.smile = d < 4 ? 0.7 : 0.25;
    w.p.root.position.set(w.x, a.floor(w.x, w.z), w.z);
    w.p.update(dt, speed);
    if ((w.state === 'go' && d > 27) || d > 60) this.sendOff();
  }
  private sendOff() {
    if (this.wanderer) this.group.remove(this.wanderer.p.root);
    this.wanderer = null;
    this.strollIn = 100 + Math.random() * 80;
  }
  /** Logs round this fire that are taken. */
  taken(fire: Live): number[] {
    return [...this.guests.filter((g) => g.fire.save === fire.save).map((g) => g.log), ...this.held(fire)];
  }
  get guestNames() {
    return this.guests.filter((g) => g.stage === 'sit').map((g) => g.p.def.name);
  }
  private steer(x: number, z: number, tx: number, tz: number, blocks: Around['blocks'], skip = 0): [number, number] {
    let vx = tx - x, vz = tz - z;
    const d = Math.hypot(vx, vz) || 1;
    vx /= d;
    vz /= d;
    for (const [bx, bz, r] of blocks) {
      const ex = x - bx, ez = z - bz, q = Math.hypot(ex, ez), m = r + 1.3;
      if (q < m && q > 0.01 && Math.hypot(tx - bx, tz - bz) > skip) {
        const k = 1 - q / m;
        vx += (ex / q) * k * 2.4 + (ez / q) * k * 0.9;
        vz += (ez / q) * k * 2.4 - (ex / q) * k * 0.9;
      }
    }
    const l = Math.hypot(vx, vz) || 1;
    return [vx / l, vz / l];
  }
  private async invite(fire: Live, a: Around, mine: number | null) {
    this.coming = true;
    // Elin keeps the fire. The other one is whoever has something to tell, or whoever is passing.
    const rest: LifeId[] = ['arthur', 'noor'], due = rest.filter((q) => this.wants(q)), others: LifeId[] = ['elin', pickOne(due.length ? due : rest)];
    const logs = LOGS.map((_, i) => i).filter((i) => i !== mine).slice(0, 2);
    try {
      const pair = await Promise.all(others.map((o) => this.call(o)));
      // They come out of the trees on the side you are not looking at.
      const base = Math.atan2(a.me.x - a.cam.x, a.me.z - a.cam.z) + Math.PI;
      let spot: [number, number] | null = null;
      for (let i = 0; i < 14 && !spot; i++) {
        const k = base + (i % 2 ? 1 : -1) * i * 0.22, x = fire.save.x + Math.sin(k) * 17, z = fire.save.z + Math.cos(k) * 17;
        if (shore(x, z) > 1.5 && Math.hypot(x, z) < 82 && !a.blocks.some(([bx, bz, r]) => Math.hypot(bx - x, bz - z) < r + 0.8)) spot = [x, z];
      }
      if (!spot) return;
      pair.forEach((p, i) => {
        const g: Guest = { p, fire, log: logs[i], x: spot![0] + i * 0.9, z: spot![1] + i * 0.5, stage: 'come', away: i * 0.8, stuck: 0 };
        p.smile = 0.35;
        p.root.position.set(g.x, a.floor(g.x, g.z), g.z);
        this.group.add(p.root);
        this.guests.push(g);
      });
    } catch {
      this.wait = 60; // no connection; the fire is still good
    } finally {
      this.coming = false;
    }
  }
  /** Someone who is already there, on their log, and stays until you let them go. */
  async host(id: PersonId, fire: Live, log: number): Promise<Person> {
    this.coming = true;
    try {
      const p = await this.call(id), k = LOGS[log] + fire.save.rot, x = fire.save.x + Math.sin(k) * 2.2, z = fire.save.z + Math.cos(k) * 2.2;
      this.part();
      p.pose = 'sit';
      p.top = 0.41;
      p.heading = k + Math.PI;
      p.root.position.set(x, heightAt(x, z), z);
      this.group.add(p.root);
      this.guests.push({ p, fire, log, x, z, stage: 'sit', away: 0, stuck: 0, keep: true });
      return p;
    } finally {
      this.coming = false;
    }
  }
  release() {
    for (const g of this.guests) g.keep = false;
  }
  /** Everyone goes home at once (another forest, or a new day). */
  part() {
    for (const g of this.guests.splice(0)) this.group.remove(g.p.root);
    this.wait = 7;
    if (this.wanderer) this.sendOff();
  }
  fireside(dt: number, a: Around, fire: Live | null, mine: number | null, strings: boolean) {
    const near = fire && Math.hypot(fire.save.x - a.me.x, fire.save.z - a.me.z) < 10;
    if (near && fire.save.id > 0 && a.night > 0.6 && !this.guests.length && !this.coming && (this.wait -= dt) < 0) void this.invite(fire, a, mine);
    for (const g of [...this.guests]) {
      const f = g.fire.save, k = LOGS[g.log] + f.rot, sx = f.x + Math.sin(k) * 2.2, sz = f.z + Math.cos(k) * 2.2, p = g.p;
      const far = Math.hypot(f.x - a.me.x, f.z - a.me.z) > 34, day = a.night < 0.25, gone = !fire || !g.fire.root.parent;
      if (g.stage !== 'go' && (gone || (!g.keep && (far || day)))) {
        g.stage = 'go';
        g.away = 0.6 + Math.random();
        p.pose = 'stand';
        p.hold('uke', null);
        p.busyWith(null);
      }
      let speed = 0;
      if ((g.away -= dt) <= 0 && g.stage !== 'sit') {
        const out = 4 + g.log, tx = g.stage === 'come' ? sx + Math.sin(k) * 0.5 : f.x + Math.sin(out) * 40, tz = g.stage === 'come' ? sz + Math.cos(k) * 0.5 : f.z + Math.cos(out) * 40;
        const d = Math.hypot(tx - g.x, tz - g.z), [vx, vz] = this.steer(g.x, g.z, tx, tz, a.blocks, 3.2);
        if (g.stage === 'come' && (d < 0.35 || (g.stuck += dt) > 45)) {
          g.stage = 'sit';
          p.pose = Math.random() < 0.5 ? 'sit' : 'sway';
          p.top = 0.41;
          if (this.guests.every((q) => q.stage === 'sit')) this.onArrive(this.guests.map((q) => q.p.def.name));
        } else {
          speed = 0.95;
          g.x += vx * speed * dt;
          g.z += vz * speed * dt;
          const want = Math.atan2(vx, vz);
          p.heading += Math.atan2(Math.sin(want - p.heading), Math.cos(want - p.heading)) * Math.min(1, dt * 4);
        }
        const m = Math.hypot(g.x - a.me.x, g.z - a.me.z);
        if (g.stage === 'go' && (m > 26 || shore(g.x, g.z) < 0.4)) {
          this.group.remove(p.root);
          this.guests.splice(this.guests.indexOf(g), 1);
          this.wait = 90;
          continue;
        }
      }
      if (g.stage === 'sit') {
        g.x += (sx - g.x) * Math.min(1, dt * 2.5);
        g.z += (sz - g.z) * Math.min(1, dt * 2.5);
        const want = k + Math.PI;
        p.heading += Math.atan2(Math.sin(want - p.heading), Math.cos(want - p.heading)) * Math.min(1, dt * 3.5);
        const plays = strings && g === this.guests[0] && (p.playing || (!p.doing && !p.speaking));
        if (plays !== p.playing) p.hold('uke', plays ? this.instrument() : null);
        const me = Math.hypot(a.me.x - g.x, a.me.z - g.z) < 5 && (p.speaking || Math.sin(p.root.id * 3 + performance.now() / 5200) > 0.35);
        p.gaze = me ? this.meHead(a) : this.v.set(f.x, a.floor(f.x, f.z) + 0.6, f.z);
        p.smile = me ? 0.6 : 0.3;
      } else p.gaze = null;
      // The logs lie level with the fire, whatever the ground does beyond them.
      p.sole = g.stage === 'sit' ? a.floor : null;
      const y = a.floor(g.x, g.z), log = g.stage === 'sit' ? a.floor(f.x, f.z) : y;
      g.y = g.y === undefined ? y : g.y + (log - g.y) * Math.min(1, dt * (g.stage === 'sit' ? 3 : 12));
      p.root.position.set(g.x, g.y, g.z);
      p.update(dt, speed);
    }
  }
  /** Where to look to meet your eye. */
  myHead(me: THREE.Vector3) {
    return this.me ? this.me.head.getWorldPosition(this.h) : this.h.copy(me).setY(me.y + 1.5);
  }
  private v = new THREE.Vector3();
  private h = new THREE.Vector3();
  private meHead(a: Around) {
    return this.me ? this.me.head.getWorldPosition(this.h) : this.h.copy(a.me).setY(a.me.y + 1.5);
  }

  /** Friends walk about as the person they chose; the nearest six are drawn in full. */
  visitors(dt: number, list: Friend[], a: Around, circle: Circle | null = null): Set<string> {
    const near = list.filter((f) => f.who).sort((p, q) => Math.hypot(p.x - a.me.x, p.z - a.me.z) - Math.hypot(q.x - a.me.x, q.z - a.me.z)).slice(0, circle?.on ? 7 : 6), shown = new Set<string>();
    for (const f of near) {
      let s = this.friends.get(f.peer);
      if (!s || s.who !== f.who || s.wear !== f.wear) {
        if (s?.p) this.group.remove(s.p.root);
        const n: Shown = (s = { who: f.who as PersonId, p: null, x: f.x, z: f.z, v: 0, wear: f.wear });
        this.friends.set(f.peer, n);
        void this.people.make(n.who).then(async (p) => {
          await this.wardrobe.dress(p, readWear(f.wear));
          if (this.friends.get(f.peer) !== n) return;
          n.p = p;
          this.group.add(p.root);
        }).catch(() => {});
      }
      const k = 1 - Math.exp(-dt * 5), dx = (f.x - s.x) * k, dz = (f.z - s.z) * k, v = dt ? Math.hypot(dx, dz) / dt : 0;
      s.x += dx;
      s.z += dz;
      s.v += (v - s.v) * Math.min(1, dt * 6);
      if (!s.p) continue;
      shown.add(f.peer);
      if (circle?.on && f.ring) {
        const [x, z, face] = circle.seatOf(f);
        s.x += (x - s.x) * Math.min(1, dt * 3);
        s.z += (z - s.z) * Math.min(1, dt * 3);
        circle.hold(s.p, circle.t, (f.peer.charCodeAt(0) % 7) * 0.05);
        s.p.heading = face;
        s.p.gaze = null;
        s.p.root.position.set(s.x, a.floor(s.x, s.z), s.z);
        s.p.update(dt, 0);
        continue;
      }
      s.p.flow = null;
      s.p.pose = POSES[f.pose[0]] ?? 'stand';
      s.p.dozing = f.pose[0] === 4;
      s.p.top = f.pose[1];
      if (f.pose[0]) s.p.heading += Math.atan2(Math.sin(f.pose[2] - s.p.heading), Math.cos(f.pose[2] - s.p.heading)) * Math.min(1, dt * 4);
      if (s.v > 0.3 && !f.pose[0]) {
        const want = Math.atan2(dx, dz);
        s.p.heading += Math.atan2(Math.sin(want - s.p.heading), Math.cos(want - s.p.heading)) * Math.min(1, dt * 7);
      }
      s.p.gaze = s.v < 0.3 && Math.hypot(s.x - a.me.x, s.z - a.me.z) < 6 ? this.meHead(a) : null;
      s.p.root.position.set(s.x, a.floor(s.x, s.z), s.z);
      s.p.update(dt, f.pose[0] ? 0 : Math.min(4, s.v));
    }
    for (const [id, s] of this.friends) if (!near.some((f) => f.peer === id)) {
      if (s.p) this.group.remove(s.p.root);
      this.friends.delete(id);
    }
    return shown;
  }
}
