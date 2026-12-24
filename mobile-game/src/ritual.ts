// Planting, by hand. Rub the soil open, choose a seed, tell it what it is for,
// push the earth back, press it down, give it water. Then it comes up.

import * as THREE from 'three';
import { natural } from './env';
import { MOODS, MOOD_BY_ID, type MoodId } from './moods';
import { FIND } from './finds';
import { buzz } from './native';
import { heightAt } from './terrain';
import type { TreeSave } from './state';
import type { World } from './world';

export type Stage = 'open' | 'seed' | 'words' | 'cover' | 'press' | 'water' | 'rise';
const N = 45, SIZE = 1.15, HALF = SIZE / 2;
const V = new THREE.Vector3(), W = new THREE.Vector3(), RAY = new THREE.Raycaster();
const ease = THREE.MathUtils.smoothstep;
const wobble = (x: number, z: number) => Math.sin(x * 41 + z * 17) * 0.4 + Math.sin(x * 23 - z * 37 + 1.3) * 0.35 + Math.sin(x * 71 + z * 63) * 0.25;
/** The earth at each stage, as height over the ground at a distance from the middle. */
const SHAPE = {
  loose: (r: number) => 0.052 * (1 - ease(r, 0.12, 0.42)),
  hole: (r: number) => 0.004 + 0.098 * Math.exp(-(((r - 0.225) / 0.075) ** 2)),
  mound: (r: number) => 0.078 * (1 - ease(r, 0.05, 0.34)),
  pressed: (r: number) => 0.03 * (1 - ease(r, 0.16, 0.36)) + 0.018 * Math.exp(-(((r - 0.2) / 0.05) ** 2)),
};

/** One of each: an acorn, a winged nut, a pod, a fir seed, a cone, an olive stone. */
function seed(mood: MoodId): THREE.Group {
  const g = new THREE.Group();
  const mat = (c: number, key: string, rough = '') => natural(new THREE.MeshPhongMaterial({ color: c, shininess: 26, specular: 0x2a241c, side: THREE.DoubleSide }), { key: 'seed' + key, color: `{ float k = nNoise(vWP.xz * 900. + vWP.y * 700.); diffuseColor.rgb *= .72 + .5 * k; ${rough} }` });
  const turn = (pts: [number, number][], m: THREE.Material, n = 26) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), m);
  if (mood === 'joy') {
    const nut = turn([[0, -0.019], [0.002, -0.017], [0.0075, -0.0135], [0.0105, -0.006], [0.0112, 0.004], [0.0105, 0.011], [0, 0.012]], mat(0x8a5a24, 'a'));
    const cap = turn([[0.0128, 0.0055], [0.0136, 0.009], [0.0118, 0.0145], [0.006, 0.0182], [0.0016, 0.019], [0.0012, 0.027], [0, 0.0272]], mat(0x5a4630, 'b', 'diffuseColor.rgb *= .75 + .5 * step(.5, fract(atan(vWN.z, vWN.x) * 5. + vWP.y * 700.));'));
    g.add(nut, cap);
  } else if (mood === 'calm') {
    const nut = turn([[0, -0.011], [0.007, -0.0095], [0.0118, -0.003], [0.0118, 0.003], [0.007, 0.0095], [0, 0.011]], mat(0x5d3a1c, 'c'));
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 16, 10).scale(1, 0.35, 1), mat(0xc8ab7c, 'd'));
    eye.position.y = 0.0095;
    g.add(nut, eye);
  } else if (mood === 'love') {
    // A jacaranda pod, open a little, like a small castanet.
    for (const s of [1, -1]) {
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.0165, 24, 12, 0, 6.283, 0, 1.45).scale(1, 0.34, 1.12), mat(s > 0 ? 0x6e4427 : 0x59351f, 'e'));
      h.rotation.x = s > 0 ? -0.16 : Math.PI + 0.16;
      g.add(h);
    }
  } else if (mood === 'hope') {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 16, 12).scale(1, 1.7, 0.75), mat(0x5c3b20, 'f'));
    const w = new THREE.Shape();
    w.moveTo(-0.004, 0.004);
    w.bezierCurveTo(-0.014, 0.016, -0.011, 0.034, 0.002, 0.036);
    w.bezierCurveTo(0.013, 0.034, 0.011, 0.014, 0.004, 0.004);
    g.add(s, new THREE.Mesh(new THREE.ShapeGeometry(w, 14), mat(0xb98a55, 'g')));
  } else if (mood === 'courage') {
    // A small pine cone, scale by scale.
    const m = mat(0x6b4a2e, 'h'), leaf = new THREE.SphereGeometry(0.0052, 8, 6).scale(1, 0.42, 1.25);
    const o = new THREE.InstancedMesh(leaf, m, 64), d = new THREE.Object3D();
    for (let i = 0; i < 64; i++) {
      const k = i / 63, a = i * 2.39996, r = 0.0105 * Math.sin(Math.PI * (0.16 + k * 0.8)) + 0.001;
      d.position.set(Math.sin(a) * r, -0.016 + k * 0.034, Math.cos(a) * r);
      d.rotation.set(-0.75 + k * 0.4, a, 0, 'YXZ');
      d.scale.setScalar(0.62 + 0.5 * Math.sin(Math.PI * k));
      d.updateMatrix();
      o.setMatrixAt(i, d.matrix);
    }
    g.add(o);
  } else g.add(turn([[0, -0.0145], [0.0025, -0.013], [0.0068, -0.006], [0.0076, 0.001], [0.0058, 0.0085], [0.002, 0.0138], [0, 0.0148]], mat(0x8d7352, 'i', 'diffuseColor.rgb *= .7 + .6 * abs(sin(atan(vWN.z, vWN.x) * 6.));')));
  g.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  g.scale.setScalar(2.1);
  return g;
}

export class Ritual {
  readonly group = new THREE.Group();
  stage: Stage | null = null;
  mood: MoodId | null = null;
  /** How far along this stage is, 0..1. */
  done = 0;
  /** How much the camera has bent down to look. */
  near = 0;
  hands: [THREE.Vector3 | null, THREE.Vector3 | null] | null = null;
  readonly at = new THREE.Vector3();
  /** Where the camera kneels, and what it looks at. */
  readonly eye = new THREE.Vector3();
  readonly look = new THREE.Vector3();
  /** Told whenever the stage turns, and at the end. */
  onStage: (s: Stage | null) => void = () => {};
  /** Told every frame while it lasts. */
  onFrame: () => void = () => {};
  onGrown: (t: TreeSave) => void = () => {};
  private w: World;
  private soil!: THREE.Mesh;
  private pos!: THREE.BufferAttribute;
  private tone!: THREE.BufferAttribute;
  private h = new Float32Array(N * N);
  /** The lie of the land under it. */
  private land = new Float32Array(N * N);
  private wet = 0;
  private seeds: { mood: MoodId; o: THREE.Group; home: THREE.Vector3; k: number }[] = [];
  private finger: THREE.Vector3 | null = null;
  private moved = 0;
  private grain = 0;
  private beat = 0;
  private t = 0;
  private words = '';
  private sprout = new THREE.Group();
  private leaves: THREE.Object3D[] = [];
  private bits: THREE.Points;
  private bitV = new Float32Array(70 * 3);
  private bitI = 0;
  private dir = new THREE.Vector3(0, 0, 1);
  private side = new THREE.Vector3(1, 0, 0);
  private glow: THREE.Sprite;
  private falling = -1;
  /** Hands that do the work by themselves, for anyone who would rather watch. */
  auto = false;
  private quiet = 0;

  constructor(w: World, earth: THREE.Texture, halo: THREE.Texture) {
    this.w = w;
    const g = new THREE.PlaneGeometry(SIZE, SIZE, N - 1, N - 1).rotateX(-Math.PI / 2);
    this.pos = g.attributes.position as THREE.BufferAttribute;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * N * 4).fill(1), 4));
    this.tone = g.attributes.color as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.62, uv.getY(i) * 0.62);
    this.soil = new THREE.Mesh(g, natural(new THREE.MeshLambertMaterial({ map: earth, vertexColors: true, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), {
      key: 'soil',
      // Crumbs: the scan gives the colour, this gives the grain up close.
      color: `{ float a = nNoise(vWP.xz * 60.), b = nNoise(vWP.xz * 170.), c = nNoise(vWP.xz * 420.);
        diffuseColor.rgb *= vec3(.62, .5, .42) * (.45 + .5 * a + .45 * b + .4 * c);
        diffuseColor.a = smoothstep(.32, .62, diffuseColor.a + (a - .5) * .5 + (b - .5) * .35); }`,
    }));
    this.soil.receiveShadow = true;
    this.soil.renderOrder = 1;
    const p = new THREE.BufferGeometry();
    p.setAttribute('position', new THREE.BufferAttribute(new Float32Array(70 * 3).fill(-99), 3));
    this.bits = new THREE.Points(p, natural(new THREE.PointsMaterial({ color: 0x2c1d11, map: halo, alphaTest: 0.35, size: 0.016 }), { key: 'crumb', begin: 'vec3 objectNormal = vec3(0., 1., 0.);' }));
    this.bits.frustumCulled = false;
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false }));
    this.glow.scale.setScalar(0.6);
    this.glow.layers.set(1);
    this.sprout.rotation.order = 'YXZ';
    this.shoot();
    this.group.add(this.soil, this.bits, this.glow, this.sprout);
    this.group.visible = false;
  }
  get on() {
    return !!this.stage;
  }

  /** Kneel down here. The walker is at `from`. */
  begin(x: number, z: number, from: THREE.Vector3) {
    this.at.set(x, heightAt(x, z), z);
    this.dir.set(from.x - x, 0, from.z - z);
    if (this.dir.lengthSq() < 0.01) this.dir.set(0, 0, 1);
    this.dir.normalize();
    this.side.set(this.dir.z, 0, -this.dir.x);
    this.group.position.copy(this.at);
    this.group.visible = true;
    this.wet = 0;
    this.mood = null;
    this.auto = false;
    this.falling = -1;
    this.finger = null;
    this.words = '';
    this.glow.material.opacity = 0;
    this.sprout.scale.setScalar(0.0001);
    this.each((i, x, z, r) => {
      this.h[i] = SHAPE.loose(r) + 0.004;
      this.land[i] = heightAt(this.at.x + x, this.at.z + z) - this.at.y;
    });
    this.drape();
    for (const s of this.seeds.splice(0)) this.group.remove(s.o);
    this.light();
    this.turn('open');
  }
  /** Get up again without planting anything. */
  cancel() {
    this.finger = null;
    this.stage = null;
    this.hands = null;
    this.falling = -1;
    this.group.visible = false;
    this.w.refresh();
    this.w.company.me?.busyWith(null);
    this.onStage(null);
  }
  private turn(s: Stage) {
    this.stage = s;
    this.done = 0;
    this.t = 0;
    this.quiet = 0;
    if (s === 'seed') this.lay();
    if (s === 'water') {
      const g = new THREE.Group(), can = this.w.builds.prop('can');
      can.rotation.set(0.62, 0, 0);
      can.position.set(0, -0.12, 0.05);
      g.add(can);
      this.w.company.me?.busyWith('pour', g);
    }
    if (s === 'rise') {
      this.auto = false;
      this.finger = null;
      this.w.company.me?.busyWith(null);
      const t = this.w.sow(this.at.x, this.at.z, this.mood!, this.words);
      this.w.audio.sprout(MOODS.findIndex((m) => m.id === t.mood));
      this.tree = t;
    }
    this.onStage(s);
  }
  private tree: TreeSave | null = null;

  /** A finger on the screen, in clip space, or nothing. */
  touch(at: { x: number; y: number } | null) {
    if (at && this.stage === 'seed') {
      const near = this.spots().map((s) => ({ m: s.mood, d: Math.hypot((s.x - at.x) * this.w.camera.aspect, s.y - at.y) })).sort((a, b) => a.d - b.d)[0];
      if (near && near.d < 0.16 && !this.finger) this.choose(near.m);
      return;
    }
    if (!at) {
      this.finger = null;
      return;
    }
    RAY.setFromCamera(new THREE.Vector2(at.x, at.y), this.w.camera);
    const o = RAY.ray.origin, d = RAY.ray.direction, k = (this.at.y + 0.04 - o.y) / Math.min(-0.05, d.y);
    const p = V.copy(d).multiplyScalar(k).add(o).sub(this.at).setY(0);
    if (p.length() > 0.36) p.setLength(0.36);
    if (this.finger) this.moved += this.finger.distanceTo(p);
    else {
      this.finger = new THREE.Vector3();
      buzz('tick');
    }
    this.finger.copy(p);
  }
  /** Where the seeds lie on the screen. */
  spots(): { mood: MoodId; x: number; y: number }[] {
    return this.seeds.map((s) => {
      s.o.getWorldPosition(V).project(this.w.camera);
      return { mood: s.mood, x: V.x, y: V.y };
    });
  }
  choose(m: MoodId) {
    if (this.stage !== 'seed') return;
    this.mood = m;
    this.glow.material.color.set(MOOD_BY_ID[m].css).lerp(new THREE.Color(1, 0.86, 0.62), 0.6);
    buzz('soft');
    this.w.audio.deliver(MOODS.findIndex((q) => q.id === m));
    this.turn('words');
  }
  /** Changed your mind about which. */
  again() {
    if (this.stage === 'words' && this.falling < 0) {
      this.mood = null;
      this.stage = 'seed';
      this.onStage('seed');
    }
  }
  tell(words: string) {
    if (this.stage !== 'words' || this.falling >= 0) return;
    this.words = words.trim().slice(0, 120);
    this.falling = 0;
  }

  update(dt: number) {
    this.near += ((this.on && this.stage !== 'rise' ? 1 : this.stage === 'rise' ? Math.max(0, 1 - Math.max(0, this.t - 4.6) / 2.4) : 0) - this.near) * Math.min(1, dt * (this.on ? 2.6 : 3));
    if (this.near < 0.002) this.near = 0;
    this.crumbs(dt);
    // The turned earth stays as you left it until you have gone.
    if (!this.on && this.group.visible && Math.hypot(this.w.pos.x - this.at.x, this.w.pos.z - this.at.z) > 16) this.group.visible = false;
    if (!this.on) return;
    this.t += dt;
    this.frame();
    const S = this.stage!;
    if (this.auto) {
      const r = S === 'open' || S === 'cover' ? 0.07 + 0.13 * (0.5 + 0.5 * Math.sin(this.t * 1.7)) : 0;
      V.set(Math.sin(this.t * 3.4) * r, 0, Math.cos(this.t * 3.4) * r);
      if (S === 'open' || S === 'cover' || S === 'press' || S === 'water') {
        if (this.finger) this.moved += this.finger.distanceTo(V);
        (this.finger ??= new THREE.Vector3()).copy(V);
      } else this.finger = null;
    }
    const f = this.finger;
    if (S === 'open') this.work(dt, SHAPE.hole, 'seed');
    else if (S === 'cover') this.work(dt, SHAPE.mound, 'press');
    else if (S === 'press') {
      // Hold still. It goes down slowly, with a heartbeat in it.
      if (f) {
        this.done = Math.min(1, this.done + dt / 2.6);
        this.shape(SHAPE.pressed, dt * 1.9, f);
        if ((this.beat -= dt) <= 0) {
          this.beat = 0.86;
          buzz('soft');
          window.setTimeout(() => this.stage === 'press' && buzz('tick'), 190);
          this.w.audio.heart(this.done);
        }
      } else this.done = Math.max(0, this.done - dt * 0.25);
      if (this.done >= 1) {
        buzz('firm');
        this.turn('water');
      }
    } else if (S === 'water') {
      if (f) {
        this.done = Math.min(1, this.done + dt / 3.4);
        this.wet = Math.min(1, this.wet + dt / 3);
        this.w.doings.shower();
        if ((this.grain -= dt) <= 0) {
          this.grain = 1.5;
          this.w.audio.pour();
          buzz('tick');
        }
      } else this.grain = 0;
      if (this.done >= 1 && (this.quiet += dt) > 0.7) this.turn('rise');
    } else if (S === 'rise') this.come(dt);
    this.lift(dt);
    this.reach();
    this.drape();
    this.moved = 0;
    this.onFrame();
  }
  /** Earth moves under your finger toward the shape it wants to be. */
  private work(dt: number, to: (r: number) => number, next: Stage) {
    const f = this.finger;
    if (f) {
      const much = Math.min(0.12, this.moved * 0.85) + dt * 0.2;
      this.shape(to, much * 3.4, f);
      this.grain += this.moved;
      if (this.grain > 0.035) {
        this.grain = 0;
        this.w.audio.soil(Math.min(1, this.moved * 14), f.x);
        buzz('tick');
        for (let i = 0; i < 3; i++) this.crumb(f);
      }
      let off = 0, all = 0;
      const from = next === 'seed' ? SHAPE.loose : SHAPE.hole;
      this.each((i, _x, _z, r) => {
        if (r > 0.34) return;
        off += Math.abs(this.h[i] - to(r));
        all += Math.abs(from(r) - to(r));
      });
      this.done = Math.max(this.done, Math.min(1, (1 - off / all) / 0.8));
    }
    if (this.done >= 1) {
      // The last of it settles by itself.
      this.shape(to, dt * 3, null);
      if ((this.quiet += dt) > 0.55) {
        buzz('soft');
        this.turn(next);
      }
    }
  }
  private shape(to: (r: number) => number, much: number, by: THREE.Vector3 | null) {
    this.each((i, x, z, r) => {
      const near = by ? Math.exp(-((x - by.x) ** 2 + (z - by.z) ** 2) / 0.017) : 1, k = 1 - Math.exp(-(near * 5 + 0.7) * much);
      this.h[i] += (to(r) + wobble(x, z) * 0.0045 * (1 - r / HALF) - this.h[i]) * k;
    });
  }
  private each(f: (i: number, x: number, z: number, r: number) => void) {
    for (let i = 0; i < N * N; i++) {
      const x = ((i % N) / (N - 1) - 0.5) * SIZE, z = (Math.floor(i / N) / (N - 1) - 0.5) * SIZE;
      f(i, x, z, Math.hypot(x, z));
    }
  }
  private drape() {
    this.each((i, _x, _z, r) => {
      const h = this.h[i];
      this.pos.setY(i, this.land[i] + h + 0.01);
      // Deep earth is dark and damp; turned earth is paler on top.
      const d = Math.max(0.26, Math.min(1.12, 0.42 + h * 9.5)) * (1 - this.wet * 0.45 * (1 - ease(r, 0.16, 0.34)));
      this.tone.setXYZW(i, d, d, d, 1 - ease(r, 0.3, HALF));
    });
    this.pos.needsUpdate = this.tone.needsUpdate = true;
    this.soil.geometry.computeVertexNormals();
  }
  /** Six seeds on the turned earth, in an arc you can reach. */
  private lay() {
    if (this.seeds.length) return;
    MOODS.forEach((m, i) => {
      const o = seed(m.id), a = i * 1.1, toward = V.copy(this.eyeSide).normalize(), flat = this.w.camera.aspect > 1, r = flat ? 0.2 - (i - 2.5) * 0.03 : i < 3 ? 0.3 : 0.45, across = flat ? (i - 2.5) * 0.15 - 0.02 : ((i % 3) - 1) * 0.175 - 0.055;
      // On the near side, where the light falls: two rows of three, or one row on a wide screen.
      const home = new THREE.Vector3().copy(toward).multiplyScalar(r).addScaledVector(W.set(toward.z, 0, -toward.x), across);
      home.y = heightAt(this.at.x + home.x, this.at.z + home.z) - this.at.y + SHAPE.hole(home.length()) + 0.03;
      o.position.copy(home).setY(home.y + 0.3);
      o.rotation.set(1.25, a + i, 0.2);
      this.seeds.push({ mood: m.id, o, home, k: -i * 0.13 });
      this.group.add(o);
    });
  }
  private lift(dt: number) {
    const calm = this.w.home.settings.motion === 'calm';
    for (const s of this.seeds) {
      const mine = this.mood === s.mood;
      s.k = Math.min(1, s.k + dt * 2.6);
      if (this.stage === 'seed' || (this.stage === 'words' && !mine)) {
        // They drop in one by one; once one is chosen, the rest go back in the pouch.
        const k = Math.max(0, s.k), y = s.home.y + 0.3 * (1 - k * k);
        s.o.position.lerp(V.set(s.home.x, y, s.home.z), Math.min(1, dt * 14));
        const size = this.stage === 'words' ? 0.0001 : 2.1;
        s.o.scale.setScalar(s.o.scale.x + (size - s.o.scale.x) * Math.min(1, dt * 7));
      } else if (this.stage === 'words' && mine) {
        s.o.scale.setScalar(s.o.scale.x + (3 - s.o.scale.x) * Math.min(1, dt * 5));
        if (this.falling < 0) {
          s.o.position.lerp(V.set(0, 0.19 + (calm ? 0 : Math.sin(this.t * 1.6) * 0.008), 0), Math.min(1, dt * 3.2));
          s.o.rotation.y += dt * 0.7;
          s.o.rotation.x += ((s.mood === 'hope' || s.mood === 'love' ? 0.35 : 1.2) - s.o.rotation.x) * Math.min(1, dt * 3);
        } else {
          this.falling += dt;
          s.o.position.y = Math.max(0.03, 0.19 - 2.4 * this.falling * this.falling);
          if (s.o.position.y <= 0.03) {
            this.falling = -1;
            this.w.audio.thud();
            buzz('firm');
            for (let i = 0; i < 6; i++) this.crumb(V.set(0, 0, 0));
            this.turn('cover');
          }
        }
      } else s.o.visible = mine && this.stage === 'cover';
    }
    const g = this.glow.material, own = this.seeds.find((s) => s.mood === this.mood);
    const lit = this.stage === 'words' ? 0.15 : this.stage === 'cover' ? 0.13 * (1 - this.done) : this.stage === 'press' ? 0.07 + 0.05 * Math.sin(this.t * 3.6) : this.stage === 'rise' ? 0.12 * Math.max(0, 1 - this.t / 5) : 0;
    g.opacity += (lit - g.opacity) * Math.min(1, dt * 4);
    if (own) this.glow.position.copy(own.o.position).setY(own.o.position.y + 0.02);
  }
  /** Out of the ground: a crack, a bent neck, two leaves. */
  private come(dt: number) {
    const k = ease(this.t, 0.9, 3.4), open = ease(this.t, 2.2, 4);
    this.sprout.scale.setScalar(Math.max(0.0001, k));
    this.sprout.position.y = SHAPE.pressed(0) - 0.03 * (1 - k);
    this.sprout.rotation.y = Math.atan2(this.eyeSide.x, this.eyeSide.z);
    this.sprout.rotation.z = (1 - open) * 0.5 + Math.sin(this.t * 1.7) * 0.03;
    this.leaves.forEach((l, i) => (l.rotation.z = (i ? -1 : 1) * (0.25 + open * 0.85)));
    if (k > 0 && k < 0.6 && Math.random() < dt * 9) this.crumb(V.set(0, 0, 0));
    // By now the real tree has taken over from the first leaves.
    if (this.t > 4.4 && this.t - dt <= 4.4) this.w.refresh();
    if (this.t > 4.6) this.sprout.scale.setScalar(Math.max(0.0001, 1 - (this.t - 4.6) / 1.4));
    if (this.t > 7.2) {
      const t = this.tree!;
      this.tree = null;
      this.stage = null;
      this.hands = null;
      this.sprout.scale.setScalar(0.0001);
      this.glow.material.opacity = 0;
      this.onStage(null);
      this.onGrown(t);
    }
  }
  /** While the first leaves are up the young tree is still out of sight. */
  get hides(): TreeSave | null {
    return this.tree && this.t < 4.4 ? this.tree : null;
  }
  private shoot() {
    const green = natural(new THREE.MeshLambertMaterial({ color: 0x86a84a, side: THREE.DoubleSide }), { key: 'shoot', translucent: 0.5 });
    const stem = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.03, 0), new THREE.Vector3(0.004, 0.03, 0.002), new THREE.Vector3(-0.003, 0.07, 0), new THREE.Vector3(0, 0.1, 0)]), 14, 0.0032, 7), green);
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.012, 0.014, 0.017, 0.038, 0, 0.056);
    s.bezierCurveTo(-0.017, 0.038, -0.012, 0.014, 0, 0);
    for (const k of [0, 1]) {
      const g = new THREE.ShapeGeometry(s, 12), p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setZ(i, -9 * p.getX(i) ** 2 + 5 * (p.getY(i) - 0.02) ** 2);
      g.computeVertexNormals();
      const l = new THREE.Group(), m = new THREE.Mesh(g, green);
      m.rotation.y = Math.PI / 2;
      l.add(m);
      l.position.y = 0.098;
      this.leaves[k] = l;
      this.sprout.add(l);
    }
    this.sprout.add(stem);
    this.sprout.traverse((o) => (o.castShadow = true));
  }
  private crumb(p: THREE.Vector3) {
    const i = (this.bitI = (this.bitI + 1) % 70), a = Math.random() * 6.28, v = 0.12 + Math.random() * 0.28;
    (this.bits.geometry.attributes.position as THREE.BufferAttribute).setXYZ(i, p.x + (Math.random() - 0.5) * 0.06, 0.07, p.z + (Math.random() - 0.5) * 0.06);
    this.bitV.set([Math.sin(a) * v, 0.35 + Math.random() * 0.5, Math.cos(a) * v], i * 3);
  }
  private crumbs(dt: number) {
    if (!this.group.visible) return;
    const p = this.bits.geometry.attributes.position as THREE.BufferAttribute, v = this.bitV;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > -50) {
      const r = Math.hypot(p.getX(i), p.getZ(i)), floor = r < HALF ? SHAPE.pressed(r) + 0.012 : 0;
      if (p.getY(i) <= floor && v[i * 3 + 1] < 0) continue;
      v[i * 3 + 1] -= dt * 6;
      p.setXYZ(i, p.getX(i) + v[i * 3] * dt, p.getY(i) + v[i * 3 + 1] * dt, p.getZ(i) + v[i * 3 + 2] * dt);
    }
    p.needsUpdate = true;
  }
  /** The camera leans in from beside your shoulder, so you see your own hands at work. */
  private frame() {
    const wide = this.w.camera.aspect > 1 ? 0.8 : 1, up = this.stage === 'rise' ? ease(this.t, 3, 6.5) : 0, far = this.stage === 'water' ? 1 : 0;
    this.back += (far - this.back) * 0.06;
    this.eyeSide.copy(this.side).multiplyScalar(0.62).addScaledVector(this.dir, -0.34);
    this.eye.copy(this.at).addScaledVector(this.eyeSide, wide * (1 + up * 1.7 + this.back * 0.75));
    this.eye.y += (0.92 + up * 0.35 + this.back * 0.28) * wide;
    this.look.copy(this.at).addScaledVector(this.dir, 0.1 + this.back * 0.16);
    this.look.y += 0.04 + up * 0.2 + this.back * 0.3;
  }
  private back = 0;
  /** After dark you set the lantern down beside you. */
  private lamp: THREE.Object3D | null = null;
  readonly flame = new THREE.Vector3();
  get lit() {
    return !!this.lamp?.visible && this.group.visible;
  }
  private light() {
    if (!this.lamp) {
      this.lamp = this.w.builds.prop('oillamp');
      this.lamp.scale.multiplyScalar(FIND.lamp.scale);
      this.group.add(this.lamp);
    }
    const p = V.copy(this.side).multiplyScalar(-0.42).addScaledVector(this.dir, -0.4), y = heightAt(this.at.x + p.x, this.at.z + p.z) - this.at.y;
    this.lamp.position.set(p.x, y, p.z);
    this.lamp.visible = this.w.env.day < 0.75;
    this.flame.copy(this.at).add(p).setY(this.at.y + y + 0.26);
  }
  readonly eyeSide = new THREE.Vector3(1, 0, 0);
  /** Your hands go where your finger goes. */
  private reach() {
    const f = this.finger, S = this.stage!, hand = (k: number, p: THREE.Vector3, y: number) => W.copy(this.at).add(p).addScaledVector(this.side, -k * 0.075).addScaledVector(this.dir, 0.05).setY(this.at.y + y).clone();
    if (S === 'water' || S === 'rise') {
      this.hands = null;
      return;
    }
    const y = S === 'press' && f ? 0.075 - this.done * 0.02 : f ? 0.09 : 0.13, p = f && S !== 'press' ? f : V.set(0, 0, 0).addScaledVector(this.dir, f ? 0 : 0.2);
    const go: [THREE.Vector3, THREE.Vector3] = [hand(1, p, y), hand(-1, p, y)];
    if (!this.hands) this.hands = go;
    else for (const k of [0, 1] as const) this.hands[k]!.lerp(go[k], 0.3);
  }
}
