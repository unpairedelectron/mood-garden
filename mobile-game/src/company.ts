// Everyone on foot: you, friends who are visiting, and the two who wander in
// from the trees when a fire is lit after dark.

import * as THREE from 'three';
import type { Live } from './builds';
import { PEOPLE, type PersonId } from './cast';
import type { Friend } from './friends';
import { People, Person } from './people';
import { shore } from './terrain';

export const LOGS = [0, 2.1, -2.1];
interface Around { floor: (x: number, z: number) => number; blocks: [number, number, number][]; me: THREE.Vector3; cam: THREE.Vector3; night: number }
interface Guest { p: Person; fire: Live; log: number; x: number; z: number; stage: 'come' | 'sit' | 'go'; away: number; stuck: number }
interface Shown { who: PersonId; p: Person | null; x: number; z: number; v: number }

export class Company {
  readonly group = new THREE.Group();
  readonly people = new People();
  me: Person | null = null;
  /** Hands someone something to play. */
  instrument: () => THREE.Object3D = () => new THREE.Group();
  onArrive: (names: string[]) => void = () => {};
  readonly friends = new Map<string, Shown>();
  private guests: Guest[] = [];
  private coming = false;
  private wait = 7;
  private asked = 0;
  private me_: PersonId | '' = '';

  async become(id: PersonId): Promise<void> {
    const ask = ++this.asked, p = await this.people.make(id);
    if (ask !== this.asked) return; // someone else was picked meanwhile
    const was = this.me;
    if (was) {
      this.group.remove(was.root);
      p.heading = was.heading;
      p.root.position.copy(was.root.position);
      p.onStep = was.onStep;
    }
    this.me = p;
    this.me_ = id;
    this.group.add(p.root);
  }
  /** Logs round this fire that are taken. */
  taken(fire: Live): number[] {
    return this.guests.filter((g) => g.fire.save === fire.save).map((g) => g.log);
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
    const others = PEOPLE.filter((p) => p.id !== this.me_).sort(() => Math.random() - 0.5).slice(0, 2);
    const logs = LOGS.map((_, i) => i).filter((i) => i !== mine).slice(0, 2);
    try {
      const pair = await Promise.all(others.map((o) => this.people.make(o.id)));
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
  /** Everyone goes home at once (another forest, or a new day). */
  part() {
    for (const g of this.guests.splice(0)) this.group.remove(g.p.root);
    this.wait = 7;
  }
  fireside(dt: number, a: Around, fire: Live | null, mine: number | null, strings: boolean) {
    const near = fire && Math.hypot(fire.save.x - a.me.x, fire.save.z - a.me.z) < 10;
    if (near && a.night > 0.6 && !this.guests.length && !this.coming && (this.wait -= dt) < 0) void this.invite(fire, a, mine);
    for (const g of [...this.guests]) {
      const f = g.fire.save, k = LOGS[g.log] + f.rot, sx = f.x + Math.sin(k) * 2.2, sz = f.z + Math.cos(k) * 2.2, p = g.p;
      const far = Math.hypot(f.x - a.me.x, f.z - a.me.z) > 34, day = a.night < 0.25, gone = !fire || !g.fire.root.parent;
      if (g.stage !== 'go' && (far || day || gone)) {
        g.stage = 'go';
        g.away = 0.6 + Math.random();
        p.pose = 'stand';
        p.hold('uke', null);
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
          speed = 1.25;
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
        const plays = strings && g === this.guests[0];
        if (plays !== p.playing) p.hold('uke', plays ? this.instrument() : null);
        const me = Math.hypot(a.me.x - g.x, a.me.z - g.z) < 5 && Math.sin(p.root.id * 3 + performance.now() / 5200) > 0.35;
        p.gaze = me ? this.meHead(a) : this.v.set(f.x, a.floor(f.x, f.z) + 0.6, f.z);
        p.smile = me ? 0.6 : 0.3;
      } else p.gaze = null;
      p.root.position.set(g.x, a.floor(g.x, g.z), g.z);
      p.update(dt, speed);
    }
  }
  private v = new THREE.Vector3();
  private h = new THREE.Vector3();
  private meHead(a: Around) {
    return this.me ? this.me.head.getWorldPosition(this.h) : this.h.copy(a.me).setY(a.me.y + 1.5);
  }

  /** Friends walk about as the person they chose; the nearest six are drawn in full. */
  visitors(dt: number, list: Friend[], a: Around): Set<string> {
    const near = list.filter((f) => f.who).sort((p, q) => Math.hypot(p.x - a.me.x, p.z - a.me.z) - Math.hypot(q.x - a.me.x, q.z - a.me.z)).slice(0, 6), shown = new Set<string>();
    for (const f of near) {
      let s = this.friends.get(f.peer);
      if (!s || s.who !== f.who) {
        if (s?.p) this.group.remove(s.p.root);
        const n: Shown = (s = { who: f.who as PersonId, p: null, x: f.x, z: f.z, v: 0 });
        this.friends.set(f.peer, n);
        void this.people.make(n.who).then((p) => {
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
      if (s.v > 0.3) {
        const want = Math.atan2(dx, dz);
        s.p.heading += Math.atan2(Math.sin(want - s.p.heading), Math.cos(want - s.p.heading)) * Math.min(1, dt * 7);
      }
      s.p.gaze = s.v < 0.3 && Math.hypot(s.x - a.me.x, s.z - a.me.z) < 6 ? this.meHead(a) : null;
      s.p.root.position.set(s.x, a.floor(s.x, s.z), s.z);
      s.p.update(dt, Math.min(4, s.v));
    }
    for (const [id, s] of this.friends) if (!near.some((f) => f.peer === id)) {
      if (s.p) this.group.remove(s.p.root);
      this.friends.delete(id);
    }
    return shown;
  }
}
