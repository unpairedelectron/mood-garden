// Deer, stag, fox and small birds. The mammals are rigged CC0 models by
// Quaternius, made for flat-shaded games; here they are welded, subdivided,
// smoothed and repainted so they can stand among photo-scanned trees.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { natural } from './env';
import { loader } from './forest';
import type { Kin } from './state';
import { heightAt, shore } from './terrain';

const ASSETS = `${import.meta.env.BASE_URL}assets/`;
export type Beast = 'deer' | 'stag' | 'fox';

const SPEC: Record<Beast, { height: number; coat: [number, number, number]; walk: number; run: number; shy: number; spots: number }> = {
  deer: { height: 1.45, coat: [0.8, 0.78, 0.72], walk: 0.85, run: 7.5, shy: 6, spots: 1 },
  stag: { height: 2.15, coat: [0.95, 0.82, 0.66], walk: 0.9, run: 7.5, shy: 8, spots: 0 },
  fox: { height: 0.62, coat: [0.95, 0.72, 0.55], walk: 0.75, run: 5.5, shy: 5, spots: 0 },
};

/** Weld by position, one round of Loop subdivision (skin weights included), smooth normals. */
function refine(parts: THREE.SkinnedMesh[], coat: [number, number, number]): THREE.BufferGeometry {
  type V = { p: number[]; c: number[]; n: number; w: Map<number, number> };
  const verts: V[] = [];
  const index = new Map<string, number>();
  let tris: number[] = [];
  for (const m of parts) {
    const g = m.geometry, P = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight;
    const c = (m.material as THREE.MeshStandardMaterial).color;
    const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    const paint = [c.r, c.g, c.b].map((v, i) => (v * 0.72 + l * 0.28) * coat[i]);
    const map: number[] = [];
    for (let i = 0; i < P.count; i++) {
      const p = [P.getX(i), P.getY(i), P.getZ(i)];
      const k = p.map((v) => Math.round(v * 2e3)).join();
      let id = index.get(k);
      if (id === undefined) {
        id = verts.length;
        index.set(k, id);
        const w = new Map<number, number>();
        for (let q = 0; q < 4; q++) if (W.getComponent(i, q) > 0) w.set(J.getComponent(i, q), W.getComponent(i, q));
        verts.push({ p, c: [0, 0, 0], n: 0, w });
      }
      const v = verts[id];
      for (let q = 0; q < 3; q++) v.c[q] += paint[q];
      v.n++;
      map.push(id);
    }
    const ix = g.index!;
    for (let i = 0; i < ix.count; i += 3) {
      const t = [map[ix.getX(i)], map[ix.getX(i + 1)], map[ix.getX(i + 2)]];
      if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) tris.push(...t);
    }
  }
  for (const v of verts) v.c = v.c.map((x) => x / v.n);

  const edges = new Map<number, { a: number; b: number; o: number[]; id: number }>();
  const N = verts.length;
  const ek = (a: number, b: number) => (a < b ? a * N + b : b * N + a);
  const ring: Set<number>[] = verts.map(() => new Set());
  for (let i = 0; i < tris.length; i += 3) for (let q = 0; q < 3; q++) {
    const a = tris[i + q], b = tris[i + ((q + 1) % 3)], o = tris[i + ((q + 2) % 3)];
    ring[a].add(b);
    ring[b].add(a);
    const e = edges.get(ek(a, b));
    if (e) e.o.push(o);
    else edges.set(ek(a, b), { a, b, o: [o], id: 0 });
  }
  const border = new Set<number>();
  for (const e of edges.values()) if (e.o.length !== 2) border.add(e.a).add(e.b);
  const blend = (l: [V, number][]): V => {
    const w = new Map<number, number>();
    const p = [0, 0, 0], c = [0, 0, 0];
    for (const [v, k] of l) {
      for (let q = 0; q < 3; q++) {
        p[q] += v.p[q] * k;
        c[q] += v.c[q] * k;
      }
      for (const [j, x] of v.w) w.set(j, (w.get(j) ?? 0) + x * k);
    }
    return { p, c, n: 1, w };
  };
  const out: V[] = verts.map((v, i) => {
    const r = [...ring[i]], n = r.length;
    if (border.has(i) || n < 3) return v;
    const b = n === 3 ? 3 / 16 : 3 / (8 * n);
    const s = blend([[v, 1 - n * b], ...r.map((x) => [verts[x], b] as [V, number])]);
    s.w = v.w;
    return s;
  });
  for (const e of edges.values()) {
    e.id = out.length;
    out.push(blend(e.o.length === 2 ? [[verts[e.a], 0.375], [verts[e.b], 0.375], [verts[e.o[0]], 0.125], [verts[e.o[1]], 0.125]] : [[verts[e.a], 0.5], [verts[e.b], 0.5]]));
  }
  const next: number[] = [];
  for (let i = 0; i < tris.length; i += 3) {
    const [a, b, c] = [tris[i], tris[i + 1], tris[i + 2]];
    const x = edges.get(ek(a, b))!.id, y = edges.get(ek(b, c))!.id, z = edges.get(ek(c, a))!.id;
    next.push(a, x, z, b, y, x, c, z, y, x, y, z);
  }
  tris = next;
  const g = new THREE.BufferGeometry();
  const J = new Uint16Array(out.length * 4), W = new Float32Array(out.length * 4);
  out.forEach((v, i) => {
    const top = [...v.w].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((s, t) => s + t[1], 0) || 1;
    top.forEach(([j, w], q) => {
      J[i * 4 + q] = j;
      W[i * 4 + q] = w / sum;
    });
  });
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.flatMap((v) => v.p), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(out.flatMap((v) => v.c), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  g.setIndex(tris);
  g.computeVertexNormals();
  return g;
}

interface Kit { scene: THREE.Object3D; clips: Map<string, THREE.AnimationClip>; scale: number }

type Mode = 'graze' | 'look' | 'walk' | 'flee';
export class Animal {
  readonly root: THREE.Object3D;
  readonly pos = new THREE.Vector3();
  leaving = false;
  gone = false;
  private mixer: THREE.AnimationMixer;
  private acts = new Map<string, THREE.AnimationAction>();
  private cur = '';
  private mode: Mode = 'walk';
  private t = 0;
  private target = new THREE.Vector2();
  private yaw = 0;
  private speed = 0;
  readonly kind: Beast;
  constructor(kind: Beast, kit: Kit, x: number, z: number) {
    this.kind = kind;
    this.root = cloneSkinned(kit.scene);
    this.root.scale.setScalar(kit.scale * (0.93 + Math.random() * 0.12));
    this.mixer = new THREE.AnimationMixer(this.root);
    for (const [n, c] of kit.clips) this.acts.set(n, this.mixer.clipAction(c));
    this.pos.set(x, heightAt(x, z), z);
    this.play('Walk', 0);
    this.t = 20;
  }
  private play(name: string, fade = 0.45) {
    if (this.cur === name) return;
    const a = this.acts.get(name);
    if (!a) return;
    a.reset().fadeIn(fade).play();
    this.acts.get(this.cur)?.fadeOut(fade);
    this.cur = name;
  }
  /** Which of your acquaintances this is, once introduced. */
  kin: Kin | null = null;
  /** Something to eat on the ground, and how long it has been eating. */
  private treat: THREE.Vector3 | null = null;
  private eaten = 0;
  /** Keeps you company while true. */
  follow = false;
  /** Stands still this much longer: being stroked, or waiting to see what you have. */
  hold = 0;
  wait = 0;
  /** 0 at ease, 1 about to run: how far it has noticed you while you creep up. */
  alert = 0;
  private hand = false;
  private met = 0;
  get facing() {
    return this.yaw;
  }
  /** How much of the apple is gone, 0 to 1. */
  get bites() {
    return Math.min(1, this.eaten / 4.2);
  }
  /** You moved away with it. */
  refuse() {
    this.treat = null;
    this.mode = 'look';
    this.t = 3;
  }
  offer(at: THREE.Vector3, hand = false, keep = false) {
    if (keep) {
      this.treat?.copy(at);
      return;
    }
    this.hand = hand;
    this.treat = at.clone();
    this.eaten = 0;
    this.mode = 'walk';
    this.t = 40;
  }
  get hungry() {
    return !!this.treat;
  }
  onAte: () => void = () => {};
  private roam(around: THREE.Vector3, lo: number, hi: number) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * 6.28, d = lo + Math.random() * (hi - lo);
      this.target.set(around.x + Math.cos(a) * d, around.z + Math.sin(a) * d);
      if (shore(this.target.x, this.target.y) > 1.5 && this.target.length() < 205) return;
    }
  }
  /** Come in toward a fire. */
  gather(p: THREE.Vector3) {
    this.roam(p, 3.8, 6.5);
    this.mode = 'walk';
    this.t = 30;
  }
  enter(walker: THREE.Vector3) {
    this.roam(walker, 10, 17);
  }
  /** Ears and eyes: it hears you coming, sooner from in front than from behind. */
  private notice(dt: number, d: number, dx: number, dz: number, v: number, ease: number, quiet: boolean, onMet: (a: Animal) => void) {
    this.met = Math.max(0, this.met - dt);
    const R = SPEC[this.kind].shy * 2;
    if (!quiet || this.follow || this.treat || this.mode === 'flee') {
      this.alert = Math.max(0, this.alert - dt * 0.4);
      return;
    }
    const ahead = (-dx * Math.sin(this.yaw) - dz * Math.cos(this.yaw)) / (d || 1), sees = ahead > 0.35 ? 1.5 : ahead > -0.3 ? 0.85 : 0.4;
    if (d < R && v > 0.12) this.alert += dt * 0.34 * (1 - d / R) * sees * (0.4 + 0.6 * ease) * (this.mode === 'graze' ? 0.55 : 1.1);
    else this.alert = Math.max(0, this.alert - dt * 0.13);
    if (this.alert > 0.5 && this.mode === 'graze') {
      this.mode = 'look';
      this.t = 3;
    }
    if (this.alert >= 1) {
      this.mode = 'flee';
      this.alert = 0;
      this.t = 3 + Math.random() * 2;
      const a = Math.atan2(dz, dx) + (Math.random() - 0.5) * 0.9;
      this.target.set(this.pos.x + Math.cos(a) * 26, this.pos.z + Math.sin(a) * 26);
    } else if (d < 1.9 + SPEC[this.kind].height * 0.35 && !this.met) {
      this.met = 240;
      this.alert = 0;
      this.hold = 14;
      onMet(this);
    }
  }
  update(dt: number, walker: THREE.Vector3, walkerSpeed: number, solid: [number, number, number][], calm: Calm | null, quiet = false, onMet: (a: Animal) => void = () => {}) {
    const S = SPEC[this.kind];
    const dx = this.pos.x - walker.x, dz = this.pos.z - walker.z;
    const d = Math.hypot(dx, dz);
    this.t -= dt;
    // Standing quietly lets them come close; walking up or running sends them off.
    // Each apple shared makes it a little less wary of you, for good.
    const ease = Math.max(0.12, 1 - (this.kin?.trust ?? 0) * 0.17);
    const nerve = this.follow ? 0 : S.shy * ease * (this.treat ? (walkerSpeed > 1.2 ? 0.8 : 0) : calm?.sit ? 0.3 : quiet ? 0 : walkerSpeed > 0.35 ? 0.85 : 0.4);
    this.notice(dt, d, dx, dz, walkerSpeed, ease, quiet, onMet);
    if (this.hold > 0 || this.wait > 0) {
      this.hold -= dt;
      this.wait -= dt;
      this.mode = 'look';
      this.t = 2;
    }
    if (this.treat && this.mode !== 'flee') {
      this.target.set(this.treat.x, this.treat.z);
      const reach = Math.hypot(this.pos.x - this.treat.x, this.pos.z - this.treat.z), stop = S.height * (this.hand ? 0.8 : 0.55);
      if (reach < stop + 0.12) {
        // From a hand it eats with its head up; from the ground, down in the grass.
        this.mode = this.hand ? 'look' : 'graze';
        this.t = 9;
        this.eaten += dt;
        const face = Math.atan2(this.treat.x - this.pos.x, this.treat.z - this.pos.z) - this.yaw;
        this.yaw += Math.atan2(Math.sin(face), Math.cos(face)) * Math.min(1, dt * 3);
        if (this.eaten > 4.2) {
          this.treat = null;
          this.t = 2;
          this.onAte();
        }
      } else {
        this.mode = 'walk';
        this.t = 9;
      }
    } else if (this.follow && this.mode !== 'flee') {
      if (d > 3.4 || (d > 2.6 && this.mode === 'walk')) {
        this.target.set(walker.x + (dx / (d || 1)) * 2.1, walker.z + (dz / (d || 1)) * 2.1);
        this.mode = 'walk';
        this.t = 6;
      } else if (this.mode === 'walk') {
        this.mode = 'look';
        this.t = 3;
      }
    }
    if (this.mode !== 'flee' && d < nerve) {
      this.mode = 'flee';
      this.treat = null;
      this.t = 4 + Math.random() * 2;
      const a = Math.atan2(dz, dx) + (Math.random() - 0.5) * 0.9;
      this.target.set(this.pos.x + Math.cos(a) * 34, this.pos.z + Math.sin(a) * 34);
    } else if (this.mode === 'look' || this.mode === 'graze') {
      if (this.t <= 0) {
        if (this.follow) {
          this.mode = this.mode === 'look' ? 'graze' : 'look';
          this.t = 4 + Math.random() * 4;
        } else if (this.leaving || d > (calm?.sit ? 9 : 34) || Math.random() < 0.35) {
          this.mode = 'walk';
          this.t = 24;
          if (this.leaving) this.target.set(this.pos.x + (dx / (d || 1)) * 40, this.pos.z + (dz / (d || 1)) * 40);
          else if (calm && (calm.sit || Math.random() < 0.6)) this.roam(calm.at, calm.sit ? 3.8 : 1.2, calm.sit ? 7.5 : 4);
          else this.roam(walker, 9, 22);
        } else {
          this.mode = this.mode === 'look' ? 'graze' : 'look';
          this.t = this.mode === 'graze' ? 5 + Math.random() * 8 : 2 + Math.random() * 4;
        }
      } else if (this.mode === 'graze' && d < nerve * 1.9 && walkerSpeed > 0.4) {
        this.mode = 'look';
        this.t = 2.5;
      }
    } else if (!this.treat && (Math.hypot(this.target.x - this.pos.x, this.target.y - this.pos.z) < 1.2 || this.t <= 0)) {
      this.mode = 'look';
      this.t = 2 + Math.random() * 2;
    }
    if (this.leaving && d > 44) this.gone = true;

    const want = this.mode === 'flee' ? S.run : this.mode === 'walk' ? S.walk * (this.follow ? 1 + Math.min(3.2, Math.max(0, d - 3) * 0.55) : this.treat ? 1.25 : 1) : 0;
    this.speed += (want - this.speed) * Math.min(1, dt * (this.mode === 'flee' ? 3.5 : 2.5));
    if (want > 0) {
      let vx = this.target.x - this.pos.x, vz = this.target.y - this.pos.z;
      const l = Math.hypot(vx, vz) || 1;
      vx /= l;
      vz /= l;
      for (const [ox, oz, r] of solid) {
        const ex = this.pos.x - ox, ez = this.pos.z - oz, q = Math.hypot(ex, ez), m = r + 1.7;
        if (q < m && q > 0.01) {
          vx += (ex / q) * (1 - q / m) * 3;
          vz += (ez / q) * (1 - q / m) * 3;
        }
      }
      const s = shore(this.pos.x, this.pos.z);
      if (s < 2) {
        const e = 0.5;
        vx += ((shore(this.pos.x + e, this.pos.z) - s) / e) * (2 - s) * 1.5;
        vz += ((shore(this.pos.x, this.pos.z + e) - s) / e) * (2 - s) * 1.5;
      }
      let da = Math.atan2(vx, vz) - this.yaw;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      this.yaw += Math.max(-1, Math.min(1, da * 3)) * dt * (this.mode === 'flee' ? 3.2 : 1.5);
    }
    this.pos.x += Math.sin(this.yaw) * this.speed * dt;
    this.pos.z += Math.cos(this.yaw) * this.speed * dt;
    const y = heightAt(this.pos.x, this.pos.z);
    this.pos.y += (y - this.pos.y) * Math.min(1, dt * 12);
    const ahead = heightAt(this.pos.x + Math.sin(this.yaw) * 0.6, this.pos.z + Math.cos(this.yaw) * 0.6);
    this.root.position.copy(this.pos);
    this.root.rotation.set(-Math.atan2(ahead - y, 0.6) * 0.8, this.yaw, 0, 'YXZ');

    if (this.speed > S.walk * (this.follow ? 3.2 : 1.8)) this.play('Gallop', 0.25);
    else if (this.speed > S.walk * 0.35) this.play('Walk');
    else this.play(this.mode === 'graze' ? 'Eating' : 'Idle', 0.6);
    const a = this.acts.get(this.cur);
    if (a) a.timeScale = this.cur === 'Walk' ? 0.75 * Math.max(1, this.speed / S.walk) : this.cur === 'Gallop' ? 1.05 : 0.7;
    this.mixer.update(dt);
  }
}

// ------------------------------------------------------------- small birds
interface Bird { root: THREE.Group; wl: THREE.Mesh; wr: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; fly: number; dur: number; wait: number; hop: number; yaw: number }

function birdParts() {
  const tint = (g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => number[]) => {
    const h = g.index ? g.toNonIndexed() : g;
    h.deleteAttribute('uv');
    const p = h.attributes.position, c: number[] = [];
    for (let i = 0; i < p.count; i++) c.push(...f(p.getX(i), p.getY(i), p.getZ(i)));
    h.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return h;
  };
  const back = [0.09, 0.075, 0.055], breast = [0.5, 0.14, 0.035], belly = [0.45, 0.42, 0.36];
  const body = tint(new THREE.SphereGeometry(1, 14, 10).scale(0.4, 0.42, 0.68).rotateX(-0.35), (_x, y, z) => (y < -0.16 && z < 0.3 ? belly : z > 0.16 && y < 0.34 ? breast : back));
  const head = tint(new THREE.SphereGeometry(0.29, 12, 9).translate(0, 0.42, 0.5), (_x, y, z) => (z > 0.55 && y < 0.5 ? breast : back));
  const eyes = [-1, 1].map((s) => tint(new THREE.SphereGeometry(0.045, 6, 5).translate(s * 0.24, 0.48, 0.63), () => [0.005, 0.005, 0.005]));
  const beak = tint(new THREE.ConeGeometry(0.055, 0.2, 5).rotateX(Math.PI / 2).translate(0, 0.4, 0.86), () => [0.1, 0.08, 0.05]);
  const tail = tint(new THREE.BoxGeometry(0.2, 0.03, 0.62).rotateX(0.18).translate(0, -0.02, -0.85), () => [0.07, 0.06, 0.045]);
  const legs = [-1, 1].map((s) => tint(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 4).translate(s * 0.12, -0.5, 0.06), () => [0.12, 0.08, 0.05]));
  const wing = tint(new THREE.SphereGeometry(1, 10, 6).scale(0.75, 0.05, 0.32).translate(0.66, 0, -0.05), (x) => (x > 1 ? [0.045, 0.04, 0.035] : [0.1, 0.085, 0.06]));
  const all = mergeGeometries([body, head, ...eyes, beak, tail, ...legs])!;
  return { body: all, wing };
}

/** Somewhere animals feel safe: a fire you are sitting at, or a feeding basket. */
export interface Calm { at: THREE.Vector3; sit: boolean }

export class Animals {
  calm: Calm | null = null;
  /** You are creeping, not walking. */
  quiet = false;
  /** You reached one without it minding. */
  onMet: (a: Animal) => void = () => {};
  readonly group = new THREE.Group();
  readonly herd: Animal[] = [];
  /** Which acquaintances may turn up here (empty when visiting someone). */
  kin: Kin[] = [];
  private introduce(a: Animal) {
    const of = this.kin.filter((k) => k.kind === a.kind && !this.herd.some((o) => o.kin === k));
    // The one who knows you best comes first.
    a.kin = of.sort((p, q) => q.trust - p.trust)[0] ?? null;
    if (!a.kin && this.kin.length < 8 && this.kin.filter((k) => k.kind === a.kind).length < (a.kind === 'deer' ? 3 : 1)) this.kin.push((a.kin = { kind: a.kind, name: '', trust: 0, fed: 0 }));
  }
  perched(): THREE.Object3D[] {
    return this.birds.filter((b) => b.fly >= 1).map((b) => b.root);
  }
  private kits = new Map<Beast, Kit>();
  private loading = new Set<Beast>();
  private want: Record<Beast, number> = { deer: 0, stag: 0, fox: 0 };
  private birds: Bird[] = [];
  private wantBirds = 0;
  private parts = birdParts();
  private birdMat = natural(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'bird' });
  private next = 0;
  /** Called when a flock of small birds takes off near you. */
  onFlutter: () => void = () => {};

  setWant(w: Record<Beast, number>, birds: number) {
    this.want = w;
    this.wantBirds = birds;
  }

  /** Everyone goes home (used when moving to another forest). */
  clear() {
    for (const h of this.herd.splice(0)) this.group.remove(h.root);
  }

  private async load(k: Beast) {
    this.loading.add(k);
    const S = SPEC[k];
    const gltf = await loader.loadAsync(`${ASSETS}animals/${k}.glb`);
    const skins: THREE.SkinnedMesh[] = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => (o as THREE.SkinnedMesh).isSkinnedMesh && skins.push(o as THREE.SkinnedMesh));
    const h = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3()).y;
    // Meshes that share a skeleton become one refined skin.
    const groups = new Map<THREE.Skeleton, THREE.SkinnedMesh[]>();
    for (const s of skins) {
      const key = [...groups.keys()].find((q) => q === s.skeleton || (q.bones[0] === s.skeleton.bones[0] && q.bones.length === s.skeleton.bones.length && s.parent === groups.get(q)![0].parent)) ?? s.skeleton;
      groups.set(key, [...(groups.get(key) ?? []), s]);
    }
    for (const [sk, list] of groups) {
      const mat = natural(new THREE.MeshLambertMaterial({ vertexColors: true }), {
        key: `fur${S.spots}`,
        vertexHead: 'varying vec3 vLP;',
        begin: 'vLP = position;',
        fragmentHead: 'varying vec3 vLP;',
        color: `{ float fr = nNoise(vec2(vLP.z * 26., vLP.y * 7. + vLP.x * 5.)) * .6 + nNoise(vec2(vLP.z * 60., vLP.y * 17.)) * .4;
          diffuseColor.rgb *= .68 + .6 * fr;
          diffuseColor.rgb *= mix(1.2, .82, smoothstep(.2, .95, vWN.y * .5 + .5));
          ${S.spots
            ? `vec2 q = vec2(vLP.z, vLP.y + abs(vLP.x) * .4) * 5.2; vec2 c = floor(q); vec2 f = fract(q) - .5 - (vec2(nHash(c), nHash(c + 7.)) - .5) * .5;
               float body = smoothstep(2.05, 2.25, vLP.y) * smoothstep(3.2, 3.0, vLP.y) * smoothstep(.95, .7, vLP.z) * step(.12, diffuseColor.r - diffuseColor.b * 1.05 + .08);
               diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.52, .46, .36), smoothstep(.2, .1, length(f)) * body * .75);`
            : ''} }`,
        // Light catching the edge of the coat.
        light: `{ vec3 V = normalize(cameraPosition - vWP); float rim = pow(1. - max(dot(normalize(vWN), V), 0.), 3.); outgoingLight += diffuseColor.rgb * rim * (uSunColor * .55 * max(dot(-V, uSunDir) * .5 + .5, 0.) + .12); }`,
      });
      const first = list[0];
      const m = new THREE.SkinnedMesh(refine(list, S.coat), mat);
      m.bind(sk, first.bindMatrix);
      m.position.copy(first.position);
      m.quaternion.copy(first.quaternion);
      m.scale.copy(first.scale);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      first.parent!.add(m);
      for (const s of list) s.removeFromParent();
    }
    this.kits.set(k, { scene: gltf.scene, clips: new Map(gltf.animations.map((a) => [a.name, a])), scale: S.height / h });
  }

  /** One of its kind on its own, for somebody else to lead. */
  async alone(k: Beast) {
    if (!this.kits.has(k)) await this.load(k);
    const kit = this.kits.get(k)!, root = cloneSkinned(kit.scene), mixer = new THREE.AnimationMixer(root);
    root.scale.setScalar(kit.scale * 1.12);
    let now: THREE.AnimationAction | null = null;
    const play = (n: string) => {
      const c = kit.clips.get(n), a = c && mixer.clipAction(c);
      if (!a || a === now) return;
      a.reset().fadeIn(0.6).play();
      now?.fadeOut(0.6);
      now = a;
    };
    return { root, mixer, play };
  }
  /** Put an animal in view straight away (used by screenshots and the first arrival). */
  async summon(k: Beast, x: number, z: number) {
    if (!this.kits.has(k)) await this.load(k);
    const a = new Animal(k, this.kits.get(k)!, x, z);
    a.enter(new THREE.Vector3(x, 0, z));
    this.introduce(a);
    this.herd.push(a);
    this.group.add(a.root);
    return a;
  }

  update(dt: number, walker: THREE.Vector3, speed: number, solid: [number, number, number][]) {
    for (const k of Object.keys(SPEC) as Beast[]) {
      const here = this.herd.filter((a) => a.kind === k);
      if (here.length < this.want[k]) {
        if (!this.kits.has(k)) {
          if (!this.loading.has(k)) void this.load(k).catch((e) => console.warn('animal unavailable', k, e));
        } else if ((this.next -= dt) <= 0) {
          this.next = 4 + Math.random() * 5;
          // Walk in from the trees, some way off.
          const a = Math.random() * 6.28;
          const far = this.calm?.sit ? 17 : 36;
          let x = walker.x + Math.cos(a) * far, z = walker.z + Math.sin(a) * far;
          const r = Math.hypot(x, z);
          if (r > 205) [x, z] = [(x / r) * 205, (z / r) * 205];
          if (shore(x, z) > 2) {
            const b = new Animal(k, this.kits.get(k)!, x, z);
            if (this.calm?.sit) b.gather(this.calm.at);
            else b.enter(walker);
            this.introduce(b);
            this.herd.push(b);
            this.group.add(b.root);
          }
        }
      }
      here.forEach((a, i) => (a.leaving = i >= this.want[k] && !a.follow && !a.hungry));
    }
    const calm = this.calm;
    const near = solid.filter((o) => this.herd.some((a) => Math.abs(o[0] - a.pos.x) < 4 && Math.abs(o[1] - a.pos.z) < 4));
    for (const a of this.herd) a.update(dt, walker, speed, near, calm, this.quiet, this.onMet);
    for (let i = this.herd.length - 1; i >= 0; i--) if (this.herd[i].gone) this.group.remove(this.herd.splice(i, 1)[0].root);
    this.updateBirds(dt, walker, speed);
  }

  private spot(c: THREE.Vector3, lo: number, hi: number, out: THREE.Vector3) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * 6.28, d = lo + Math.random() * (hi - lo);
      out.set(c.x + Math.cos(a) * d, 0, c.z + Math.sin(a) * d);
      if (shore(out.x, out.z) > 0.8) break;
    }
    out.y = heightAt(out.x, out.z) + 0.07;
    return out;
  }
  private updateBirds(dt: number, walker: THREE.Vector3, speed: number) {
    while (this.birds.length < this.wantBirds) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(this.parts.body, this.birdMat);
      const wl = new THREE.Mesh(this.parts.wing, this.birdMat), wr = new THREE.Mesh(this.parts.wing, this.birdMat);
      body.castShadow = true;
      wl.position.set(0.2, 0.16, 0.05);
      wr.position.set(-0.2, 0.16, 0.05);
      wr.scale.x = -1;
      root.add(body, wl, wr);
      root.scale.setScalar(0.115);
      const to = this.spot(walker, 6, 14, new THREE.Vector3());
      this.birds.push({ root, wl, wr, from: to.clone().add(new THREE.Vector3(18, 11, 9)), to, fly: 0, dur: 4, wait: 0, hop: 0, yaw: 0 });
      this.group.add(root);
    }
    while (this.birds.length > this.wantBirds) this.group.remove(this.birds.pop()!.root);
    let startled = false;
    for (const b of this.birds) {
      const p = b.root.position;
      if (b.fly < 1) {
        b.fly = Math.min(1, b.fly + dt / b.dur);
        const k = b.fly * b.fly * (3 - 2 * b.fly);
        const px = p.x, pz = p.z;
        p.lerpVectors(b.from, b.to, k);
        p.y += Math.sin(Math.PI * k) * Math.min(6, b.from.distanceTo(b.to) * 0.28);
        if (Math.hypot(p.x - px, p.z - pz) > 1e-4) b.yaw = Math.atan2(p.x - px, p.z - pz);
        const f = Math.sin(b.fly * b.dur * 62 + b.dur * 9) * 1.05 + 0.15;
        b.wl.rotation.set(0, 0, f);
        b.wr.rotation.set(0, 0, -f);
        b.root.rotation.set(-0.25 * Math.cos(Math.PI * k), b.yaw, 0, 'YXZ');
        if (b.fly >= 1) b.wait = 2 + Math.random() * 9;
        continue;
      }
      // Folded wings; hop, look round, peck.
      b.wl.rotation.set(0.25, 1.35, -0.5);
      b.wr.rotation.set(0.25, -1.35, 0.5);
      b.wait -= dt;
      b.hop -= dt;
      const d = Math.hypot(p.x - walker.x, p.z - walker.z);
      if (d < (speed > 0.4 ? 4.2 : 1.6) || d > 24 || b.wait <= 0) {
        if (d < 4.3) startled = true;
        b.from.copy(p);
        this.spot(walker, 7, 16, b.to);
        b.dur = 1.4 + b.from.distanceTo(b.to) * 0.13;
        b.fly = 0;
        continue;
      }
      if (b.hop <= -0.9 - (b.dur % 1)) {
        b.hop = 0.22;
        if (Math.random() < 0.6) b.yaw += (Math.random() - 0.5) * 2;
      }
      if (b.hop > 0) {
        p.x += Math.sin(b.yaw) * dt * 0.9;
        p.z += Math.cos(b.yaw) * dt * 0.9;
      }
      p.y = heightAt(p.x, p.z) + 0.06 + (b.hop > 0 ? Math.sin((b.hop / 0.22) * Math.PI) * 0.07 : 0);
      const peck = b.hop < -0.35 && b.hop > -0.75 ? Math.max(0, Math.sin((b.hop + 0.35) * -24)) : 0;
      b.root.rotation.set(peck * 0.9, b.yaw, 0, 'YXZ');
    }
    if (startled) this.onFlutter();
  }
}
