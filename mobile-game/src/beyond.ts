// Everything out beyond the forest, standing where places.ts says: the falls,
// the farm, the stones and the rest, who lives there, and what you can do.

import * as THREE from 'three';
import { box, grain, line, log, type Parts } from './builds';
import { PAST, doorOpens, pagesRead } from './before';
import { PERSON, type PersonId } from './cast';
import type { LifeId } from './lives';
import { natural, U } from './env';
import { Beast, type BeastKind } from './farm';
import { buzz } from './native';
import type { Person } from './people';
import { CALLS, LETTERS, MOVES, PARCELS, PLACE, PLACES, POSTS, SECRET, SECRETS, gnomeAt, parcelOf, placeAt, type Parcel, type Place, type PlaceId, type Secret, type SecretId } from './places';
import type { BuildSave, TreeSave } from './state';
import { HAIL } from './talk';
import { CLIFF, LAKE, POOL, SPRING, heightAt, shore, yard, type Water } from './terrain';
import type { Action, World } from './world';

type V3 = [number, number, number];
/** The bank of a water on one side of it, with some room to the waterline. */
function bank(w: Water, a: number, room: number): [number, number] {
  let r = w.r * 0.7;
  while (r < w.r * 1.5 && shore(w.x + Math.cos(a) * r, w.z + Math.sin(a) * r) < room) r += 0.05;
  return [w.x + Math.cos(a) * r, w.z + Math.sin(a) * r];
}
const heading = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
const F = PLACE.falls, T = PLACE.tower, G = PLACE.farm, R = PLACE.stones, C = PLACE.camp, P = PLACE.springs, L = PLACE.lake, M = PLACE.tree;

// The bottle washes up exactly where the water ends.
[SECRET.bottle.x, SECRET.bottle.z] = bank(LAKE, -1.15, 0.45);

/** Where people meet to breathe together. */
export const LAKESIDE_FIRE = { x: -121, z: 5.6 };
/** Bare ground: [x, z, radius, strength]. */
export const YARDS: [number, number, number, number][] = [
  [C.x, C.z, 8, 0.75], [G.x - 6, G.z - 4, 9, 0.7], [T.x, T.z, 5.5, 0.6], [M.x, M.z, 5, 0.5], [P.x + 1, P.z + 1, 5, 0.4], [L.x, L.z, 4.5, 0.55], [F.x - 3, F.z + 4, 5, 0.5], [R.x, R.z, 3, 0.35],
  ...Array.from({ length: 19 }, (_, i): [number, number, number, number] => [CLIFF.x - 54 + i * 6, CLIFF.z - 1.6, 5.4, 0.9]), [CLIFF.x, CLIFF.z - 3, 6, 1],
  [LAKESIDE_FIRE.x, LAKESIDE_FIRE.z, 4.6, 0.55], [SECRET.cake.x, SECRET.cake.z, 2.6, 0.5], [SECRET.clock.x, SECRET.clock.z, 2, 0.5],
];

// ------------------------------------------------------------- what stands there
let next = -1;
const put = (kind: BuildSave['kind'], x: number, z: number, rot = 0): BuildSave => ({ id: next--, kind, x, z, rot, made: 0 });
const FIRE = put('fire', C.x, C.z, 0);
export const STANDING: BuildSave[] = [
  FIRE, put('tent', C.x - 9, C.z - 1, Math.PI / 2 - 0.1), put('tent', C.x + 8.6, C.z + 3.2, -Math.PI / 2 - 0.35), put('tent', C.x - 2.5, C.z + 9.5, Math.PI + 0.1), put('mat', C.x + 5.6, C.z - 4.6, 0.7), put('lantern', C.x - 5.4, C.z - 6, 0.6), put('lantern', C.x + 6.6, C.z + 7.6, 2.6),
  put('table', SECRET.chess.x, SECRET.chess.z, 0.3), put('basket', C.x - 5.6, C.z + 4.2, 1),
  put('lantern', G.x - 6.4, G.z - 8.6, -1.2), put('barrel', G.x - 0.1, G.z - 8.2), put('barrel', G.x - 0.7, G.z - 7.6, 1), put('bench', G.x - 0.6, G.z + 3.1, -Math.PI / 2),
  put('bench', F.x + 7.2, F.z - 1.4, heading(F.x + 7.2, F.z - 1.4, POOL.x, POOL.z - 3)), put('lantern', F.x - 6.6, F.z - 5.2, 1.2),
  put('bench', T.x - 4.4, T.z + 4.6, heading(0, 0, -1, 1)), put('lantern', T.x - 3.4, T.z - 2.8, -2), put('barrel', T.x + 3, T.z + 3.1),
  put('mat', R.x - 11.2, R.z - 3.5, 1.2), put('lantern', R.x - 9.6, R.z - 6.4, 0.9), put('tent', R.x - 12.6, R.z + 4.4, Math.PI / 2 + 0.3),
  put('bench', L.x + 2.4, L.z + 4.2, heading(L.x + 2.4, L.z + 4.2, LAKE.x, LAKE.z)), put('lantern', L.x - 3.4, L.z + 2.1, -1.4), put('barrel', L.x + 1.5, L.z - 3.4), put('tent', L.x + 5.4, L.z - 4.4, -Math.PI / 2),
  put('lantern', P.x + 4.6, P.z + 0.6, -2.4), put('bench', P.x + 5.2, P.z - 3.6, heading(P.x + 5.2, P.z - 3.6, SPRING.x, SPRING.z)), put('basket', P.x + 2.6, P.z - 2.2, 0.6),
  put('fire', LAKESIDE_FIRE.x, LAKESIDE_FIRE.z, 0.4), put('mat', M.x + 6.4, M.z + 6.6, -2.4), put('lantern', M.x + 3.2, M.z + 5.4, 0.8),
];
/** The very old tree. */
export const GRANDMOTHER: TreeSave = { id: -99007, mood: 'calm', note: '', planted: 0, x: M.x, z: M.z, rot: 0.9, growth: 2.1 };

// ------------------------------------------------------------------ the pier
const PIER = (() => {
  const a = Math.atan2(L.z - LAKE.z, L.x - LAKE.x), [x, z] = bank(LAKE, a, 1.6), n = Math.hypot(LAKE.x - x, LAKE.z - z);
  return { x, z, dx: (LAKE.x - x) / n, dz: (LAKE.z - z) / n, len: 13, half: 0.85, y: LAKE.level + 0.42 };
})();
const alongPier = (x: number, z: number) => {
  const dx = x - PIER.x, dz = z - PIER.z;
  return [dx * PIER.dx + dz * PIER.dz, -dx * PIER.dz + dz * PIER.dx];
};
const onPier = (u: number, v: number): [number, number] => [PIER.x + PIER.dx * u - PIER.dz * v, PIER.z + PIER.dz * u + PIER.dx * v];
export function pierAt(x: number, z: number): number | null {
  const [u, v] = alongPier(x, z);
  return u > -0.2 && u < PIER.len && Math.abs(v) < PIER.half ? PIER.y : null;
}
const DECK = 8.4, TOP = yard('tower') + DECK;

// -------------------------------------------------------------- who lives there
interface Folk { id: LifeId; place: PlaceId; x: number; z: number; face: number; pose: Person['pose']; top: number; lift?: number; /** Sits at the camp fire, on this log. */ log?: number }
const legs = (k: number): [number, number] => [C.x + Math.sin(k) * 2.2, C.z + Math.cos(k) * 2.2];
/** The three who are here now, where they are when they are not with you. */
const FOLK: Folk[] = [
  { id: 'elin', place: 'camp', x: legs(2.1)[0], z: legs(2.1)[1], face: 2.1 + Math.PI, pose: 'sit', top: 0.41, log: 1 },
  { id: 'arthur', place: 'farm', x: G.x - 4.6, z: G.z - 1.2, face: heading(0, 0, -1, 0.1), pose: 'stand', top: 0.5 },
  { id: 'noor', place: 'tower', x: T.x - 3, z: T.z + 3.1, face: heading(0, 0, -1, 0.7), pose: 'stand', top: 0.5 },
];
/** And where the nine who were here before left something to read: on an old stump, a little out of the way. */
export const LEFT: { id: PersonId; x: number; z: number }[] = (() => {
  const [mx, mz] = bank(SPRING, 0.62, 1.7), at = (k: number, d: number): [number, number] => [C.x + Math.sin(k) * d, C.z + Math.cos(k) * d], [jx, jz] = at(1.45, 4.6), [tx, tz] = at(-1.35, 4.5);
  return [
    { id: 'anton', x: F.x - 5.6, z: F.z - 0.9 }, { id: 'ingrid', x: T.x - 1.4, z: T.z + 5.2 }, { id: 'walt', x: G.x - 7, z: G.z + 1.8 }, { id: 'soraya', x: R.x - 9.6, z: R.z - 4.8 },
    { id: 'jonah', x: jx, z: jz }, { id: 'talia', x: tx, z: tz }, { id: 'maud', x: mx, z: mz }, { id: 'idris', x: L.x + 1.2, z: L.z + 2.6 }, { id: 'mei', x: M.x + 2.9, z: M.z + 3.6 },
  ];
})();
const STONES = Array.from({ length: 7 }, (_, i) => {
  const a = (i / 7) * Math.PI * 2 + 0.35;
  return { x: R.x + Math.cos(a) * 7, z: R.z + Math.sin(a) * 7, a };
});
/** The tune the stones know, as stones to touch. */
export const TUNE = [0, 2, 4, 3, 5];
const SWING = { x: M.x + 4.6, z: M.z - 1.4, face: 1.9 };
const HAY = { x: G.x + 9.6, z: G.z - 6.2 };
const BARN = { x: G.x + 6.5, z: G.z - 4, rot: -Math.PI / 2, w: 4.3, d: 5.4, h: 3.1 };
const PADDOCK = { x: G.x - 1.5, z: G.z + 12.5, w: 9.5, d: 6 };

interface Site { place: Place; root: THREE.Group; state: 'none' | 'loading' | 'ready'; walls: [number, number, number][] }
interface Leaf { id: PersonId; x: number; z: number; o: THREE.Group; book: THREE.Object3D; halo: THREE.Sprite; parcel: THREE.Object3D | null }
interface Local { f: Folk; p: Person | null; coming: boolean; greeted: boolean; wait: number }

export class Beyond {
  readonly group = new THREE.Group();
  readonly locals: Local[] = FOLK.map((f) => ({ f, p: null, coming: false, greeted: false, wait: 0 }));
  readonly leaves: Leaf[] = [];
  readonly beasts: Beast[] = [];
  /** Standing on the watchtower. */
  up = false;
  /** Where the needle points, once a place is chosen on the map. */
  goal: PlaceId | 'home' | null = null;
  /** The dog is at your heel. */
  withDog = false;
  private w: World;
  private sites: Site[];
  private things = new Map<SecretId, { o: THREE.Object3D | null; coming: boolean }>();
  private glow: number[] = STONES.map(() => 0);
  private stoneGlow = STONES.map(() => ({ value: 0 }));
  private played: number[] = [];
  private show = 0;
  private queue: { t: number; f: () => void }[] = [];
  private flying: { o: THREE.Object3D; f: (dt: number) => boolean }[] = [];
  private dog: Beast | null = null;
  private deer: { root: THREE.Object3D; mixer: THREE.AnimationMixer; play: (n: string) => void; on: { value: number } } | null = null;
  private deerIn = 0;
  private wind: { t: number; o: THREE.Object3D } | null = null;
  private halo: THREE.Texture;
  private sounds = 4;
  private ringIn = 6;
  private swung = 0;
  private seat: THREE.Group | null = null;
  private flakes: THREE.Points;
  private flakeOn = { value: 0 };
  private here: Place | null = null;
  private tick = 0;
  private carried: Parcel | null = null;
  private swayed = 0;

  constructor(w: World, halo: THREE.Texture) {
    this.w = w;
    this.halo = halo;
    this.sites = PLACES.map((place) => ({ place, root: new THREE.Group(), state: 'none', walls: [] }));
    for (const s of this.sites) this.group.add(s.root);
    // Sparks that rise when the stones have heard their tune, or in the dancing ring.
    const g = new THREE.BufferGeometry(), n = 220;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aS', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, Math.random), 4));
    this.flakes = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uAt: { value: new THREE.Vector3() }, uR: { value: 7 }, uOn: this.flakeOn, uPx: w.builds.px },
      vertexShader: 'attribute vec4 aS; uniform vec3 uAt; uniform float uTime, uR, uOn, uPx; varying float vA; void main() { float l = fract(uTime * (.05 + aS.w * .06) + aS.x); float a = aS.y * 6.283 + uTime * (.1 + aS.z * .25); vec3 p = uAt + vec3(cos(a) * uR * (.25 + aS.z), .1 + l * (3. + aS.w * 6.), sin(a) * uR * (.25 + aS.z)); vA = sin(l * 3.1416) * uOn * (.5 + .5 * sin(uTime * 3. + aS.w * 40.)); vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = min(.07 * uPx / max(-q.z, .5), 60.); }',
      fragmentShader: 'varying float vA; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .82, .46) * pow(max(1. - d, 0.), 2.2) * vA * 1.6, 1.); }',
    }));
    this.flakes.frustumCulled = false;
    this.flakes.visible = false;
    this.flakes.layers.set(1);
    this.group.add(this.flakes);
  }
  private get home() {
    return this.w.home;
  }

  // ------------------------------------------------------------------ building
  /** The nearer half of the land's signs and everything small; places come as you near them. */
  start() {
    const w = this.w;
    for (const p of POSTS) {
      const o: Parts = {};
      log(o, [0, -0.4, 0], [0, 2.05, 0], 0.06);
      o.plank = [box(1.24, 0.25, 0.045, 0.1, 1.72, 0.07, 0, 0.5)];
      const g = w.builds.assemble(o), cv = document.createElement('canvas'), c = cv.getContext('2d')!;
      cv.width = 512;
      cv.height = 96;
      c.font = "600 60px 'Cormorant Garamond', Georgia, serif";
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = 'rgba(38,22,10,.92)';
      c.fillText(p.to.name.replace(/^The /, ''), 256, 52, 480);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      for (const s of [1, -1]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.214), natural(new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false }), { key: 'sign' }));
        m.position.set(0.1, 1.72, 0.07 + s * 0.0245);
        m.rotation.y = s > 0 ? 0 : Math.PI;
        g.add(m);
      }
      g.position.set(p.x, heightAt(p.x, p.z), p.z);
      // Face whoever walks out from home, the board pointing along the trail.
      g.rotation.y = p.yaw + Math.PI + 0.35;
      this.group.add(g);
    }
    if (this.home.dog === 1) this.home.dog = 0; // still out there, until he is home
  }
  private add(s: Site, name: string, x: number, z: number, y = 0, yaw = 0, k = 1) {
    const o = this.w.builds.prop(name);
    o.position.set(x, heightAt(x, z) + y, z);
    o.rotation.y = yaw;
    o.scale.multiplyScalar(k);
    s.root.add(o);
    return o;
  }
  private made(s: Site, p: Parts, x: number, y: number, z: number, yaw = 0) {
    const g = this.w.builds.assemble(p);
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    s.root.add(g);
    return g;
  }
  private rocks = 'float mo = smoothstep(.35, .85, vWN.y + (nNoise(vWP.xz * 1.3 + vWP.y) - .5) * .7); diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.62, .64, .62), vec3(.05, .075, .02) * (.7 + .8 * nNoise(vWP.xz * 9.)), mo * .85);';
  private async raise(s: Site) {
    s.state = 'loading';
    try {
      await { falls: this.falls, tower: this.tower, farm: this.farm, stones: this.stones, camp: this.camp, springs: this.springs, lake: this.lake, tree: this.tree }[s.place.id].call(this, s);
      s.state = 'ready';
      s.root.updateMatrixWorld(true);
      this.w.restock();
    } catch (e) {
      console.warn('place unavailable', s.place.id, e);
      s.root.clear();
      s.walls.length = 0;
      window.setTimeout(() => (s.state = 'none'), 20000);
    }
  }
  private stump(s: Site, x: number, z: number, h = 0.42, r = 0.21) {
    const o: Parts = {};
    log(o, [0, -0.2, 0], [0, h, 0], r);
    this.made(s, o, x, heightAt(x, z), z, x * 3);
  }

  private async falls(s: Site) {
    const b = this.w.builds, y = yard('falls');
    await Promise.all([b.scan('cliff', this.rocks), b.scan('boulder', this.rocks)]);
    const rock = (n: string, x: number, ry: number, z: number, yaw: number, k: V3, tilt = 0) => {
      const o = b.prop(n);
      o.position.set(x, ry, z);
      o.rotation.set(tilt, yaw, 0, 'YXZ');
      o.scale.set(...k);
      s.root.add(o);
    };
    rock('cliff', CLIFF.x - 17.6, y - 0.9, CLIFF.z - 3.7, 0.04, [1.3, 1.75, 1.15]);
    rock('cliff', CLIFF.x + 17.4, y - 0.9, CLIFF.z - 3.9, Math.PI - 0.05, [1.3, 1.78, 1.15]);
    rock('cliff', CLIFF.x - 38, y - 2, CLIFF.z - 6.5, 0.3, [1.2, 1.5, 1.1]);
    rock('cliff', CLIFF.x + 39, y - 2, CLIFF.z - 6.5, Math.PI - 0.3, [1.2, 1.5, 1.1]);
    // The lip the water comes over, which roofs the room behind it.
    rock('cliff', CLIFF.x, y + 4.7, CLIFF.z - 4.6, 0.02, [0.86, 0.96, 1.2]);
    for (const [dx, k, a] of [[-3.1, 3, 0.4], [3.2, 3.4, 2.2], [-5.4, 2.6, 1.6], [5.9, 2.8, 0.9]] as const) rock('boulder', CLIFF.x + dx, y + CLIFF.h - 1.25, CLIFF.z - 0.7 - (a % 1), a, [k, k * 0.95, k]);
    for (const [x, z, k, a] of [[-6.4, -4.4, 1.5, 0.4], [6.6, -5.2, 1.7, 2.2], [-8.4, -9.6, 2.2, 1.1], [8.9, -9.8, 2.4, 0.2], [-4.6, -13.4, 1.5, 2.8], [4.9, -13.2, 1.6, 0.9], [-11, -6, 1.2, 2]] as const) {
      const X0 = F.x + x, Z0 = F.z + z;
      rock('boulder', X0, heightAt(X0, Z0) - 0.22 * k, Z0, a, [k, k * 1.35, k]);
      if (Math.abs(x) > 5.5) s.walls.push([X0, Z0, k * 0.5]);
    }
    // The water: a sheet that slides to the lip, bends, and comes down in ropes.
    const sheet = (wide: number, off: number, speed: number, thick: number) => {
      const g = new THREE.PlaneGeometry(1, 1, 14, 44), p = g.attributes.position, uv = g.attributes.uv, top = y + CLIFF.h + 0.2, low = POOL.level - 0.1, z0 = CLIFF.z + 0.35 + off;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i), t = 1 - uv.getY(i), fall = Math.max(0, (t - 0.2) / 0.8), w = wide * (0.78 + 0.3 * fall + 0.05 * Math.sin(u * 17 + t * 5));
        const Y1 = t < 0.2 ? top - 0.35 * (t / 0.2) ** 2 : top - 0.35 - (top - 0.35 - low) * fall ** 1.35;
        const Z1 = t < 0.2 ? z0 - 6 + 5.6 * (t / 0.2) : z0 - 0.4 + 1.5 * fall ** 0.6 + Math.sin(u * 9 + off * 7) * 0.13;
        p.setXYZ(i, CLIFF.x + u * w, Y1, Z1);
        uv.setXY(i, u * wide, t < 0.2 ? t * 6 : 1.2 + fall ** 0.7 * 9);
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uSpeed: { value: speed }, uThick: { value: thick }, uSeed: { value: off * 31 }, uWide: { value: wide } },
        vertexShader: 'varying vec2 vU; varying vec3 vW; void main() { vU = uv; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float uTime, uSpeed, uThick, uSeed, uWide; uniform vec3 uSky, uSunColor, uSunDir, uFogColor; varying vec2 vU; varying vec3 vW;
          float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
          float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
          void main() { vec2 p = vec2(vU.x + (n(vec2(vU.x * 1.4, vU.y * .35)) - .5) * .5, vU.y - uTime * uSpeed);
            float s = n(vec2(p.x * 2.6 + uSeed, p.y * .5)) * .5 + n(vec2(p.x * 8.5, p.y * 1.15 + uSeed)) * .32 + n(vec2(p.x * 24., p.y * 2.6)) * .18;
            float low = smoothstep(1.5, 10., vU.y), e = smoothstep(.5, .34, abs(vU.x / uWide + (n(vec2(vU.y * .9, uSeed + uTime * .4)) - .5) * .12));
            float a = smoothstep(.62 - uThick, .92 - uThick * .6, s + low * .12) * e * smoothstep(0., 1.4, vU.y);
            vec3 c = (uSky * 1.25 + uSunColor * (.12 + .34 * max(uSunDir.y, 0.))) * mix(vec3(.62, .74, .76), vec3(.96, .99, 1.), smoothstep(.4, .8, s));
            gl_FragColor = vec4(c, a * .93); }`,
      }));
      m.frustumCulled = false;
      m.renderOrder = 3;
      m.layers.enable(1);
      s.root.add(m);
    };
    sheet(4.6, 0, 1.9, 0.34);
    sheet(3.7, 0.28, 2.35, 0.2);
    // Where it lands: foam on the pool and a slow breath of mist.
    const foam = new THREE.Mesh(new THREE.CircleGeometry(4.3, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...U },
      vertexShader: 'varying vec3 vW; varying vec2 vP; void main() { vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uTime; uniform vec3 uSky, uSunColor, uSunDir; varying vec3 vW; varying vec2 vP;
        float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() { float d = length(vP * vec2(.75, 1.1)); vec2 dir = vP / max(d, .1); float t = uTime;
          float f = n(vP * 2.4 - dir * t * .9) * .55 + n(vP * 6. - dir * t * 1.5) * .45;
          float a = smoothstep(.42 + d * .13, .8 + d * .1, f + .32 * smoothstep(1.6, 0., d)) * smoothstep(4.2, 1.5, d);
          gl_FragColor = vec4((uSky * 1.2 + uSunColor * .3 * max(uSunDir.y, 0.)), a * .85); }`,
    }));
    foam.position.set(CLIFF.x, POOL.level + 0.03, CLIFF.z + 2.3);
    foam.renderOrder = 3;
    s.root.add(foam);
    for (const x of [-1.6, 0, 1.6]) s.root.add(b.puffs(9, new THREE.Vector3(CLIFF.x + x, POOL.level + 0.1, CLIFF.z + 2.2), { value: 1.7 }, 1));
    // A lamp somebody left burning in the room behind.
    this.add(s, 'lantern', CLIFF.x + 2.9, CLIFF.z - 5.2, 0, 1, 1);
    this.halos(s, CLIFF.x + 2.9, y + 0.35, CLIFF.z - 5.2, 1.5, true);
    this.stump(s, F.x - 6.2, F.z - 1.8);
  }
  /** A soft light round a lamp. */
  private halos(s: Site, x: number, y: number, z: number, size: number, always = false) {
    if (size > 1 && size < 3) this.w.builds.lanterns.push(new THREE.Vector3(x, y + 0.3, z));
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, color: 0xffa850, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0.5 }));
    h.position.set(x, y, z);
    h.scale.setScalar(size);
    h.layers.set(1);
    h.userData.night = !always;
    s.root.add(h);
    return h;
  }

  private async tower(s: Site) {
    const o: Parts = { plank: [] }, y = yard('tower'), W = 1.9;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      log(o, [a * 2.5, -0.5, b * 2.5], [a * 1.85, DECK + 0.05, b * 1.85], 0.14);
      log(o, [a * 1.85, DECK, b * 1.85], [a * 1.85, DECK + 2.85, b * 1.85], 0.075);
      s.walls.push([T.x + a * 2.45, T.z + b * 2.45, 0.2]);
    }
    for (const [h, q] of [[0.4, 2.42], [4.1, 2.18], [DECK - 0.1, 1.86]]) for (const k of [-1, 1]) {
      log(o, [-q, h, k * q], [q, h, k * q], 0.075);
      log(o, [k * q, h, -q], [k * q, h, q], 0.075);
    }
    for (const k of [-1, 1]) {
      log(o, [-2.4, 0.5, k * 2.4], [2.17, 4.1, k * 2.17], 0.055);
      log(o, [2.17, 4.2, k * 2.17], [-1.88, DECK - 0.1, k * 1.88], 0.055);
      log(o, [k * 2.4, 0.5, 2.4], [k * 2.17, 4.1, -2.17], 0.055);
      for (const h of [0.55, 1.02]) {
        log(o, [-W, DECK + h, k * W], [W, DECK + h, k * W], 0.045);
        if (k < 0 || h > 1) log(o, [k * W, DECK + h, -W], [k * W, DECK + h, W], 0.045);
        else for (const e of [-1, 1]) log(o, [W, DECK + h, e * W], [W, DECK + h, e * 0.5], 0.045);
      }
    }
    for (let i = 0; i < 17; i++) o.plank!.push(box(4.05, 0.05, 0.225, 0, DECK + 0.0, -1.92 + i * 0.24, 0, 0.5));
    // A steep stair up the east side.
    for (const k of [-0.36, 0.36]) log(o, [4.35, -0.15, k], [1.95, DECK + 0.05, k], 0.06);
    for (let i = 1; i < 27; i++) o.plank!.push(box(0.17, 0.035, 0.72, 4.35 - (2.4 * i) / 27, (DECK * i) / 27, 0, 2, 0.5));
    // A little roof against the rain.
    o.thatch = [];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.BufferGeometry(), e = 2.75;
      g.setAttribute('position', new THREE.Float32BufferAttribute([-e, 0, e, e, 0, e, 0, 1.75, 0, e, -0.14, e, -e, -0.14, e, 0, 1.6, 0], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 3, 0, 1.5, 2, 3, 0, 0, 0, 1.5, 2], 2));
      g.computeVertexNormals();
      o.thatch.push(g.rotateY((i * Math.PI) / 2).translate(0, DECK + 2.75, 0));
    }
    this.made(s, o, T.x, y, T.z);
    const l = this.add(s, 'lantern', T.x - 1.45, T.z - 1.45);
    l.position.y = TOP + 0.03;
    this.halos(s, T.x - 1.45, TOP + 0.25, T.z - 1.45, 2.4);
    this.add(s, 'can', T.x + 2.2, T.z - 3.4, 0, 1);
  }

  private async farm(s: Site) {
    const b = this.w.builds, y = yard('farm'), { w: W, d: D, h: H } = BARN, o: Parts = { plank: [], thatch: [] };
    await Promise.all(['bucket', 'ladder', 'crate', 'wheel', 'axe'].map((n) => b.scan(n)));
    // Board walls, a wide door toward the yard, and timbers you can see from inside.
    const board = (x0: number, z0: number, x1: number, z1: number, h: number, y0 = 0) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 0.27);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, j = Math.sin(i * 7.3 + x0) * 0.014, side = z0 === z1;
        o.plank!.push(box(side ? len / n - 0.012 : 0.05, h + j * 3, side ? 0.05 : len / n - 0.012, x0 + (x1 - x0) * t + (side ? 0 : j), y0 + h / 2, z0 + (z1 - z0) * t + (side ? j : 0), 1, 0.5));
      }
    };
    const door = 1.75, rise = 2.5;
    board(-W, -D, W, -D, H);
    board(-W, -D, -W, D, H);
    board(W, -D, W, D, H);
    board(-W, D, -door, D, H);
    board(door, D, W, D, H);
    for (const z of [-D, D]) for (let i = 0; i < 32; i++) {
      const x = -W + ((i + 0.5) / 32) * W * 2, h = rise * (1 - Math.abs(x) / W);
      if (h > 0.05) o.plank!.push(box(0.258, h, 0.05, x, H + h / 2, z, 1, 0.5));
    }
    o.thatch!.push(grain(new THREE.CylinderGeometry(0.3, 0.34, D * 2 + 1.16, 12), 0, 0.55).rotateX(Math.PI / 2).scale(1, 0.62, 1).translate(0, H + rise + 0.14, 0));
    const ang = Math.atan2(rise, W), slope = Math.hypot(rise, W) + 0.7;
    for (const k of [-1, 1]) {
      const lay = (g: THREE.BufferGeometry, lift: number) => g.translate((k * slope) / 2, lift, 0).rotateZ(-k * ang).translate(0, H + rise + 0.06, 0);
      o.thatch!.push(lay(grain(new THREE.BoxGeometry(slope, 0.22, D * 2 + 1.1), 0, 0.55), 0.13));
      o.plank!.push(lay(grain(new THREE.BoxGeometry(slope - 0.1, 0.05, D * 2 + 1), 0, 0.5), 0));
      for (const z of [-D, -D / 3, D / 3, D]) {
        log(o, [k * (W - 0.08), -0.3, z * 0.985], [k * (W - 0.08), H + 0.1, z * 0.985], 0.11);
        log(o, [k * (W + 0.1), H, z * 0.98], [0, H + rise, z * 0.98], 0.075);
        if (k > 0) log(o, [-W, H, z * 0.98], [W, H, z * 0.98], 0.09);
      }
      // Doors folded back against the wall.
      o.plank!.push(grain(new THREE.BoxGeometry(1.7, 2.75, 0.07), 1, 0.5).translate(k * 0.85, 1.42, 0).rotateY(k * 0.2).translate(k * (door + 0.03), 0, D + 0.12));
      o.plank!.push(grain(new THREE.BoxGeometry(1.95, 0.14, 0.05), 0, 0.5).rotateZ(k * 0.95).translate(k * 0.85, 1.42, 0.06).rotateY(k * 0.2).translate(k * (door + 0.03), 0, D + 0.12));
    }
    o.plank!.push(box(door * 2 + 0.3, 0.22, 0.12, 0, H - 0.1, D + 0.03, 0, 0.5));
    // Bales, a loose heap to lie in, and straw trodden over the floor.
    const bale = (x: number, by: number, z: number, a: number) => {
      const g = grain(new THREE.BoxGeometry(1.05, 0.44, 0.5, 6, 3, 3), 0, 0.9), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + Math.sin(p.getY(i) * 40 + i) * 0.012), p.getY(i) + Math.sin(p.getX(i) * 11 + p.getZ(i) * 9 + x) * 0.014, p.getZ(i) * (1 + Math.cos(p.getX(i) * 13) * 0.03));
      g.computeVertexNormals();
      o.thatch!.push(g.rotateY(a).translate(x, by + 0.22, z));
      (o.rope ??= []).push(...[-0.24, 0.24].map((q) => new THREE.TorusGeometry(0.33, 0.006, 4, 16).scale(1.04, 0.7, 1).rotateY(Math.PI / 2).translate(q, 0, 0).rotateY(a).translate(x, by + 0.22, z)));
    };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3 - (i > 2 ? 1 : 0) - (i === 0 ? 1 : 0); j++) bale(3.4, j * 0.44, -4.7 + i * 1.1, Math.PI / 2 + Math.sin(i * 3 + j) * 0.05);
    for (const [x, z, a] of [[2.3, -4.8, 0.2], [2.35, -3.9, -0.1], [-3.4, 3.9, 1.5], [-3.3, 2.8, 1.65]]) bale(x, 0, z, a);
    bale(-3.35, 0.44, 3.4, 1.55);
    const heap = (r: number, h: number, x: number, z: number, seed: number, crown = 1.5) => {
      const g = grain(new THREE.SphereGeometry(1, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.8), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const X1 = p.getX(i), Z1 = p.getZ(i), a = Math.atan2(Z1, X1), k = 1 + 0.12 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 7 + seed * 2);
        p.setXYZ(i, X1 * r * k, Math.pow(Math.max(0, p.getY(i)), crown) * h * (1 + 0.12 * Math.sin(X1 * 9 + Z1 * 7)), Z1 * r * k * 0.85);
        g.attributes.uv.setXY(i, X1 * r * 0.55, Z1 * r * 0.55);
      }
      g.computeVertexNormals();
      o.thatch!.push(g.translate(x, 0.005, z));
    };
    heap(1.95, 0.54, -2.15, -3.1, 1, 0.6);
    heap(1.1, 0.4, -0.6, -4.1, 4);
    heap(3.1, 0.035, 0.6, 0.4, 2);
    heap(2.2, 0.03, 0.2, 4.6, 5);
    this.made(s, o, BARN.x, y, BARN.z, BARN.rot);
    const c = Math.cos(BARN.rot), sn = Math.sin(BARN.rot), at = (a: number, q: number): [number, number] => [BARN.x + a * c + q * sn, BARN.z - a * sn + q * c];
    [HAY.x, HAY.z] = at(-2.15, -3.1);
    const wall = (a: number, q: number, r: number) => s.walls.push([...at(a, q), r]);
    for (let a = -W; a <= W; a += 0.36) {
      wall(a, -D, 0.2);
      if (Math.abs(a) > door - 0.05) wall(a, D, 0.2);
    }
    for (let q = -D; q <= D; q += 0.36) for (const a of [-W, W]) wall(a, q, 0.2);
    for (let q = -4.7; q < -1; q += 0.7) wall(3.4, q, 0.55);
    wall(-3.4, 3.4, 0.7);
    const inside = (n: string, a: number, q: number, h: number, yaw: number, k = 1) => this.add(s, n, ...at(a, q), h, yaw, k);
    inside('ladder', 2.6, 2.4, 0, 0.7, 1.35);
    inside('wheel', 1.1, -4.4, 0, 1.9);
    inside('crate', 3.3, 4.3, 0, 0.1);
    inside('lantern', 3.3, 4.3, 0.35, 0.8, 0.9);
    this.halos(s, ...([at(3.3, 4.3)[0], y + 0.6, at(3.3, 4.3)[1]] as V3), 1.8);
    const axe = this.add(s, 'axe', G.x - 2.2, G.z - 8.9, 0.34, 0.4);
    axe.rotation.z = Math.PI + 0.42;
    this.stump(s, G.x - 2.2, G.z - 9, 0.36, 0.27);
    this.add(s, 'bucket', G.x - 7.6, G.z + 3.6, 0, 0.6, 0.8);
    // The paddock: posts, two rails, and the gate he never shuts.
    const f: Parts = {}, K = PADDOCK, ring: [number, number][] = [];
    for (let i = 0; i <= 8; i++) ring.push([-K.w + (i * K.w) / 4, -K.d]);
    for (let i = 1; i <= 5; i++) ring.push([K.w, -K.d + (i * K.d * 2) / 5]);
    for (let i = 1; i <= 8; i++) ring.push([K.w - (i * K.w) / 4, K.d]);
    for (let i = 1; i < 5; i++) ring.push([-K.w, K.d - (i * K.d * 2) / 5]);
    ring.forEach(([a, q], i) => {
      const [a2, q2] = ring[(i + 1) % ring.length], h = heightAt(K.x + a, K.z + q) - y, h2 = heightAt(K.x + a2, K.z + q2) - y;
      log(f, [a, h - 0.3, q], [a, h + 1.12, q], 0.055);
      if (i === 3) return; // the gate, wide open
      log(f, [a, h + 0.95, q], [a2, h2 + 0.95 + Math.sin(i * 5) * 0.03, q2], 0.036);
      log(f, [a, h + 0.5, q], [a2, h2 + 0.5 + Math.cos(i * 4) * 0.03, q2], 0.036);
      for (let t = 0; t < 1; t += 0.2) s.walls.push([K.x + a + (a2 - a) * t, K.z + q + (q2 - q) * t, 0.16]);
    });
    this.made(s, f, K.x, y, K.z);
    const field = { x: K.x + 0.5, z: K.z + 0.6, r: 7.4, ok: (x: number, z: number) => Math.abs(x - K.x) < K.w - 1.7 && Math.abs(z - K.z) < K.d - 1.5 }, run = { x: G.x - 9, z: G.z - 2.5, r: 5 };
    await this.stock(s, [['horse', field], ['sheep', field], ['sheep', field], ['sheep', field], ['donkey', field], ['hen', run], ['hen', run], ['hen', run], ['whitehen', run], ['rooster', run]]);
  }
  private async stock(s: Site, list: [BeastKind, { x: number; z: number; r: number }][], swim = false) {
    const all = await Promise.all(list.map(([k, home]) => Beast.make(k, home)));
    for (const b of all) {
      b.swim = swim;
      b.root.userData.site = s.place.id;
      this.beasts.push(b);
      s.root.add(b.root);
    }
  }

  private async stones(s: Site) {
    const b = this.w.builds;
    await b.scan('boulder', this.rocks);
    STONES.forEach((q, i) => {
      const o = b.prop('boulder'), y = heightAt(q.x, q.z), tall = 1.75 + ((i * 37) % 10) * 0.05, on = this.stoneGlow[i];
      // Stood on end, a third of it in the ground, leaning a little.
      const g = new THREE.Group();
      o.rotation.set(0, 0, Math.PI / 2 + (i % 2 ? 0.08 : -0.07));
      o.scale.set(tall, tall * 1.05, tall * 1.15);
      o.position.set(tall * 0.3, tall * 0.42, 0);
      g.add(o);
      g.position.set(q.x, y - 0.1, q.z);
      g.rotation.y = -q.a + (i % 3) * 0.5;
      s.root.add(g);
      // Runs of light in the grain, that wake when it sings.
      o.traverse((m) => {
        const me = m as THREE.Mesh;
        if (!me.isMesh) return;
        const old = me.material as THREE.MeshLambertMaterial;
        me.material = natural(new THREE.MeshLambertMaterial({ map: old.map, normalMap: old.normalMap }), {
          key: 'singing', uniforms: { uSing: on }, fragmentHead: 'uniform float uSing;', color: this.rocks,
          light: 'outgoingLight += vec3(1., .72, .34) * uSing * (.05 + pow(max(0., 1. - abs(nNoise(vec2(vWP.x * .8 + vWP.z * .6, vWP.y) * 2.1 + nNoise(vWP.zy * 1.3) * 1.6) - .5) * 11.), 2.) * 1.6 * smoothstep(2.6, .2, abs(vWP.y - 1.)));',
        });
      });
      s.walls.push([q.x, q.z, 0.62]);
    });
    this.add(s, 'oillamp', R.x - 10.2, R.z - 2.2, 0, 0.6, 0.38);
  }

  private async camp(s: Site) {
    const o: Parts = { rope: [] }, y = yard('camp'), poles: [number, number, number][] = Array.from({ length: 6 }, (_, i) => [Math.cos(i * 1.047 + 0.4) * 7.2, 3 + (i % 2) * 0.3, Math.sin(i * 1.047 + 0.4) * 7.2]), bulbs: THREE.Vector3[] = [];
    for (const [i, [x, h, z]] of poles.entries()) {
      log(o, [x, -0.4, z], [x * 1.02, h + 0.06, z * 1.02], 0.05);
      s.walls.push([C.x + x, C.z + z, 0.08]);
      const [x2, h2, z2] = poles[(i + 1) % 6];
      let was: V3 | null = null;
      for (let k = 0; k <= 14; k++) {
        const t = k / 14, p: V3 = [x * 1.02 + (x2 - x) * 1.02 * t, h + (h2 - h) * t - Math.sin(t * Math.PI) * 0.62, z * 1.02 + (z2 - z) * 1.02 * t];
        if (was) o.rope!.push(line(was, p));
        if (k % 2 === 1) bulbs.push(new THREE.Vector3(p[0], p[1] - 0.07, p[2]));
        was = p;
      }
    }
    const g = this.made(s, o, C.x, y, C.z);
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.034, 10, 8), new THREE.ShaderMaterial({
      uniforms: { uNight: U.uNight }, vertexShader: 'varying float vK; void main() { vK = .8 + .2 * sin(instanceMatrix[3].x * 9.); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uNight; varying float vK; void main() { gl_FragColor = vec4(mix(vec3(.42, .36, .26), vec3(3.4, 1.75, .62) * vK, smoothstep(.05, .6, uNight)), 1.); }',
    }), bulbs.length);
    bulbs.forEach((p, i) => m.setMatrixAt(i, new THREE.Matrix4().setPosition(p)));
    m.frustumCulled = false;
    g.add(m);
    for (const p of bulbs) this.halos(s, C.x + p.x, y + p.y, C.z + p.z, 0.62);
    const t = this.halos(s, C.x, y + 2.4, C.z, 9);
    t.material.opacity = 0.16;
    this.add(s, 'pot', C.x + 1.5, C.z + 1.3, 0, 0.4);
    this.add(s, 'hatchet', C.x - 4.4, C.z + 5.4, 0, 0.3);
    this.add(s, 'can', C.x + 7, C.z - 1.2, 0, 2);
  }

  private async springs(s: Site) {
    const b = this.w.builds;
    await Promise.all([b.scan('boulder', this.rocks), b.scan('bucket')]);
    for (let i = 0; i < 9; i++) {
      const a = 1.3 + i * 0.52, [x, z] = bank(SPRING, a, 0.75 + (i % 3) * 0.3), k = 0.75 + ((i * 5) % 4) * 0.22, o = b.prop('boulder');
      o.position.set(x, heightAt(x, z) - 0.16 * k, z);
      o.rotation.set(0, a * 2.1, 0);
      o.scale.set(k, k * 1.25, k);
      s.root.add(o);
      s.walls.push([x, z, k * 0.45]);
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05, r = i ? 2.4 : 0.4;
      s.root.add(b.puffs(8, new THREE.Vector3(SPRING.x + Math.cos(a) * r, SPRING.level, SPRING.z + Math.sin(a) * r), { value: 1.15 }, 1));
    }
    this.add(s, 'bucket', P.x + 1.7, P.z + 3.6, 0, 1, 0.62);
    this.add(s, 'pillows', P.x + 5.1, P.z - 3.5, 0.48, heading(P.x + 5.2, P.z - 3.6, SPRING.x, SPRING.z), 0.5);
  }

  private async lake(s: Site) {
    const o: Parts = { plank: [] }, W = PIER.half;
    for (let i = 0; i < 58; i++) o.plank!.push(box(W * 2 + ((i * 7) % 5) * 0.02, 0.05, 0.205, ((i * 13) % 7) * 0.01 - 0.03, -0.025 + ((i * 5) % 3) * 0.004, (i + 0.5) * (PIER.len / 58), 0, 0.5));
    for (const k of [-1, 1]) {
      o.plank!.push(box(0.1, 0.12, PIER.len, k * (W - 0.12), -0.11, PIER.len / 2, 2, 0.5));
      for (let z = 1; z < PIER.len; z += 2.85) log(o, [k * (W + 0.03), -2.6, z], [k * (W + 0.03), z > 11 || (k > 0 && z > 3 && z < 5) ? 0.85 : 0.12, z], 0.07);
    }
    this.made(s, o, PIER.x, PIER.y, PIER.z, Math.atan2(PIER.dx, PIER.dz));
    const [lx, lz] = onPier(12.5, 0.74), l = this.add(s, 'lantern', lx, lz);
    l.position.y = PIER.y;
    this.halos(s, lx, PIER.y + 0.22, lz, 1.9);
    const water = { x: LAKE.x + 17, z: LAKE.z + 9, r: 11, ok: (x: number, z: number) => shore(x, z) < -2.5 && Math.abs(alongPier(x, z)[1]) > 2 };
    await this.stock(s, [['duck', water], ['drake', water], ['duck', water], ['drake', water], ['duck', water]], true);
  }

  private async tree(s: Site) {
    const y = yard('tree');
    s.walls.push([M.x, M.z, 1.15]);
    // The swing: two long ropes out of the leaves, and a worn board.
    const o: Parts = { rope: [], plank: [box(0.62, 0.04, 0.24, 0, -5.95, 0, 0, 0.5)] };
    for (const k of [-0.27, 0.27]) for (const q of [-1, 1]) o.rope!.push(line([k, 0, 0], [k, -5.6, 0]), line([k, -5.6, 0], [k, -5.95, q * 0.1]));
    this.seat = this.made(s, o, SWING.x, y + 6.42, SWING.z, SWING.face);
    this.seat.rotation.order = 'YXZ';
    const limb: Parts = {};
    for (const [a, b, r] of [[[0.72, 5.75, -0.22], [2.3, 6.35, -0.75], 0.17], [[2.26, 6.33, -0.73], [4, 6.56, -1.18], 0.14], [[3.96, 6.56, -1.17], [5.3, 6.5, -1.62], 0.11], [[5.26, 6.5, -1.6], [6.5, 6.86, -2.3], 0.075], [[4.6, 6.55, -1.4], [5.7, 7.2, -0.7], 0.05]] as [V3, V3, number][]) log(limb, a, b, r);
    this.made(s, limb, M.x, y, M.z);
    // Wishes: strips of cloth on every low twig, each tied by somebody.
    const cloth: Parts = { rope: [] }, dyes = [0xb4452c, 0xd9a441, 0x5b7f86, 0xe8dcc0, 0x7c5b86, 0x6f8a4a], n = 46, strip = new THREE.PlaneGeometry(0.055, 0.42, 1, 6).translate(0, -0.21, 0);
    const rib = new THREE.InstancedMesh(strip, natural(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, color: 0xffffff }), { key: 'wish', sway: 0.35 }), n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    // Lines run from her trunk out to a ring of old posts, and the cloth hangs along them.
    const post: Parts = {}, spokes = 8, each = Math.ceil(n / spokes);
    for (let k = 0, i = 0; k < spokes; k++) {
      const a = 0.42 + (k / (spokes - 1)) * 5.1, ca = Math.cos(a), sa = Math.sin(a), R = 7.2 + (k % 3) * 0.7, px = M.x + ca * R, pz = M.z + sa * R, foot = heightAt(px, pz) - y, top = foot + 2.35 + (k % 2) * 0.25;
      log(post, [ca * R, foot - 0.4, sa * R], [ca * R * 1.015, top + 0.1, sa * R * 1.015], 0.062);
      s.walls.push([px, pz, 0.1]);
      const at = (t: number): V3 => [ca * (0.42 + (R - 0.42) * t), 4.5 + (top - 4.5) * t - Math.sin(t * Math.PI) * 0.75, sa * (0.42 + (R - 0.42) * t)];
      for (let q0 = 0; q0 < 12; q0++) cloth.rope!.push(line(at(q0 / 12), at((q0 + 1) / 12)));
      for (let c = 0; c < each && i < n; c++, i++) {
        const [x, h, z] = at(0.2 + ((c + 0.5 + Math.sin(i * 7) * 0.28) / each) * 0.76);
        m4.compose(new THREE.Vector3(M.x + x, y + h + 0.01, M.z + z), q.setFromEuler(e.set(Math.sin(i) * 0.12, -a + Math.sin(i * 3) * 0.4, 0)), new THREE.Vector3(1, 0.75 + (i % 5) * 0.16, 1));
        rib.setMatrixAt(i, m4);
        rib.setColorAt(i, new THREE.Color(dyes[i % dyes.length]).multiplyScalar(0.8));
      }
    }
    this.made(s, post, M.x, y, M.z);
    rib.frustumCulled = false;
    rib.castShadow = true;
    s.root.add(rib);
    this.made(s, cloth, M.x, y, M.z);
    // Round the back, very low: somebody's front door.
    const a = -2.2, d = 1.02, hx = M.x + Math.cos(a) * d, hz = M.z + Math.sin(a) * d;
    [SECRET.door.x, SECRET.door.z] = [M.x + Math.cos(a) * 1.75, M.z + Math.sin(a) * 1.75];
    const w: Parts = { plank: [], stone: [] };
    for (let i = 0; i < 4; i++) w.plank!.push(box(0.062, 0.36 + (i === 1 || i === 2 ? 0.035 : 0), 0.03, -0.096 + i * 0.064, 0.18, 0, 1, 1.6));
    const arch = new THREE.TorusGeometry(0.15, 0.026, 6, 14, Math.PI).scale(1, 0.55, 1).translate(0, 0.36, 0.01);
    w.plank!.push(grain(arch, 0, 1.6), box(0.045, 0.37, 0.05, -0.15, 0.18, 0.01, 1, 1.6), box(0.045, 0.37, 0.05, 0.15, 0.18, 0.01, 1, 1.6));
    w.stone!.push(box(0.42, 0.05, 0.2, 0, 0.0, 0.1, 0, 1.4), box(0.3, 0.04, 0.16, 0.03, -0.01, 0.27, 0, 1.4));
    const door = this.made(s, w, hx, heightAt(hx, hz) + 0.02, hz, Math.PI / 2 - a);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), natural(new THREE.MeshLambertMaterial({ color: 0xc79a45 }), { key: 'mug' }));
    knob.position.set(0.075, 0.18, 0.03);
    const pane = new THREE.Mesh(new THREE.CircleGeometry(0.036, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.7, 0.6), fog: false }));
    pane.position.set(0, 0.29, 0.0215);
    door.add(knob, pane);
    this.halos(s, hx + Math.cos(a) * 0.12, heightAt(hx, hz) + 0.3, hz + Math.sin(a) * 0.12, 0.7, true);
  }

  // ------------------------------------------------------------------- wonders
  private async bring(q: Secret) {
    const slot = this.things.get(q.id)!, b = this.w.builds;
    slot.coming = true;
    const g = new THREE.Group(), y = heightAt(q.x, q.z);
    const names = [...(q.prop ? [q.prop] : []), ...(q.id === 'cake' ? ['cake'] : []), ...(q.id === 'cat' ? ['boulder'] : [])];
    await Promise.all(names.map((n) => b.scan(n, n === 'boulder' ? this.rocks : undefined)));
    if (q.id === 'dog') {
      this.dog = await Beast.make('beagle', { x: q.x, z: q.z, r: 1.6 });
      this.beasts.push(this.dog);
      this.group.add(this.dog.root);
      this.kennel();
      slot.o = this.dog.root;
      return;
    }
    if (q.id === 'deer' || q.id === 'door') return void (slot.o = g);
    if (q.id === 'ring') {
      const cap = new THREE.LatheGeometry([[0, 0.062], [0.02, 0.061], [0.043, 0.05], [0.058, 0.028], [0.056, 0.02], [0.03, 0.022], [0, 0.024]].map(([x, h]) => new THREE.Vector2(x, h)), 18), stem = new THREE.CylinderGeometry(0.009, 0.014, 0.1, 8).translate(0, -0.026, 0);
      const cm = natural(new THREE.MeshLambertMaterial({ color: 0xb98a55 }), { key: 'cap', color: 'diffuseColor.rgb *= .7 + .6 * nNoise(vWP.xz * 60.);' }), sm = natural(new THREE.MeshLambertMaterial({ color: 0xe6dcc6 }), { key: 'mug' });
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * 6.283 + Math.sin(i * 5) * 0.06, r = 1.55 + Math.sin(i * 3.7) * 0.09, k = 0.8 + ((i * 7) % 6) * 0.17, m = new THREE.Group();
        m.add(new THREE.Mesh(cap, cm), new THREE.Mesh(stem, sm));
        m.position.set(Math.cos(a) * r, heightAt(q.x + Math.cos(a) * r, q.z + Math.sin(a) * r) - y + 0.07 * k, Math.sin(a) * r);
        m.rotation.set(Math.sin(i) * 0.15, i, Math.cos(i * 2) * 0.15);
        m.scale.setScalar(k);
        m.children.forEach((o) => (o.castShadow = true));
        g.add(m);
      }
    } else if (q.id === 'bottle') {
      const glass = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.036, 0], [0.04, 0.008], [0.04, 0.15], [0.034, 0.18], [0.014, 0.21], [0.013, 0.265], [0.017, 0.268], [0.017, 0.28], [0.011, 0.28]].map(([x, h]) => new THREE.Vector2(x, h)), 24), new THREE.MeshPhysicalMaterial({ color: 0x9fc7a4, transparent: true, opacity: 0.42, roughness: 0.08, side: THREE.DoubleSide, depthWrite: false }));
      const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.13, 12).translate(0, 0.085, 0), natural(new THREE.MeshLambertMaterial({ color: 0xe8d9b4 }), { key: 'mug' })), cork = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.011, 0.035, 10).translate(0, 0.285, 0), natural(new THREE.MeshLambertMaterial({ color: 0x9a7146 }), { key: 'mug' }));
      const lie = new THREE.Group();
      lie.add(paper, cork, glass);
      lie.rotation.set(1.42, 0, 0.5);
      lie.position.y = 0.045;
      g.add(lie);
    } else {
      const o = b.prop(q.prop!);
      o.scale.multiplyScalar(q.scale ?? 1);
      g.add(o);
      if (q.id === 'duck') g.userData.float = true;
      else if (q.id === 'phone') {
        const p: Parts = {};
        log(p, [0, -0.4, -0.2], [0, 2.1, -0.2], 0.085);
        p.plank = [box(0.62, 0.95, 0.04, 0, 1.42, -0.11, 1, 0.5), box(0.8, 0.05, 0.5, 0, 1.98, 0, 0, 0.5)];
        g.add(b.assemble(p));
        o.position.set(0, 1.05, 0.06);
      } else if (q.id === 'tv') {
        const p: Parts = {};
        log(p, [0, -0.2, 0], [0, 0.44, 0], 0.36);
        g.add(b.assemble(p));
        o.position.y = 0.44;
        // The screen, a little lighter than the dark round it.
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.29), new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uNight: U.uNight }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: `varying vec2 vU; uniform float uTime, uNight; float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
            void main() { vec2 p = vU - .5; float v = smoothstep(.5, .3, max(abs(p.x), abs(p.y))), l = 0.;
              for (int i = 0; i < 5; i++) { float f = float(i); vec2 c = vec2(fract(f * .37 + sin(uTime * .3 + f) * .08) - .5, .6 - fract(uTime * .07 + f * .23) * 1.2); vec2 q = p - c; float a = uTime * .6 + f * 2.; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; l += smoothstep(.012, 0., q.x * q.x * 6. + q.y * q.y - .004 + abs(q.x) * q.y * .3); }
              float n = h(floor(vU * vec2(140., 110.)) + floor(uTime * 24.)); gl_FragColor = vec4((vec3(.2, .34, .5) * (.55 + .5 * n) + vec3(.5, .6, .35) * l) * v * (.18 + 1.3 * uNight) * (.92 + .08 * sin(vU.y * 260.)), 1.); }`,
        }));
        scr.position.set(-0.075, 0.44 + 0.225, 0.233);
        g.add(scr);
        const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, color: 0x4f7fb8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0.4 }));
        h.position.set(-0.07, 0.68, 0.5);
        h.scale.setScalar(2.2);
        h.layers.set(1);
        h.userData.night = true;
        g.add(h);
      } else if (q.id === 'cake') {
        const c = b.prop('cake');
        c.position.set(0.18, 0.74, 0.5);
        g.add(c);
        const t = b.prop('teaset');
        t.scale.multiplyScalar(0.55);
        t.position.set(-0.1, 0.74, -0.35);
        g.add(t);
      } else if (q.id === 'cat') {
        const r = b.prop('boulder');
        r.scale.set(0.8, 1.1, 0.95);
        g.add(r);
        o.position.y = 0.5;
      } else if (q.id === 'horse') {
        o.scale.multiplyScalar(8.5);
        // Carved from a fallen oak, and out in the weather ever since.
        o.traverse((c) => {
          const me = c as THREE.Mesh;
          if (me.isMesh) me.material = natural((me.material as THREE.MeshLambertMaterial).clone(), { key: 'oak', color: 'float gr = nNoise(vec2(vWP.x * 9. + vWP.z * 7., vWP.y * 1.3)) * .6 + nNoise(vec2(vWP.x * 34. - vWP.z * 30., vWP.y * 3.)) * .4; diffuseColor.rgb = mix(vec3(.19, .115, .062), vec3(.42, .3, .19), gr) * (.35 + .8 * dot(diffuseColor.rgb, vec3(.4)));' });
        });
        const p: Parts = { stone: [box(1.7, 0.7, 1.3, 0, 0.1, 0, 0, 0.42)] };
        g.add(b.assemble(p));
        o.position.y = 0.44;
      } else if (q.id === 'ship') {
        o.scale.multiplyScalar(0.105);
        const p: Parts = { plank: [box(0.12, 0.5, 0.7, -0.7, 0.2, 0, 1, 0.5), box(0.12, 0.5, 0.7, 0.7, 0.2, 0, 1, 0.5), box(1.9, 0.07, 0.4, 0, 0.06, 0, 0, 0.5)] };
        g.add(b.assemble(p));
        o.position.y = 0.3;
      } else if (q.id === 'chess') o.position.y = 0.53;
    }
    g.position.set(q.x, y + (q.id === 'clock' ? -0.03 : 0), q.z);
    g.rotation.y = q.yaw ?? 0;
    g.traverse((o) => (o as THREE.Mesh).isMesh && !((o as THREE.Mesh).material as THREE.Material).transparent && (o.castShadow = true));
    slot.o = g;
    this.group.add(g);
    if (['clock', 'phone', 'tv', 'cake', 'cat', 'horse', 'ship'].includes(q.id)) this.w.restock();
  }
  private get gnome(): Secret {
    const s = SECRET.gnome, d = new Date();
    [s.x, s.z] = gnomeAt(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
    return s;
  }
  private seen(q: Secret) {
    if (q.id === 'deer') return this.deerIn > 0;
    if (q.id === 'dog') return this.home.dog === 0;
    if (q.id === 'gnome') return this.home.gnome !== today() || !this.home.secrets.includes('gnome');
    return true;
  }
  private secretNear(): Secret | null {
    const p = this.w.pos;
    let best: Secret | null = null, bd = 1e9;
    for (const q of SECRETS) {
      const s = q.id === 'gnome' ? this.gnome : q, r = { deer: 0, ship: 3.4, cake: 2.6, horse: 2.4, duck: 5.2, ring: 1.7, dog: 2.6, bottle: 1.9, door: 1.4, chess: 1.9, tv: 2.4 }[q.id as string] ?? 2, d = q.id === 'dog' && this.dog ? Math.hypot(this.dog.root.position.x - p.x, this.dog.root.position.z - p.z) : Math.hypot(s.x - p.x, s.z - p.z);
      if (d < r && d < bd && this.seen(s) && (this.things.get(q.id)?.o || q.id === 'door')) {
        bd = d;
        best = s;
      }
    }
    return best;
  }

  // -------------------------------------------------------------- what is solid
  walls(): [number, number, number][] {
    const p = this.w.pos, o: [number, number, number][] = [];
    for (const s of this.sites) if (s.state === 'ready' && Math.hypot(s.place.x - p.x, s.place.z - p.z) < 75) o.push(...s.walls);
    const near = (x: number, z: number) => Math.hypot(x - p.x, z - p.z) < 60;
    for (const q of POSTS) if (near(q.x, q.z)) o.push([q.x, q.z, 0.08]);
    for (const [id, r] of [['clock', 0.36], ['phone', 0.2], ['tv', 0.42], ['cat', 0.42], ['horse', 0.95], ['ship', 0.9]] as const) if (this.things.get(id)?.o && near(SECRET[id].x, SECRET[id].z)) o.push([SECRET[id].x, SECRET[id].z, r]);
    if (this.things.get('cake')?.o) for (const k of [-0.9, 0, 0.9]) o.push([SECRET.cake.x + Math.sin(0.6) * k, SECRET.cake.z + Math.cos(0.6) * k, 0.75]);
    for (const l of this.locals) if (l.p && l.f.log === undefined) o.push([l.f.x, l.f.z, 0.26]);
    for (const l of this.leaves) if (near(l.x, l.z)) o.push([l.x, l.z, 0.2]);
    return o;
  }
  /** Planks under your feet, out here. */
  deckAt(x: number, z: number, mine = false): number | null {
    if (mine && this.up) return TOP + 0.03;
    return pierAt(x, z);
  }
  /** Keep to the platform while up there. */
  keep(x: number, z: number): [number, number] {
    if (!this.up) return [x, z];
    const k = 1.55;
    return [Math.min(T.x + k, Math.max(T.x - k, x)), Math.min(T.z + k, Math.max(T.z - k, z))];
  }
  /** Room for fallen leaves and grass to stay away from. */
  footprints(): [number, number, number][] {
    return [[BARN.x, BARN.z, 5.6], [T.x, T.z, 2.6], [SECRET.cake.x, SECRET.cake.z, 1.3], [M.x, M.z, 1.5], [CLIFF.x, CLIFF.z - 3.5, 6.4], ...Array.from({ length: 13 }, (_, i): [number, number, number] => [CLIFF.x - 42 + i * 7, CLIFF.z - 1.2, 4.2]), [SECRET.phone.x, SECRET.phone.z, 0.4], [SECRET.clock.x, SECRET.clock.z, 0.6], [SECRET.tv.x, SECRET.tv.z, 0.6], [SECRET.horse.x, SECRET.horse.z, 1.1], [SECRET.ring.x, SECRET.ring.z, 1.75]];
  }
  /** Those sharing this fire with you. */
  fireside(fire: { save: BuildSave } | null): Person[] {
    return fire?.save === FIRE ? this.locals.filter((l) => l.p && l.f.log !== undefined).map((l) => l.p!) : [];
  }
  logs(fire: { save: BuildSave }): number[] {
    return fire.save === FIRE ? this.locals.filter((l) => l.p && l.f.log !== undefined).map((l) => l.f.log!) : [];
  }

  // -------------------------------------------------------------- what is offered
  /** In the middle of something that comes before everything else. */
  get engaged() {
    return this.up || !!this.wind;
  }
  /** Whoever is close enough to talk to. */
  near(max = 3): Local | null {
    const p = this.w.pos;
    let best: Local | null = null;
    for (const l of this.locals) {
      if (!l.p) continue;
      const d = Math.hypot(l.f.x - p.x, l.f.z - p.z);
      if (d < max) { max = d; best = l; }
    }
    return best;
  }
  /** What there is to say to somebody who lives here. */
  chat(l: Local): Action[] {
    const id = l.f.id;
    if (!l.greeted) return [{ id: 'b:hail', label: `Say hello to ${PERSON[id].name}` }];
    if (id === 'arthur' && this.home.dog === 1) return [{ id: 'b:return', label: 'Bring Biscuit back' }];
    return [{ id: 'talk', label: 'Talk' }];
  }
  /** What the nine left behind, close enough to pick up. */
  private leafNear(max = 2.1): Leaf | null {
    return this.leaves.find((l) => Math.hypot(l.x - this.w.pos.x, l.z - this.w.pos.z) < max) ?? null;
  }
  private leaf(l: Leaf): Action[] {
    const H = this.home, known = H.pages.includes(l.id), now = PARCELS.find((q) => q.from === H.parcel), mine = parcelOf(l.id), o: Action[] = [];
    if (now?.to === l.id) o.push({ id: 'b:hand', label: `Put down ${now.what}` });
    o.push({ id: 'b:page', label: known ? 'Read it again' : 'Read what is written here' });
    if (known && l.id === 'soraya') o.push({ id: 'b:tune', label: 'Follow the notes' });
    if (known && !H.parcel && mine && !H.sent.includes(l.id)) o.push({ id: 'b:carry', label: `Take ${mine.what}` });
    return o;
  }
  offers(): Action[] {
    const w = this.w, p = w.pos, near = (x: number, z: number, r: number) => Math.hypot(x - p.x, z - p.z) < r;
    if (this.up) return [{ id: 'b:down', label: 'Climb down' }];
    if (this.wind) return [{ id: 'b:throw', label: 'Let go' }];
    const o: Action[] = [], l = this.near(), leaf = this.leafNear();
    if (l) o.push(...this.chat(l));
    if (leaf) o.push(...this.leaf(leaf));
    const s = this.secretNear();
    if (s) o.push({ id: `b:s-${s.id}`, label: s.do });
    if (o.length) return o.slice(0, 3);
    if (near(T.x + 4.2, T.z, 1.9)) return [{ id: 'b:up', label: 'Climb the tower' }];
    const st = STONES.findIndex((q) => near(q.x, q.z, 1.7));
    if (st >= 0) return [{ id: 'b:stone', label: 'Lay your hand on it' }];
    if (near(SWING.x, SWING.z, 1.7)) return [{ id: 'b:swing', label: 'Sit on the swing' }];
    if (near(M.x, M.z, 4.6)) return [{ id: 'b:wish', label: this.home.ribbon === today() ? 'Look up into her' : 'Tie a wish to her' }];
    const [u] = alongPier(p.x, p.z);
    if (pierAt(p.x, p.z) !== null && u > 10.2) return [{ id: 'b:skim', label: 'Skim a stone' }, { id: 'b:dangle', label: 'Dangle your feet' }];
    if (near(SPRING.x, SPRING.z, SPRING.r * 1.4 + 1) && shore(p.x, p.z) < 1.7) return [{ id: 'b:soak', label: 'Put your feet in' }];
    if (near(HAY.x, HAY.z, 2.6)) return [{ id: 'b:hay', label: 'Lie down in the hay' }];
    const beast = this.beastNear(2.1);
    if (this.dog && this.home.dog === 2 && beast === this.dog) return [{ id: 'b:pet', label: 'Scratch his ears' }, { id: 'b:heel', label: this.withDog ? 'Let him go home' : 'Walk with Biscuit' }];
    if (beast && !beast.swim) return /hen|roo/.test(beast.kind) ? [{ id: 'b:corn', label: 'Scatter some corn' }] : [{ id: 'b:pet', label: beast.kind === 'sheep' ? 'Stroke the sheep' : `Stroke the ${beast.kind}` }];
    return [];
  }
  private beastNear(max: number): Beast | null {
    let best: Beast | null = null;
    for (const b of this.beasts) {
      const q = b.root.position, d = Math.hypot(q.x - this.w.pos.x, q.z - this.w.pos.z) - (b.kind === 'horse' || b.kind === 'donkey' ? 0.6 : 0);
      if (b.root.visible && d < max) { max = d; best = b; }
    }
    return best;
  }

  // -------------------------------------------------------------------- doing it
  private later(t: number, f: () => void) {
    this.queue.push({ t, f });
  }
  private gift(seeds: number) {
    this.home.seeds = Math.min(20, this.home.seeds + seeds);
  }
  /** Put down whatever you were in the middle of, before being somewhere else. */
  leave() {
    if (this.wind) {
      this.wind = null;
      this.w.company.me?.busyWith(null);
      this.w.doings.hold(null, null, 0);
    }
    if (!this.up) return;
    this.up = false;
    this.w.moveTo(T.x + 4.9, T.z + 0.2, -Math.PI / 2);
  }
  act(id: string) {
    const w = this.w, H = this.home, p = w.pos, me = w.company.me, l = this.near(3.6), leaf = this.leafNear(2.4), A = w.audio;
    if (id === 'hail' && l?.p) {
      l.greeted = true;
      const first = !H.folk.includes(l.f.id), say = HAIL[l.f.id][first ? 0 : 1];
      if (first) H.folk.push(l.f.id);
      w.doings.greet(l.p, say);
    } else if (id === 'tune') this.phrase();
    else if (id === 'page' && leaf) {
      const first = !H.pages.includes(leaf.id);
      w.crouch = 2.4;
      w.doings.hold([new THREE.Vector3(leaf.x, p.y + 0.62, leaf.z), new THREE.Vector3(leaf.x, p.y + 0.6, leaf.z)], new THREE.Vector3(leaf.x, p.y + 0.5, leaf.z), 2.4);
      A.rustle();
      if (first) {
        H.pages.push(leaf.id);
        this.gift(1);
        A.found();
        buzz('good');
        w.store();
      }
      this.later(first ? 1.1 : 0.4, () => w.ev.page(PAST[leaf.id], first ? 'new' : 'again'));
    } else if (id === 'carry' && leaf) {
      const q = parcelOf(leaf.id)!;
      w.crouch = 1.6;
      A.rustle();
      H.parcel = q.from;
      w.ev.toast(`${q.label} The needle shows the way.`);
      w.store();
    } else if (id === 'hand' && leaf) {
      const q = PARCELS.find((x) => x.from === H.parcel)!;
      H.parcel = '';
      if (!H.sent.includes(q.from)) H.sent.push(q.from);
      this.gift(2);
      w.crouch = 2;
      A.found();
      buzz('good');
      if (!H.pages.includes(q.to)) H.pages.push(q.to);
      if (H.sent.length === PARCELS.length) H.lanterns = Math.min(30, H.lanterns + 5);
      this.later(1.3, () => w.ev.page(PAST[q.to], 'after'));
      w.store();
    } else if (id === 'return' && l?.p) {
      H.dog = 2;
      this.withDog = false;
      this.kennel();
      if (this.dog) this.dog.hold = 6;
      A.cue('bark');
      this.gift(3);
      w.doings.greet(l.p, 'Biscuit! There you are. I had written a notice, and then I could not think whom to show it to. Thank you. Do come and walk him whenever you like.', false);
      A.found();
      buzz('good');
      this.later(6, () => w.ev.toast('Biscuit is home. You can take him along on any walk.'));
      w.store();
    } else if (id === 'up' || id === 'down') {
      this.up = id === 'up';
      w.moveTo(this.up ? T.x - 0.3 : T.x + 4.9, this.up ? T.z : T.z + 0.2, this.up ? Math.PI / 2 : -Math.PI / 2);
      A.footstep('wood', false);
      if (this.up) w.ev.toast(H.places.length < PLACES.length ? 'From here you can see every roof and every trail. There is more out there.' : 'Ingrid counted nine lights from here. Tonight one of them is yours.');
    } else if (id === 'stone') {
      const i = STONES.findIndex((q) => Math.hypot(q.x - p.x, q.z - p.z) < 2);
      if (i >= 0) this.touch(i);
    } else if (id === 'swing') {
      w.rest({ kind: 'swing', x: SWING.x, z: SWING.z, face: SWING.face, top: 0.47 }, 1.15);
      w.ev.toast('Push off with your toes. She will hold you.');
      w.ev.deed('swing');
    } else if (id === 'wish') {
      w.doings.hold([null, new THREE.Vector3(p.x + (M.x - p.x) * 0.12, p.y + 1.95, p.z + (M.z - p.z) * 0.12)], new THREE.Vector3(M.x, p.y + 6, M.z), 3.5);
      if (H.ribbon !== today()) {
        H.ribbon = today();
        A.plantFeeling();
        buzz('soft');
        w.ev.toast('You tie on a strip of cloth and think of something small and kind. She will keep it.');
        this.gift(1);
        w.store();
      } else {
        A.rustle();
        w.ev.toast('Leaves, and leaves above the leaves. Yours is still there, third knot from the left.');
      }
    } else if (id === 'skim' && me) {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 10).scale(1, 0.32, 0.82), natural(new THREE.MeshLambertMaterial({ color: 0x7d7a72 }), { key: 'mug' })), g = new THREE.Group();
      g.add(o);
      me.heading = Math.atan2(PIER.dx, PIER.dz);
      me.busyWith('offer', g);
      this.wind = { t: 0, o: g };
      if (!H.skim) w.ev.toast('Your arm swings back and forward. Let go when it is all the way out in front.');
    } else if (id === 'throw' && this.wind) {
      this.skim();
      w.ev.deed('skim');
    }
    else if (id === 'dangle') {
      const [x, z] = onPier(PIER.len - 0.34, 0);
      w.rest({ kind: 'bench', x, z, face: Math.atan2(PIER.dx, PIER.dz), top: 0.05, out: onPier(PIER.len - 1.4, 0) }, 0.9);
      w.ev.toast('Whatever you brought with you, you can put it down here.');
    } else if (id === 'soak') {
      const a = Math.atan2(p.z - SPRING.z, p.x - SPRING.x), taken = Math.abs(Math.atan2(Math.sin(a - 0.25), Math.cos(a - 0.25))), [x, z] = bank(SPRING, taken < 0.32 ? 0.25 + (a > 0.25 ? 0.34 : -0.34) : a, 0.32);
      w.rest({ kind: 'bench', x, z, face: heading(x, z, SPRING.x, SPRING.z), top: 0.1, out: bank(SPRING, taken < 0.32 ? 0.25 + (a > 0.25 ? 0.34 : -0.34) : a, 1.1) }, 0.85);
      A.cue('hiss');
      w.ev.deed('soak');
      this.later(1, () => w.ev.toast('Warm to the ankles, and then all the way up.'));
    } else if (id === 'hay') {
      const c = Math.cos(BARN.rot), s = Math.sin(BARN.rot);
      w.rest({ kind: 'lie', x: HAY.x, z: HAY.z, face: BARN.rot + 0.4, top: 0.56, out: [HAY.x + 2.4 * s + 0.6 * c, HAY.z + 2.4 * c - 0.6 * s] }, Math.PI + 0.5);
      w.ev.toast('It smells of last July.');
      w.ev.deed('hay');
    } else if (id === 'corn') this.corn();
    else if (id === 'pet') this.pet();
    else if (id === 'heel') {
      this.withDog = !this.withDog;
      A.cue('bark', 0.7);
      w.ev.toast(this.withDog ? 'Biscuit looks at you, looks at the road, and is already ahead of you.' : 'Biscuit knows his own way home.');
      if (!this.withDog) this.kennel();
    } else if (id.startsWith('s-')) this.wonder(id.slice(2) as SecretId);
    w.actionIn = 0;
  }
  private phrase() {
    const w = this.w;
    this.played = [];
    w.ev.toast('Five notes, drawn as five stones. Watch which ones light up, then walk round and ask them the same.');
    TUNE.forEach((i, k) => this.later(2.6 + k * 1.15, () => {
      this.glow[i] = 1;
      w.audio.sing(i);
    }));
  }
  private touch(i: number) {
    const w = this.w, q = STONES[i], p = w.pos, a = Math.atan2(p.x - q.x, p.z - q.z);
    w.doings.hold([null, new THREE.Vector3(q.x + Math.sin(a) * 0.4, p.y + 1.25, q.z + Math.cos(a) * 0.4)], new THREE.Vector3(q.x, p.y + 1.6, q.z), 2.4);
    w.audio.sing(i);
    buzz('soft');
    this.glow[i] = 1;
    this.played.push(i);
    const n = this.played.length;
    if (this.played.some((v, k) => v !== TUNE[k])) {
      const near = n > 1;
      this.played = i === TUNE[0] ? [i] : [];
      if (near) w.ev.toast('A lovely note, but not the next one. The tune is in Soraya’s notebook.');
      return;
    }
    if (n < TUNE.length) return;
    this.played = [];
    this.show = 26;
    this.later(1.4, () => STONES.forEach((_, k) => this.later(k * 0.16, () => {
      this.glow[k] = 1.6;
      w.audio.sing(k, 6);
    })));
    buzz('good');
    const night = w.env.day < 0.4;
    if (!this.home.met.includes('stones')) {
      this.home.met.push('stones');
      this.gift(3);
    }
    this.later(3, () => w.ev.toast(night ? 'All seven at once. Stand still. Something is coming out of the trees.' : 'All seven at once. Soraya’s notebook says that they sing for longest after dark.'));
    if (night) this.later(7, () => void this.white());
    w.store();
  }
  /** It comes only at night, and only to those who know the tune. */
  private async white() {
    const w = this.w;
    if (!this.deer) {
      const d = await w.life.animals.alone('deer');
      const on = { value: 0 };
      d.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.material = natural(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true }), {
          key: 'white', uniforms: { uOn: on }, fragmentHead: 'uniform float uOn;', color: 'diffuseColor.rgb = vec3(.82, .85, .88) * (.75 + .4 * dot(diffuseColor.rgb, vec3(.6)));',
          light: '{ vec3 V = normalize(cameraPosition - vWP); outgoingLight += vec3(.42, .52, .66) * (.16 + .9 * pow(1. - max(dot(normalize(vWN), V), 0.), 2.)); diffuseColor.a = uOn; }',
        });
      });
      this.deer = { ...d, on };
      this.group.add(d.root);
    }
    // From the far side of the ring, walking in.
    const a = Math.atan2(w.pos.x - R.x, w.pos.z - R.z) + Math.PI, x = R.x + Math.sin(a) * 17, z = R.z + Math.cos(a) * 17;
    this.deer.root.position.set(x, heightAt(x, z), z);
    this.deer.root.rotation.y = a + Math.PI;
    this.deer.root.visible = true;
    this.deerIn = 34;
    SECRET.deer.x = R.x;
    SECRET.deer.z = R.z;
    this.later(9, () => this.found('deer'));
  }
  private skim() {
    const w = this.w, me = w.company.me!, t = this.wind!.t, o = this.wind!.o.children[0] as THREE.Mesh, H = this.home;
    // Best at the front of the swing.
    const k = Math.max(0, Math.sin(t * 2.1 - 1.2)), n = Math.max(0, Math.round(1 + 10 * k ** 5 + (Math.random() - 0.5) * 1.4)), from = me.itemAt(new THREE.Vector3());
    this.wind = null;
    me.busyWith(null);
    w.doings.hold(null, null, 0);
    w.audio.rustle();
    this.group.add(o);
    o.position.copy(from);
    let hop = 0, u = 0, reach = 4.2 + k * 2, vx = PIER.dx, vz = PIER.dz;
    const y = LAKE.level + 0.02, start = from.clone(), side = (Math.random() - 0.5) * 0.24;
    vx += -PIER.dz * side;
    vz += PIER.dx * side;
    this.flying.push({ o, f: (dt) => {
      u += dt / (hop ? 0.16 + reach * 0.07 : 0.55);
      const e = Math.min(1, u), base = hop ? 0 : start.y - y;
      o.position.set(start.x + vx * reach * e, y + base * (1 - e * e) + Math.sin(e * Math.PI) * reach * (hop ? 0.07 : 0.02), start.z + vz * reach * e);
      o.rotation.y += dt * 26;
      if (u < 1) return true;
      this.ripple(o.position.x, y, o.position.z);
      if (hop >= n) {
        w.audio.cue('plunk');
        const best = n > H.skim;
        w.ev.toast(n < 1 ? 'Plop. The lake has kept that one.' : `${n === 1 ? 'One skip' : `${n} skips`}${best && H.skim ? ', your best yet' : ''}. ${n >= 11 ? 'Idris wrote down his best, and it was nine.' : n >= 7 ? 'That would have made Idris nod, slowly.' : n >= 4 ? 'The ducks have noticed.' : 'Lower, and later.'}`);
        if (best) {
          H.skim = n;
          if (n >= 7) buzz('good');
          w.store();
        }
        return false;
      }
      w.audio.cue('skip', 1);
      hop++;
      start.copy(o.position);
      reach *= 0.84;
      u = 0;
      return true;
    } });
  }
  private ripple(x: number, y: number, z: number) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xdfe9ee, transparent: true, opacity: 0.4, depthWrite: false, fog: false }));
    m.position.set(x, y + 0.01, z);
    m.renderOrder = 3;
    this.group.add(m);
    let t = 0;
    this.flying.push({ o: m, f: (dt) => {
      t += dt / 1.8;
      m.scale.setScalar(0.3 + t * 2.4);
      m.material.opacity = 0.32 * (1 - t) * (0.3 + U.uSky.value.b);
      return t < 1;
    } });
  }
  private corn() {
    const w = this.w, me = w.company.me, p = w.pos, h = me?.heading ?? 0, x = p.x + Math.sin(h) * 1.5, z = p.z + Math.cos(h) * 1.5, m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 6, 5), natural(new THREE.MeshLambertMaterial({ color: 0xd8a02c }), { key: 'mug' }), 40), m4 = new THREE.Matrix4(), at = Array.from({ length: 40 }, () => [Math.random() * 6.28, Math.sqrt(Math.random()) * 1.1, 0.4 + Math.random() * 0.4]);
    w.doings.hold([null, new THREE.Vector3(x - Math.sin(h) * 0.85, p.y + 1.05, z - Math.cos(h) * 0.85)], new THREE.Vector3(x, p.y, z), 1.6);
    m.frustumCulled = false;
    this.group.add(m);
    let t = 0;
    for (const b of this.beasts) if (/hen|roo/.test(b.kind) && Math.hypot(b.root.position.x - x, b.root.position.z - z) < 16) {
      const a = Math.random() * 6.28;
      this.later(0.4 + Math.random() * 1.2, () => {
        b.go = { x: x + Math.cos(a) * 0.6, z: z + Math.sin(a) * 0.6, near: 0.25 };
        w.audio.cue('hen');
      });
      this.later(5 + Math.random(), () => (b.busy = 9));
      this.later(15 + Math.random() * 3, () => (b.go = null));
    }
    this.flying.push({ o: m, f: (dt) => {
      t += dt;
      at.forEach(([a, d, s], i) => {
        const e = Math.min(1, t / s), gx = x + Math.cos(a) * d, gz = z + Math.sin(a) * d;
        m4.makeScale(1, t > 6 + i * 0.22 ? 0 : 1, 1).setPosition(p.x + (gx - p.x) * e, heightAt(gx, gz) + 0.01 + (1 - e) * 1 + Math.sin(e * Math.PI) * 0.4, p.z + (gz - p.z) * e);
        m.setMatrixAt(i, m4);
      });
      m.instanceMatrix.needsUpdate = true;
      return t < 16;
    } });
    if (!this.home.met.includes('hens')) {
      this.home.met.push('hens');
      this.later(8, () => w.ev.toast('Even the white hen. Do not say anything, or she will stop.'));
    }
  }
  private pet() {
    const b = this.beastNear(2.4), w = this.w, p = w.pos;
    if (!b) return;
    b.hold = 9;
    b.go = null;
    const h = b.headAt(new THREE.Vector3()), big = b.kind === 'horse' || b.kind === 'donkey', at = b.root.position.clone(), d = Math.hypot(p.x - at.x, p.z - at.z) || 1;
    // The neck, on your side of it.
    at.lerp(h, 0.62);
    at.y = b.root.position.y + { horse: 1.45, donkey: 1.1, sheep: 0.86, beagle: 0.5 }[b.kind as 'horse'];
    at.x += ((p.x - b.root.position.x) / d) * (big ? 0.24 : 0.16);
    at.z += ((p.z - b.root.position.z) / d) * (big ? 0.24 : 0.16);
    if (!big) w.crouch = 6;
    w.doings.hold([null, at], h, 6.5);
    w.audio.cue(b.kind === 'beagle' ? 'bark' : b.kind === 'sheep' ? 'sheep' : 'horse', 0.7);
    this.later(1.2, () => w.ev.toast({ horse: 'She blows warm air down your collar.', donkey: 'He leans on you, slowly, with all of himself.', sheep: 'Your hand goes in further than you expected.', beagle: 'One back leg starts going by itself.' }[b.kind as 'horse']));
  }
  private wonder(id: SecretId) {
    const w = this.w, A = w.audio, H = this.home, q = SECRET[id], first = !H.secrets.includes(id), o = this.things.get(id)?.o, p = w.pos, day = Math.floor(Date.now() / 86400000);
    const face = (y: number, secs = 3) => w.doings.hold([null, new THREE.Vector3(p.x + (q.x - p.x) * 0.55, y, p.z + (q.z - p.z) * 0.55)], new THREE.Vector3(q.x, y, q.z), secs);
    let say = '';
    if (id === 'gnome') {
      if (H.gnome !== today()) this.gift(1);
      H.gnome = today();
      A.cue('chime', 0.4);
      w.crouch = 3;
      say = 'He says nothing. But there is an old seed by his boot that was not there before.';
    } else if (id === 'duck') {
      A.cue('squeak');
      say = 'Squeak.';
    } else if (id === 'phone') {
      this.ringIn = 90;
      face(p.y + 1.5, 6);
      A.knock();
      say = CALLS[H.secrets.length ? (day + H.secrets.length) % CALLS.length : 0];
    } else if (id === 'clock') {
      face(p.y + 1.35, 5);
      for (let i = 0; i < 9; i++) this.later(i * 0.22, () => A.cue('tick', 1.6));
      this.later(2.6, () => A.cue('chime'));
      say = 'It strikes four. It is not four. Out here nobody minds.';
    } else if (id === 'tv') {
      A.cue('hiss');
      w.rest({ kind: 'ground', x: q.x + Math.sin(q.yaw!) * 1.9, z: q.z + Math.cos(q.yaw!) * 1.9, face: q.yaw! + Math.PI, top: 0.03 }, 2.6);
      say = w.env.day > 0.5 ? 'Leaves, falling. It is a very good episode. Better still after dark.' : 'Leaves, falling. You stay for one more.';
    } else if (id === 'cake') {
      A.rustle();
      const g = new THREE.Group(), c = w.builds.prop('cake');
      c.scale.multiplyScalar(0.32);
      g.add(c);
      w.company.me?.busyWith('smell', g);
      w.doings.hold(null, null, 6);
      say = 'Carrots, walnuts, a little orange. Still warm in the middle.';
    } else if (id === 'cat') {
      face(p.y + 0.8, 5);
      A.cue('purr');
      say = 'It is stone. It is definitely stone. It is purring.';
    } else if (id === 'ring') {
      this.show = Math.max(this.show, 12);
      A.found();
      say = w.env.day < 0.45 ? 'Lights come up out of the grass, one for every step you took to get here.' : 'By day it is only toadstools. Almost only.';
    } else if (id === 'bottle') {
      w.crouch = 4;
      A.rustle();
      say = LETTERS;
    } else if (id === 'ship') say = 'Every rope is tied. The name on the stern is worn away, except for the word “home”.';
    else if (id === 'door') {
      w.crouch = 5;
      A.cue('tick', 2);
      this.later(0.3, () => A.cue('tick', 2));
      this.later(2.2, () => A.cue('chime', 0.25));
      if (doorOpens(H)) {
        this.later(2.4, () => w.ev.page(null, 'door'));
        say = 'It opens. It was never locked. It was only waiting until you knew whose it was.';
      } else {
        const n = pagesRead(H);
        say = n ? `Nine names are cut above the door, very small. You know ${n === 1 ? 'one' : ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][n]} of them now.` : 'Nine names are cut above the door, very small. You do not know any of them yet.';
      }
    } else if (id === 'horse') {
      face(p.y + 1.7, 5);
      say = 'The wood is worn smooth just here. You are not the first.';
    } else if (id === 'chess') {
      face(p.y + 0.8, 3);
      const fresh = H.chess !== today();
      H.chess = today();
      A.knock();
      say = fresh ? MOVES[day % MOVES.length] : 'You have made your move for today. Now it is somebody else’s turn to think.';
    } else if (id === 'dog') {
      H.dog = 1;
      this.withDog = true;
      w.crouch = 4;
      if (this.dog) this.dog.hold = 3;
      A.cue('bark');
      say = 'He sniffs your hand, sits down on your foot, and has decided. His tag says Linden Farm.';
    }
    if (o && id === 'duck') this.swayed = 1;
    if (say) this.later(first ? 0.2 : 0, () => w.ev.toast(say));
    if (id !== 'deer') this.later(first ? 5 : 0, () => this.found(id));
    w.store();
  }
  private found(id: SecretId) {
    const H = this.home;
    if (H.secrets.includes(id)) return;
    H.secrets.push(id);
    this.gift(1);
    if (H.secrets.length === SECRETS.length) H.lanterns = Math.min(30, H.lanterns + 5);
    this.w.audio.found();
    buzz('good');
    this.w.ev.secret(SECRET[id]);
    this.w.store();
  }
  /** Biscuit's own patch of yard. */
  private kennel() {
    if (!this.dog || this.home.dog !== 2 || this.withDog) return;
    (this.dog as unknown as { home: object }).home = { x: G.x - 5.5, z: G.z + 1.2, r: 3 };
    const at = this.dog.root.position;
    if (Math.hypot(at.x - G.x, at.z - G.z) > 30) this.later(6, () => this.withDog || at.set(G.x - 6, 0, G.z + 1));
  }

  /** What the needle follows out here. */
  lead(): { x: number; z: number; n: string } | null {
    const H = this.home, q = PARCELS.find((x) => x.from === H.parcel);
    if (this.goal) return this.goal === 'home' ? { x: 0, z: 4, n: 'Home' } : { ...PLACE[this.goal], n: PLACE[this.goal].name };
    if (q) {
      const f = LEFT.find((x) => x.id === q.to)!;
      return { x: f.x, z: f.z, n: `Where ${PERSON[q.to].name} lived` };
    }
    return H.dog === 1 ? { x: G.x - 4.6, z: G.z - 1.2, n: 'Arthur' } : null;
  }

  // ------------------------------------------------------------------ every frame
  /** Falling water at your ear, 0..1. */
  get roar() {
    return Math.max(0, 1 - Math.hypot(this.w.pos.x - CLIFF.x, this.w.pos.z - CLIFF.z) / 58);
  }
  update(dt: number) {
    const w = this.w, p = w.pos, H = this.home, night = U.uNight.value;
    if ((this.tick -= dt) <= 0) {
      this.tick = 0.4;
      this.stream();
    }
    for (const q of this.queue) q.t -= dt;
    for (const q of this.queue.filter((x) => x.t <= 0)) {
      this.queue.splice(this.queue.indexOf(q), 1);
      q.f();
    }
    for (const f of [...this.flying]) if (!f.f(dt)) {
      this.flying.splice(this.flying.indexOf(f), 1);
      this.group.remove(f.o);
      const g = (f.o as THREE.Mesh).geometry;
      g?.dispose();
    }
    // People.
    for (const l of this.locals) if (l.p) this.live(l, dt);
    // Animals.
    if (this.dog) {
      const d = this.dog, heel = this.withDog || H.dog === 1;
      if (heel && d.hold <= 0) {
        const h = w.company.me?.heading ?? 0;
        d.go = { x: p.x + Math.cos(h) * 0.95 - Math.sin(h) * 0.3, z: p.z - Math.sin(h) * 0.95 - Math.cos(h) * 0.3, near: 0.35 };
        // He waits on dry land, unless there are planks.
        if (shore(d.go.x, d.go.z) < 0.3 && this.deckAt(d.go.x, d.go.z) === null) d.go = pierAt(p.x, p.z) !== null || shore(p.x, p.z) > 0.3 ? { x: p.x - Math.sin(h) * 0.9, z: p.z - Math.cos(h) * 0.9, near: 0.35 } : { x: d.root.position.x, z: d.root.position.z, near: 0.5 };
        const at = d.root.position, far = Math.hypot(at.x - p.x, at.z - p.z);
        if (far > 26) at.set(p.x - Math.sin(h) * 5, 0, p.z - Math.cos(h) * 5);
      } else if (!heel || d.hold > 0) d.go = null;
    }
    for (const b of this.beasts) {
      const q = b.root.position, d = Math.hypot(q.x - w.camera.position.x, q.z - w.camera.position.z);
      b.root.visible = d < 75;
      if (d < 75 || (b === this.dog && this.withDog)) b.update(dt, b.swim ? () => LAKE.level - 0.1 : b === this.dog ? (x, z) => Math.max(heightAt(x, z), this.deckAt(x, z) ?? -9) : heightAt, p);
    }
    if ((this.sounds -= dt) <= 0) {
      this.sounds = 5 + Math.random() * 9;
      const b = this.beasts.filter((q) => q.root.visible)[Math.floor(Math.random() * this.beasts.length)];
      if (b) {
        const d = Math.hypot(b.root.position.x - p.x, b.root.position.z - p.z), k = b.kind;
        if (d < 26 && k !== 'beagle' && night < 0.7) w.audio.cue(/hen|roo/.test(k) ? 'hen' : k === 'sheep' ? 'sheep' : /duck|drake/.test(k) ? 'quack' : 'horse', 1 - d / 30);
      }
    }
    // The stones.
    this.show = Math.max(0, this.show - dt);
    STONES.forEach((_, i) => {
      this.glow[i] = Math.max(this.show > 4 && Math.hypot(p.x - R.x, p.z - R.z) < 40 && this.glow[i] < 0.5 ? 0.45 + 0.35 * Math.sin(w.clock * 2 + i) : 0, this.glow[i] - dt * 0.42);
      this.stoneGlow[i].value += (this.glow[i] * (0.35 + night * 0.9) - this.stoneGlow[i].value) * Math.min(1, dt * 6);
    });
    const ring = Math.hypot(p.x - SECRET.ring.x, p.z - SECRET.ring.z) < 12, u = (this.flakes.material as THREE.ShaderMaterial).uniforms;
    this.flakeOn.value += ((this.show > 0 ? 0.35 + night : 0) - this.flakeOn.value) * Math.min(1, dt * 0.9);
    this.flakes.visible = this.flakeOn.value > 0.01;
    if (this.show > 0) {
      const q = ring ? SECRET.ring : R;
      u.uAt.value.set(q.x, heightAt(q.x, q.z), q.z);
      u.uR.value = ring ? 2.2 : 7;
    }
    if (this.deer) {
      this.deerIn = Math.max(0, this.deerIn - dt);
      const D = this.deer, r = D.root.position, far = Math.hypot(r.x - R.x, r.z - R.z), t = 34 - this.deerIn, walk = this.deerIn > 0 && ((t < 14 && far > 2.6) || t > 25);
      D.on.value += ((this.deerIn > 0 && t < 30 ? 1 : 0) - D.on.value) * Math.min(1, dt * 0.8);
      D.root.visible = D.on.value > 0.02;
      if (walk) {
        const v = 0.95 * dt * 1.0;
        r.x += Math.sin(D.root.rotation.y) * v;
        r.z += Math.cos(D.root.rotation.y) * v;
        r.y = heightAt(r.x, r.z);
      }
      D.play(walk ? 'Walk' : t > 17 && t < 22 ? 'Eating' : 'Idle');
      D.mixer.update(dt);
    }
    // Skimming: the arm swings back and out.
    if (this.wind) {
      this.wind.t += dt;
      const k = Math.sin(this.wind.t * 2.1 - 1.2), a = Math.atan2(PIER.dx, PIER.dz), f = 0.12 + k * 0.38, sd = 0.34 - Math.max(0, k) * 0.12;
      w.doings.hold([null, new THREE.Vector3(p.x + Math.sin(a) * f - Math.cos(a) * sd, p.y + 0.92 + Math.max(0, k) * 0.12, p.z + Math.cos(a) * f + Math.sin(a) * sd)], new THREE.Vector3(p.x + PIER.dx * 9, p.y + 0.5, p.z + PIER.dz * 9), 0.5);
      if (w.moving || this.wind.t > 16) {
        this.wind = null;
        w.company.me?.busyWith(null);
        w.doings.hold(null, null, 0);
      }
    }
    if (this.seat) {
      this.swung += ((w.seat?.kind === 'swing' ? 1 : 0.06) - this.swung) * Math.min(1, dt * 0.35);
      this.sway(new THREE.Vector3());
    }
    // Until you have been anywhere, the land calls now and then.
    if (w.active && !w.visiting && !H.places.length && H.level > 0 && Math.hypot(p.x, p.z) < 76 && !w.seat && w.doings.idle && (this.lure -= dt) < 0) {
      this.lure = 420;
      if (night > 0.5) w.ev.toast('Small lights, far off between the trees to the south. A trail goes that way.');
      else w.ev.toast('Listen. Falling water, a long way off to the north. A trail goes that way.');
    }
    const duck = this.things.get('duck')?.o;
    if (duck) {
      this.swayed = Math.max(0, this.swayed - dt * 1.4);
      duck.position.y = SPRING.level - 0.03 + Math.sin(w.clock * 1.3) * 0.012 - this.swayed * 0.06;
      duck.rotation.set(Math.sin(w.clock * 1.1) * 0.07, w.clock * 0.13, Math.sin(w.clock * 1.7) * 0.05 + this.swayed * 0.3 * Math.sin(w.clock * 14));
    }
    // Sounds of things you have not found yet.
    if (!w.visiting && !w.seat) {
      const near = (id: SecretId, r: number) => (this.things.get(id)?.o ? Math.max(0, 1 - Math.hypot(SECRET[id].x - p.x, SECRET[id].z - p.z) / r) : 0), c = near('clock', 24), ph = near('phone', 38);
      if (c > 0 && Math.floor(w.clock) !== Math.floor(w.clock - dt)) w.audio.cue('tick', c * 1.4);
      if (ph > 0 && (this.ringIn -= dt) < 0) {
        this.ringIn = 5.5;
        w.audio.cue('phone', ph);
      }
    }
    for (const s of this.sites) if (s.root.visible) for (const o of s.root.children) if (o.userData.night) o.visible = night > 0.04;
    this.parcel();
  }
  /** Where the swing has carried you: forward and up. */
  sway(out: THREE.Vector3): number {
    const a = Math.sin(this.w.clock * 1.24) * 0.24 * this.swung * (this.home.settings.motion === 'calm' ? 0.35 : 1);
    if (this.seat) this.seat.rotation.x = a;
    out.set(-Math.sin(SWING.face) * Math.sin(a) * 5.95, 5.95 * (1 - Math.cos(a)), -Math.cos(SWING.face) * Math.sin(a) * 5.95);
    return a;
  }
  /** Your hands on the ropes, left and right. */
  ropes(): [THREE.Vector3, THREE.Vector3] | null {
    const s = this.seat;
    if (!s) return null;
    s.updateMatrixWorld();
    return [0.27, -0.27].map((x) => s.localToWorld(new THREE.Vector3(x, -5.32, 0.02))) as [THREE.Vector3, THREE.Vector3];
  }
  /** Fetch what is near, and let go of what is far. */
  private stream() {
    const w = this.w, p = w.pos, H = this.home;
    for (const s of this.sites) {
      const d = Math.hypot(s.place.x - p.x, s.place.z - p.z);
      if (s.state === 'none' && d < 105) void this.raise(s);
      if (s.root.visible !== d < 150) {
        s.root.visible = d < 150;
        this.stale = 3;
      }
    }
    for (const q of SECRETS) {
      const s = q.id === 'gnome' ? this.gnome : q;
      if (!this.things.has(q.id)) this.things.set(q.id, { o: null, coming: false });
      const t = this.things.get(q.id)!, d = Math.hypot(s.x - p.x, s.z - p.z);
      const wanted = d < 62 || (q.id === 'dog' && H.dog === 2 && Math.hypot(G.x - p.x, G.z - p.z) < 70);
      if (!t.coming && wanted) this.bring(s).catch(() => (t.coming = false));
      if (t.o && q.id !== 'dog') {
        const was = t.o.visible;
        if (q.id === 'gnome') t.o.position.set(s.x, heightAt(s.x, s.z), s.z); // he moves on at midnight
        t.o.visible = d < 80 && (q.id !== 'gnome' || this.seen(s) || d < 9 || H.gnome === today());
        if (was && !t.o.visible) this.stale = 3;
      }
    }
    for (const l of this.locals) {
      const d = Math.hypot(l.f.x - p.x, l.f.z - p.z);
      l.wait -= 0.4;
      if (!l.p && !l.coming && l.wait <= 0 && d < 58 && !w.company.about(l.f.id)) {
        l.coming = true;
        w.company.call(l.f.id).then((q) => {
          l.p = q;
          q.heading = l.f.face;
          q.pose = l.f.pose;
          q.top = l.f.top;
          w.company.group.add(q.root);
          w.restock();
        }).catch(() => (l.wait = 12)).finally(() => (l.coming = false));
      } else if (l.p && d > 80) {
        this.hold(l.p.root);
        w.company.group.remove(l.p.root);
        l.p = null;
        l.greeted = false;
        this.stale = 3;
      }
    }
    if (this.stale > 0 && --this.stale === 0) this.sweep();
    this.pages();
    const at = placeAt(p.x, p.z);
    if (at && this.goal === at.id && H.places.includes(at.id)) this.goal = null;
    if (at !== this.here) {
      this.here = at;
      if (at && w.active) w.ev.deed('beyond');
    }
    if (this.goal === 'home' && Math.hypot(p.x, p.z) < 40) this.goal = null;
    if (at && w.active && !H.places.includes(at.id) && Math.hypot(at.x - p.x, at.z - p.z) < at.r + 1) {
      H.places.push(at.id);
      this.gift(1);
      w.audio.found();
      buzz('good');
      w.ev.arrive(at);
      w.store();
    }
  }
  /** Rounds of streaming left before letting go of pictures. */
  private lure = 75;
  private stale = 0;
  private held = new Set<THREE.Texture>();
  private hold(o: THREE.Object3D) {
    o.traverse((c) => {
      const m = (c as THREE.Mesh).material;
      for (const q of Array.isArray(m) ? m : m ? [m] : []) for (const v of Object.values(q)) if ((v as THREE.Texture)?.isTexture) this.held.add(v as THREE.Texture);
    });
  }
  /** Give back the memory of whatever is no longer in sight. It is all still at hand, and returns by itself when next drawn. */
  private sweep() {
    const now = new Set<THREE.Texture>();
    const look = (o: THREE.Object3D, seen: boolean) => {
      seen &&= o.visible;
      const m = (o as THREE.Mesh).material;
      if (m) for (const q of Array.isArray(m) ? m : [m]) for (const v of Object.values(q)) if ((v as THREE.Texture)?.isTexture && !(v as THREE.Texture & { isRenderTargetTexture?: boolean }).isRenderTargetTexture) (seen ? now : this.held).add(v as THREE.Texture);
      for (const c of o.children) look(c, seen);
    };
    look(this.w.scene, true);
    for (const t of this.held) if (!now.has(t)) t.dispose();
    this.held = now;
  }
  /** Stumps with a notebook on them, and beside each whatever was never delivered. */
  private pages() {
    const w = this.w, p = w.pos, H = this.home;
    for (const f of LEFT) {
      const d = Math.hypot(f.x - p.x, f.z - p.z);
      let l = this.leaves.find((q) => q.id === f.id);
      if (!l) {
        if (d > 60) continue;
        const o = new THREE.Group(), parts: Parts = {}, k = f.x * 3.1;
        log(parts, [0, -0.25, 0], [0.015, 0.45, 0.01], 0.19);
        const stump = w.builds.assemble(parts), book = new THREE.Group();
        const skin = natural(new THREE.MeshLambertMaterial({ color: [0x4b2f1e, 0x2f3b33, 0x3a3044, 0x553a22][Math.floor(Math.abs(k)) % 4] }), { key: 'skin', color: 'diffuseColor.rgb *= .75 + .45 * nNoise(vWP.xz * 55.) ;' }), paper = natural(new THREE.MeshLambertMaterial({ color: 0xd9ccaa }), { key: 'mug' });
        const cover = new THREE.BoxGeometry(0.168, 0.005, 0.225), leaves = new THREE.BoxGeometry(0.156, 0.02, 0.212), strap = new THREE.BoxGeometry(0.012, 0.034, 0.23);
        book.add(new THREE.Mesh(cover, skin), new THREE.Mesh(leaves, paper).translateY(0.0125), new THREE.Mesh(cover, skin).translateY(0.0255), new THREE.Mesh(strap, natural(new THREE.MeshLambertMaterial({ color: 0x8a6a3c }), { key: 'mug' })).translateY(0.0128).translateX(0.05));
        book.position.y = 0.456;
        book.rotation.y = k;
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, color: 0xffd98a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
        halo.position.y = 0.62;
        halo.layers.set(1);
        o.add(stump, book, halo);
        o.traverse((m) => (m as THREE.Mesh).isMesh && (m.castShadow = m.receiveShadow = true));
        o.position.set(f.x, heightAt(f.x, f.z), f.z);
        this.group.add(o);
        l = { ...f, o, book, halo, parcel: null };
        this.leaves.push(l);
        const q = parcelOf(f.id)!, mine = l;
        void w.builds.scan(q.prop).then(() => {
          const g = w.builds.prop(q.prop), a = k + 1.9, x = Math.cos(a) * 0.46, z = Math.sin(a) * 0.46;
          g.scale.multiplyScalar(q.scale);
          g.position.set(x, heightAt(f.x + x, f.z + z) - o.position.y, z);
          g.rotation.y = a;
          o.add(g);
          mine.parcel = g;
        }).catch(() => {});
        w.restock();
      }
      l.o.visible = d < 80 && !w.visiting;
      if (l.parcel) l.parcel.visible = !H.sent.includes(l.id) && H.parcel !== l.id;
      const left = !H.pages.includes(l.id);
      l.halo.visible = left;
      l.halo.scale.setScalar(0.75 + 0.12 * Math.sin(w.clock * 1.7));
    }
  }
  private live(l: Local, dt: number) {
    const w = this.w, q = l.p!, f = l.f, d = Math.hypot(f.x - w.pos.x, f.z - w.pos.z);
    if (f.pose === 'stand') {
      const want = d < 4.5 ? heading(f.x, f.z, w.pos.x, w.pos.z) : f.face;
      q.heading += Math.atan2(Math.sin(want - q.heading), Math.cos(want - q.heading)) * Math.min(1, dt * 1.8);
      if (d > 5 && Math.random() < dt * 0.04) q.act('look');
    } else q.heading = f.face;
    if (q.doing === 'mug' && !w.seat) q.busyWith(null);
    q.gaze = d < 6 && (d < 3.4 || Math.sin(w.clock * 0.4 + f.x) > -0.2) ? w.company.myHead(w.pos) : f.log !== undefined ? this.eye.set(C.x, yard('camp') + 0.7, C.z) : null;
    q.smile = d < 5 ? 0.95 : 0.55;
    q.root.position.set(f.x, f.lift ?? heightAt(f.x, f.z), f.z);
    q.root.visible = d < 78;
    q.update(dt, 0);
  }
  private eye = new THREE.Vector3();
  /** What you are carrying for somebody shows in your hand while it is free. */
  private parcel() {
    const w = this.w, me = w.company.me, q = PARCELS.find((x) => x.from === this.home.parcel) ?? null;
    if (!me) return;
    const free = !w.seat && !w.carrying && !w.boat.aboard && w.doings.idle && !this.wind && !w.sneaking && !w.choosing && !me.playing;
    if (q && free && me.doing === null) {
      const g = new THREE.Group(), o = w.builds.prop(q.prop), b = new THREE.Box3().setFromObject(o), k = Math.min(q.scale, 0.34 / Math.max(0.1, b.max.y - b.min.y));
      o.scale.multiplyScalar(k);
      o.position.y = -(b.max.y - b.min.y) * k * 0.96;
      g.add(o);
      me.busyWith('carry', g);
      this.carried = q;
    } else if (this.carried && (!q || !free) && me.doing === 'carry') {
      me.busyWith(null);
      this.carried = null;
    }
  }
}
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
