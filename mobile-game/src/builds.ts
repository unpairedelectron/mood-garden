// Huts and camp: everything the player can build. Huts are put together from
// logs, planks, stone and thatch; furniture is scanned.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { U, natural } from './env';
import { loader, unpack } from './forest';
import { FINDS } from './finds';
import type { BuildKind, BuildSave } from './state';
import { heightAt } from './terrain';

const ASSETS = `${import.meta.env.BASE_URL}assets/build/`;

export interface BuildDef { kind: BuildKind; name: string; about: string; r: number; max: number }
export const BUILDS: BuildDef[] = [
  { kind: 'cabin', name: 'Log cabin', about: 'Walk in, rest till morning', r: 4.1, max: 5 },
  { kind: 'fire', name: 'Campfire', about: 'Sit through the night with the animals', r: 2.7, max: 5 },
  { kind: 'lantern', name: 'Lantern', about: 'Lights itself at dusk', r: 0.5, max: 16 },
  { kind: 'round', name: 'Stone roundhouse', about: 'Thick walls under a thatched cone', r: 3.7, max: 5 },
  { kind: 'bench', name: 'Bench', about: 'A place to look from', r: 0.8, max: 8 },
  { kind: 'basket', name: 'Feeding basket', about: 'Deer come to graze around it', r: 0.7, max: 4 },
  { kind: 'barrel', name: 'Rain barrel', about: 'For beside the door', r: 0.6, max: 8 },
  { kind: 'table', name: 'Table', about: 'For outdoors', r: 0.8, max: 6 },
  { kind: 'tent', name: 'Canvas tent', about: 'Lie down with your head under the stars', r: 1.7, max: 5 },
  { kind: 'mat', name: 'Blanket', about: 'Sit on the ground, or lie back and look up', r: 1.2, max: 8 },
];
export const BUILD_BY_KIND = Object.fromEntries(BUILDS.map((b) => [b.kind, b])) as Record<BuildKind, BuildDef>;
export const isHut = (k: BuildKind) => k === 'cabin' || k === 'round';

// ---------------------------------------------------------------- geometry
const W = 2.2, D = 2.5, FLOOR = 0.3, DOOR = 0.6, PORCH = 1.5;
const RR = 2.25; // roundhouse radius
type Mat = 'bark' | 'cut' | 'plank' | 'floor' | 'stone' | 'thatch' | 'glass' | 'canvas' | 'plaid' | 'quilt' | 'rope';
export type Parts = Partial<Record<Mat, THREE.BufferGeometry[]>>;

/** Lay a texture so its grain runs along one axis, whatever face it is on. */
export function grain(g: THREE.BufferGeometry, axis: 0 | 1 | 2, scale: number) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const P = [p.getX(i), p.getY(i), p.getZ(i)], N = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const face = N.indexOf(Math.max(...N));
    const v = face === axis ? (axis + 1) % 3 : axis;
    const u = [0, 1, 2].find((q) => q !== face && q !== v)!;
    uv.setXY(i, P[u] * scale, P[v] * scale);
  }
  return g;
}
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, axis: 0 | 1 | 2, scale: number) => grain(new THREE.BoxGeometry(w, h, d).translate(x, y, z), axis, scale);

const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
let logSeed = 1;
export function log(out: Parts, a: [number, number, number], b: [number, number, number], r: number) {
  A.set(...a);
  B.set(...b);
  const len = A.distanceTo(B);
  if (len < 0.05) return;
  logSeed = (logSeed * 16807) % 2147483647;
  const j = logSeed / 2147483647;
  Q.setFromUnitVectors(UP, B.clone().sub(A).normalize());
  const mid = A.clone().add(B).multiplyScalar(0.5);
  const side = new THREE.CylinderGeometry(r * (0.94 + j * 0.1), r, len, 10, 1, true).rotateY(j * 6);
  const uv = side.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.75 + j, (uv.getY(i) * len) / 1.25 + j * 3);
  (out.bark ??= []).push(side.applyQuaternion(Q).translate(mid.x, mid.y, mid.z));
  for (const s of [1, -1]) {
    const cap = new THREE.CircleGeometry(r * 0.97, 10).rotateX(-Math.PI / 2 * s).translate(0, (s * len) / 2, 0);
    const cu = cap.attributes.uv;
    for (let i = 0; i < cu.count; i++) cu.setXY(i, cu.getX(i) * 0.12 + j, cu.getY(i) * 0.12);
    (out.cut ??= []).push(cap.applyQuaternion(Q).translate(mid.x, mid.y, mid.z));
  }
}
function flip(g: THREE.BufferGeometry) {
  const ix = g.index!, n = g.attributes.normal;
  for (let i = 0; i < ix.count; i += 3) {
    const t = ix.getX(i);
    ix.setX(i, ix.getX(i + 1));
    ix.setX(i + 1, t);
  }
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}

function cabin(): Parts {
  const o: Parts = { glass: [] };
  const r = 0.135, step = 0.25, N = 9, over = 0.28;
  o.stone = [box(W * 2 + 0.3, 1.7, D * 2 + 0.3, 0, FLOOR - 0.09 - 0.85, 0, 0, 0.42), box(W * 2 + 0.1, 1.6, PORCH, 0, FLOOR - 0.1 - 0.8, D + PORCH / 2 + 0.1, 0, 0.42), box(1.5, 1.2, 0.5, 0, FLOOR - 0.75, D + PORCH + 0.3, 0, 0.42)];
  o.floor = [box(W * 2, 0.08, D * 2, 0, FLOOR - 0.04, 0, 0, 0.45)];
  o.plank = [box(W * 2 + 0.16, 0.08, PORCH + 0.05, 0, FLOOR - 0.05, D + PORCH / 2 + 0.1, 2, 0.5)];
  for (let i = 0; i < N; i++) {
    const y = FLOOR + r + i * step, y2 = y + step / 2;
    log(o, [-W - over, y, -D], [W + over, y, -D], r);
    if (y < 2.25) {
      log(o, [-W - over, y, D], [-DOOR - 0.04, y, D], r);
      log(o, [DOOR + 0.04, y, D], [W + over, y, D], r);
    } else log(o, [-W - over, y, D], [W + over, y, D], r);
    for (const s of [-1, 1]) {
      if (y2 > 1.15 && y2 < 2) {
        log(o, [s * W, y2, -D - over], [s * W, y2, -0.55], r);
        log(o, [s * W, y2, 0.55], [s * W, y2, D + over], r);
      } else log(o, [s * W, y2, -D - over], [s * W, y2, D + over], r);
    }
  }
  const top = FLOOR + N * step + 0.02, rise = 1.75;
  for (let h = 0.12; h < rise - 0.15; h += step) {
    const hw = W * (1 - h / rise);
    for (const z of [-D, D]) log(o, [-hw - 0.08, top + h, z], [hw + 0.08, top + h, z], r);
  }
  const z0 = -D - 0.5, z1 = D + PORCH + 0.35, zl = z1 - z0, zm = (z0 + z1) / 2;
  const ang = Math.atan2(rise, W), slope = Math.hypot(rise, W) + 0.75;
  o.thatch = [];
  for (const s of [-1, 1]) {
    // Laid flat with the grain down the slope, then tipped into place.
    const place = (g: THREE.BufferGeometry, lift: number) => g.translate((s * slope) / 2, lift, zm).rotateZ(-s * ang).translate(0, top + rise + 0.1, 0);
    o.thatch.push(place(grain(new THREE.BoxGeometry(slope, 0.2, zl, 1, 1, 1), 0, 0.55), 0.14));
    o.thatch.push(place(grain(new THREE.BoxGeometry(slope * 0.52, 0.12, zl - 0.12), 0, 0.55).translate(-s * slope * 0.24, 0, 0), 0.28));
    o.plank.push(place(grain(new THREE.BoxGeometry(slope - 0.1, 0.05, zl - 0.1), 0, 0.5), 0.02));
    log(o, [s * W * 0.5, top + rise * 0.5 - 0.06, z0 + 0.12], [s * W * 0.5, top + rise * 0.5 - 0.06, z1 - 0.12], 0.08);
    log(o, [s * (W - 0.15), FLOOR, D + PORCH - 0.05], [s * (W - 0.15), top + 0.12, D + PORCH - 0.05], 0.1);
    // Windows: frame, cross and a pane that glows after dark.
    const x = s * W;
    for (const z of [-0.55, 0.55]) o.plank.push(box(0.32, 0.86, 0.07, x, 1.6, z, 1, 0.5));
    for (const y of [1.17, 2.03]) o.plank.push(box(0.34, 0.07, 1.2, x, y, 0, 2, 0.5));
    o.plank.push(box(0.05, 0.8, 0.045, x, 1.6, 0, 1, 0.5), box(0.05, 0.045, 1.05, x, 1.6, 0, 2, 0.5));
    o.glass!.push(new THREE.BoxGeometry(0.02, 0.8, 1.06).translate(x, 1.6, 0));
    o.plank.push(box(0.09, 2, 0.34, s * (DOOR + 0.02), FLOOR + 1, D, 1, 0.5));
  }
  log(o, [-W - 0.2, top + 0.1, D + PORCH - 0.05], [W + 0.2, top + 0.1, D + PORCH - 0.05], 0.1);
  o.thatch.push(grain(new THREE.CylinderGeometry(0.2, 0.2, zl + 0.1, 8).rotateX(Math.PI / 2).translate(0, top + rise + 0.32, zm), 2, 0.55));
  o.plank.push(box(DOOR * 2 + 0.3, 0.1, 0.34, 0, 2.32, D, 0, 0.5));
  // The door stands open against the wall.
  o.plank.push(grain(new THREE.BoxGeometry(1.1, 1.92, 0.06), 1, 0.55).translate(0.55, 0, 0).rotateY(-0.35).translate(DOOR + 0.05, FLOOR + 0.98, D + 0.18));
  // Chimney on the back wall.
  o.stone.push(box(0.95, 3.4, 0.6, 1.15, 0.9, -D - 0.42, 1, 0.42), box(0.62, 3, 0.5, 1.15, 3.6, -D - 0.42, 1, 0.42), box(0.76, 0.14, 0.64, 1.15, 5.1, -D - 0.42, 0, 0.42));
  return o;
}

function roundhouse(): Parts {
  const o: Parts = {};
  const gap = 0.3, arc = Math.PI * 2 - gap * 2, h = 2.05, t = 0.34;
  const wall = (r: number, inner: boolean) => {
    const g = new THREE.CylinderGeometry(r, r + (inner ? 0 : 0.06), h + 1.3, 40, 1, true, gap, arc);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * arc * r * 0.42, uv.getY(i) * (h + 1.3) * 0.42);
    g.translate(0, FLOOR + h - (h + 1.3) / 2, 0);
    return inner ? flip(g) : g;
  };
  o.stone = [wall(RR + t, false), wall(RR, true), grain(new THREE.CylinderGeometry(RR + t + 0.12, RR + t + 0.2, 1.7, 32).translate(0, FLOOR - 0.93, 0), 0, 0.42), box(1.5, 1.2, 0.8, 0, FLOOR - 0.75, RR + t + 0.35, 0, 0.42)];
  const jr = RR + t / 2;
  for (const s of [-1, 1]) {
    o.stone.push(box(0.2, h, t + 0.1, s * Math.sin(gap) * jr, FLOOR + h / 2, Math.cos(gap) * jr, 1, 0.42));
    log(o, [s * (Math.sin(gap) * jr - 0.08), FLOOR, Math.cos(gap) * jr + 0.16], [s * (Math.sin(gap) * jr - 0.08), FLOOR + h + 0.05, Math.cos(gap) * jr + 0.16], 0.08);
  }
  log(o, [-1, FLOOR + h + 0.02, Math.cos(gap) * jr + 0.16], [1, FLOOR + h + 0.02, Math.cos(gap) * jr + 0.16], 0.1);
  o.floor = [grain(new THREE.CylinderGeometry(RR + 0.05, RR + 0.05, 0.08, 32).translate(0, FLOOR - 0.04, 0), 0, 0.45)];
  // Cone roof in two courses of thatch; the grain runs from tip to eaves.
  const cone = (r: number, ch: number, y: number, reps: number) => {
    const g = new THREE.ConeGeometry(r, ch, 40, 1, true);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * reps, uv.getY(i) * Math.hypot(r, ch) * 0.55);
    return g.translate(0, y + ch / 2, 0);
  };
  const eave = FLOOR + h - 0.32, R = RR + t + 0.65;
  o.thatch = [cone(R, 2.95, eave, 10), cone(R * 0.55, 1.75, eave + 1.5, 6), grain(new THREE.CylinderGeometry(R, R - 0.1, 0.16, 40, 1, true).translate(0, eave - 0.06, 0), 1, 0.55), grain(new THREE.SphereGeometry(0.24, 10, 8).translate(0, eave + 3.14, 0), 1, 0.55)];
  o.plank = [];
  const under = flip(cone(R - 0.06, 2.8, eave - 0.05, 9));
  o.plank.push(under);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.283 + 0.3;
    log(o, [Math.sin(a) * (R - 0.25), eave + 0.08, Math.cos(a) * (R - 0.25)], [Math.sin(a) * 0.1, eave + 2.55, Math.cos(a) * 0.1], 0.05);
  }
  return o;
}

function campfire(): Parts {
  const o: Parts = {};
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283 + 0.4;
    log(o, [Math.cos(a) * 0.36, 0.12, Math.sin(a) * 0.36], [Math.cos(a + 2.7) * 0.07, 0.52, Math.sin(a + 2.7) * 0.07], 0.05);
  }
  // Three logs to sit on.
  for (const a of [0, 2.1, -2.1]) {
    const x = Math.sin(a) * 2.15, z = Math.cos(a) * 2.15, c = Math.cos(a) * 0.72, s = -Math.sin(a) * 0.72;
    log(o, [x - c, 0.2, z - s], [x + c, 0.2, z + s], 0.21);
  }
  return o;
}

/** A blanket lying loosely: rounded corners, small rucks, a little thickness. */
function blanket(w: number, d: number, x: number, y: number, z: number, scale = 1.3, thick = 0.018) {
  const g = new THREE.PlaneGeometry(w, d, 22, 18).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i), Z = p.getZ(i), ex = Math.abs(X) / (w / 2), ez = Math.abs(Z) / (d / 2), edge = Math.max(ex, ez);
    uv.setXY(i, X * scale, Z * scale);
    const ruck = Math.sin(X * 5 + Z * 2.3 + x) * Math.sin(Z * 4.1 - X * 1.7 + z) * 0.007 + Math.sin(X * 11 + Z * 7) * 0.003;
    p.setXYZ(i, X + Math.sin(Z * 6 + x) * 0.012 * ex, edge > 0.99 ? -0.002 : thick + Math.max(-0.006, ruck), Z + Math.sin(X * 5) * 0.014 * ez);
  }
  g.translate(x, y, z).computeVertexNormals();
  return g;
}
const TENT = { w: 1.15, h: 1.55, d: 1.2 };
function tent(): Parts {
  const { w, h, d } = TENT, o: Parts = { canvas: [], rope: [], plaid: [], quilt: [] };
  for (const z of [-d - 0.02, d + 0.02]) log(o, [0, -0.25, z], [0, h + 0.12, z], 0.032);
  log(o, [0, h - 0.08, -d - 0.12], [0, h - 0.08, d + 0.12], 0.026);
  // Canvas sags a little between ridge and pegs, and lifts at the hem.
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(1, 1, 14, 16), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const t = uv.getY(i), q = uv.getX(i) * 2 - 1, sag = Math.sin(t * Math.PI) * 0.075 * (1 - q * q * 0.75) + Math.sin(q * 9 + t * 4) * 0.007;
      p.setXYZ(i, s * (w * (1 - t) - sag * 0.8), 0.04 + (h - 0.03) * t - sag * 0.55 + (1 - q * q) * 0.02 * t, q * (d + 0.14 - 0.05 * (1 - Math.abs(q))));
      uv.setXY(i, q * 1.6, t * 2.2);
    }
    if (s > 0) flip2(g);
    g.computeVertexNormals();
    o.canvas!.push(g);
    // Front flaps, folded back and tied to the pole side.
    const f = new THREE.PlaneGeometry(1, 1, 6, 12), fp = f.attributes.position, fu = f.attributes.uv;
    for (let i = 0; i < fp.count; i++) {
      const u = fu.getX(i), v = fu.getY(i), y = 0.05 + (h - 0.12) * v, wide = w * (1 - v), fold = 0.34 * (1 - v * 0.75);
      fp.setXYZ(i, s * (wide - u * fold), y, d + 0.1 + Math.sin(u * 8 + v * 3) * 0.035 + u * 0.05);
      fu.setXY(i, u * 0.5, v * 2.1);
    }
    f.computeVertexNormals();
    o.canvas!.push(f);
    for (const z of [-d, 0, d]) {
      const a = [s * w * 0.98, 0.07, z], b = [s * (w + 0.36), -0.03, z * 1.12];
      log(o, [b[0], -0.12, b[2]], [b[0] + s * 0.03, 0.07, b[2]], 0.012);
      o.rope!.push(line(a, b));
    }
  }
  const back = new THREE.BufferGeometry();
  back.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0.03, -d, w, 0.03, -d, 0, h, -d], 3));
  back.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 1, 2], 2));
  back.computeVertexNormals();
  o.canvas!.push(back);
  for (const s of [-1, 1]) {
    o.rope!.push(line([0, h, s * (d + 0.1)], [0, -0.03, s * (d + 1.05)]));
    log(o, [0, -0.12, s * (d + 1.05)], [0, 0.08, s * (d + 1.09)], 0.012);
  }
  // A quilt under, a blanket thrown back, and a roll for the head at the open end.
  o.quilt!.push(blanket(1.15, 2.1, 0, 0.012, 0.05, 1.1, 0.045));
  o.plaid!.push(blanket(1.05, 0.62, 0.02, 0.05, -0.72, 1.3, 0.03));
  o.quilt!.push(pillow(0.52, 0.12, 0.3, 0, 0.1, 0.86));
  return o;
}
function flip2(g: THREE.BufferGeometry) {
  const ix = g.index!;
  for (let i = 0; i < ix.count; i += 3) {
    const t = ix.getX(i);
    ix.setX(i, ix.getX(i + 1));
    ix.setX(i + 1, t);
  }
}
export const line = (a: number[], b: number[]) => new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...(a as [number, number, number])), new THREE.Vector3(...(b as [number, number, number]))), 1, 0.005, 4);
/** A plump cushion. */
function pillow(w: number, h: number, d: number, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d, 10, 4, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const ex = p.getX(i) / (w / 2), ez = p.getZ(i) / (d / 2), k = Math.sqrt(Math.max(0, (1 - ex ** 4) * (1 - ez ** 4)));
    p.setXYZ(i, p.getX(i) * (1 - 0.06 * ez * ez), p.getY(i) * (0.22 + 0.85 * k), p.getZ(i) * (1 - 0.06 * ex * ex));
  }
  g.translate(x, y, z).computeVertexNormals();
  return g;
}
const mat = (): Parts => ({ plaid: [blanket(1.9, 1.55, 0, 0, 0)], quilt: [pillow(0.44, 0.13, 0.34, -0.66, 0.085, -0.34)] });

// ----------------------------------------------------------------- flames
const BILL = `attribute vec2 corner; uniform vec3 uPos; uniform float uTime, uOn; varying vec2 vU;`;
const FLAME_VERT = `${BILL} void main() { vU = corner; vec3 to = normalize(cameraPosition - uPos); vec3 r = normalize(vec3(to.z, 0., -to.x)); vec3 u = normalize(mix(vec3(0., 1., 0.), cross(to, r), .55));
  gl_Position = projectionMatrix * viewMatrix * vec4(uPos + r * corner.x * .62 * uOn + u * (corner.y * 1.5 * uOn - .1), 1.); }`;
const FLAME_FRAG = `varying vec2 vU; uniform float uTime, uOn;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { vec2 p = vU; float t = uTime; float y = p.y;
  p.x += (n(vec2(p.x * 2.5, y * 2.2 - t * 2.1)) - .5) * (.25 + y * 1.1);
  float w = mix(.62, .04, pow(y, .8)) * (.75 + .5 * n(vec2(t * 1.7, y * 1.5 - t)));
  float tongues = n(vec2(p.x * 5., y * 3. - t * 3.4)) * .6 + n(vec2(p.x * 11., y * 6. - t * 5.)) * .4;
  float f = smoothstep(w, w * .15, abs(p.x)) * smoothstep(.02, .14, y) * smoothstep(1., .45, y + (1. - tongues) * .55);
  f *= .45 + tongues;
  vec3 c = mix(vec3(1., .16, .015), vec3(1., .62, .16), smoothstep(.15, .8, f)) * f * 4.2;
  gl_FragColor = vec4(c * uOn, 0.); }`;
const PUFF_VERT = `attribute vec4 aS; uniform vec3 uPos; uniform float uTime, uPx, uOn, uKind, uWind; varying float vA, vK;
void main() { float life = fract(uTime * (uKind < .5 ? .33 : .075) + aS.x); vec3 p = uPos;
  if (uKind < .5) { p += vec3(sin(aS.y * 40. + life * 7.) * .3 * (.3 + life), .3 + life * (1.6 + aS.z * 1.5), cos(aS.w * 40. + life * 6.) * .3 * (.3 + life)); vA = (1. - life) * step(.35, fract(uTime * 3. * aS.z + aS.w)); }
  else { p += vec3(life * life * 2.6 * uWind + sin(aS.y * 9. + life * 4.) * .25 * life, life * 5., life * 1.3 * uWind + cos(aS.z * 9. + life * 3.) * .25 * life); vA = smoothstep(0., .12, life) * (1. - life); }
  vK = aS.w; vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
  gl_PointSize = min((uKind < .5 ? .035 : .3 + life * 1.3) * uPx / max(-mv.z, 2.), 200.); }`;
const PUFF_FRAG = `uniform float uKind, uOn; uniform vec3 uSky, uSunColor; varying float vA, vK;
void main() { float d = length(gl_PointCoord - .5) * 2.; float a = pow(max(1. - d, 0.), uKind < .5 ? .8 : 1.6) * vA * uOn;
  if (uKind < .5) gl_FragColor = vec4(vec3(1., .42, .1) * a * 3., 0.); else { a *= .1; gl_FragColor = vec4((uSky * .8 + uSunColor * .22) * a, a); } }`;
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;

export interface Live { save: BuildSave; root: THREE.Group; y: number; t: number; parts: { o: THREE.Object3D; stage: number; roof: boolean }[]; fire?: { pos: THREE.Vector3; on: { value: number } }; smoke?: { on: { value: number } }; lamp?: THREE.Vector3; glow?: THREE.Mesh }

export class Builds {
  readonly group = new THREE.Group();
  readonly list: Live[] = [];
  readonly fireLight = new THREE.PointLight(new THREE.Color(1, 0.5, 0.2), 0, 21, 1.55);
  readonly lampLight = new THREE.PointLight(new THREE.Color(1, 0.58, 0.26), 0, 9, 1.4);
  /** The lamp inside the nearest hut, so a window is lit and a room is never dead. */
  readonly roomLight = new THREE.PointLight(new THREE.Color(1, 0.62, 0.32), 0, 6.5, 1.2);
  readonly px = { value: 800 };
  onKnock: () => void = () => {};
  private mats = {} as Record<Mat, THREE.Material>;
  /** Woven stuff, shared with what people wear. */
  cloths: Record<string, THREE.Texture> = {};
  /** Flares up when a log goes on: 1 fading to 0. */
  flare = 0;
  private pane = new THREE.MeshBasicMaterial({ color: 0x223040, transparent: true, opacity: 0.35, side: THREE.DoubleSide, fog: false });
  private halo: THREE.ShaderMaterial;
  private bigHalo: THREE.ShaderMaterial;
  private geo = new Map<string, Partial<Record<Mat, THREE.BufferGeometry>>>();
  private scans = new Map<string, THREE.Object3D>();
  private ghost: { kind: BuildKind; root: THREE.Group; ring: THREE.Mesh } | null = null;
  private knockIn = 0;

  constructor() {
    this.group.add(this.fireLight, this.lampLight, this.roomLight);
    this.halo = new THREE.ShaderMaterial({
      ...ADD, uniforms: { uNight: U.uNight, uSize: { value: 1.5 } },
      vertexShader: 'uniform float uSize; varying vec2 vU; varying float vN; void main() { vU = position.xy * 2.; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * uSize; c.z += .15; vN = smoothstep(1., 4.5, -c.z); gl_Position = projectionMatrix * c; }',
      fragmentShader: 'varying vec2 vU; varying float vN; uniform float uNight; void main() { float d = length(vU); float a = pow(max(1. - d, 0.), 3.) * vN * (.12 + .88 * uNight); gl_FragColor = vec4(vec3(1., .56, .2) * a * 1.5, 0.); }',
    });
    this.bigHalo = this.halo.clone();
    this.bigHalo.uniforms = { uNight: U.uNight, uSize: { value: 4.2 } };
  }

  async load(aniso: number) {
    const tl = new THREE.TextureLoader();
    const tex = async (n: string, srgb: boolean) => {
      const t = await tl.loadAsync(`${ASSETS}${n}.webp`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = Math.min(4, aniso);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const [bark, barkN, thatch, thatchN, plank, floor, stone, stoneN] = await Promise.all([tex('bark', true), tex('bark_n', false), tex('thatch', true), tex('thatch_n', false), tex('plank', true), tex('floor', true), tex('stone', true), tex('stone_n', false)]);
    const cloth = await Promise.all(['linen', 'plaid', 'knit'].flatMap((n) => [tex(n, true), tex(`${n}_n`, false)]));
    const [linen, linenN, plaid, plaidN, knit, knitN] = cloth;
    this.cloths = { linen, linen_n: linenN, plaid, plaid_n: plaidN, knit, knit_n: knitN };
    const m = (key: string, map: THREE.Texture, n: THREE.Texture | null, c: [number, number, number], extra = '') =>
      natural(new THREE.MeshLambertMaterial({ map, normalMap: n, color: new THREE.Color(...c), normalScale: new THREE.Vector2(1.2, 1.2) }), { key: `hut-${key}`, color: extra });
    const moss = 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .12, .035), smoothstep(.52, .8, nNoise(vWP.xz * 1.6 + vWP.y)) * smoothstep(.35, .8, vWN.y) * .55);';
    this.mats = {
      bark: m('bark', bark, barkN, [1.25, 1.05, 0.85], 'diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.34)) * vec3(1.2, .98, .76), .6);'),
      cut: m('cut', floor, null, [1.05, 0.95, 0.8]), plank: m('plank', plank, null, [1.9, 1.65, 1.35]), floor: m('floor', floor, null, [0.62, 0.55, 0.47]),
      stone: m('stone', stone, stoneN, [0.85, 0.83, 0.78], moss), thatch: m('thatch', thatch, thatchN, [2.4, 1.85, 1.15], moss), glass: this.pane,
      canvas: natural(new THREE.MeshLambertMaterial({ map: linen, normalMap: linenN, color: new THREE.Color(1.5, 1.24, 0.84), side: THREE.DoubleSide }), {
        // Lit from within by its own small lamp after dark.
        key: 'canvas', light: 'outgoingLight += diffuseColor.rgb * vec3(1., .5, .18) * uNight * .34 + diffuseColor.rgb * uSunColor * .035;',
      }),
      plaid: natural(new THREE.MeshLambertMaterial({ map: plaid, normalMap: plaidN, color: new THREE.Color(1.1, 0.62, 0.42), side: THREE.DoubleSide }), { key: 'plaid' }),
      quilt: natural(new THREE.MeshLambertMaterial({ map: knit, normalMap: knitN, color: new THREE.Color(0.8, 0.72, 0.56), side: THREE.DoubleSide }), { key: 'quilt' }),
      rope: natural(new THREE.MeshLambertMaterial({ color: 0x9a8a6a }), { key: 'rope' }),
    };
    this.geo.set('cabin', this.merge(cabin())).set('round', this.merge(roundhouse())).set('fire', this.merge(campfire())).set('tent', this.merge(tent())).set('mat', this.merge(mat()));
    await Promise.all(['lantern', 'firepit', 'bed', 'table', 'stool', 'barrel', 'bench', 'basket', 'apple', 'sofa', 'pillows', 'hat', 'can', 'pot', 'hatchet', ...FINDS.map((f) => f.prop)].map(async (n) => {
      await this.scan(n);
    }));
  }
  private coming = new Map<string, Promise<void>>();
  /** Fetch a scanned prop, once. */
  scan(n: string, extra?: string): Promise<void> {
    let q = this.coming.get(n);
    if (!q) this.coming.set(n, (q = this.fetchScan(n, extra).catch((e) => {
      this.coming.delete(n);
      throw e;
    })));
    return q;
  }
  private async fetchScan(n: string, extra?: string) {
      const gltf = await loader.loadAsync(`${ASSETS}${n}.glb`);
      const g = new THREE.Group(), box3 = new THREE.Box3();
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((o) => {
        const src = o as THREE.Mesh;
        if (!src.isMesh) return;
        const old = src.material as THREE.MeshStandardMaterial, glass = /glass/.test(old.name);
        const mat = glass ? this.pane : natural(new THREE.MeshLambertMaterial({ map: old.map, normalMap: old.normalMap, color: n === 'pillows' ? 0xa8998a : 0xffffff, side: old.side }), extra ? { key: `camp-${n}`, color: extra } : { key: 'camp' });
        const me = new THREE.Mesh(unpack(src), mat);
        me.castShadow = me.receiveShadow = !glass;
        me.geometry.computeBoundingBox();
        box3.union(me.geometry.boundingBox!);
        g.add(me);
      });
      const c = box3.getCenter(new THREE.Vector3());
      // The scanned bench is a tall one; bring it down to sitting height.
      for (const o of g.children) (o as THREE.Mesh).geometry.translate(-c.x, -box3.min.y, -c.z).scale(1, n === 'bench' ? 0.74 : 1, 1);
      this.scans.set(n, g);
  }
  /** Joinery made on the spot, from the same timber, thatch and cloth as the huts. */
  assemble(p: Parts): THREE.Group {
    const g = new THREE.Group(), m = this.merge(p);
    for (const k of Object.keys(m) as Mat[]) {
      const o = new THREE.Mesh(m[k]!, this.mats[k]);
      o.castShadow = o.receiveShadow = k !== 'glass';
      g.add(o);
    }
    return g;
  }
  private merge(p: Parts) {
    const o: Partial<Record<Mat, THREE.BufferGeometry>> = {};
    for (const k of Object.keys(p) as Mat[]) if (p[k]!.length) o[k] = mergeGeometries(p[k]!.map((g) => (g.index ? g.toNonIndexed() : g)))!;
    return o;
  }
  /** A scanned prop, for use elsewhere (friends carry the lantern). */
  prop(name: string) {
    return this.scans.get(name)!.clone();
  }

  private make(kind: BuildKind): Pick<Live, 'root' | 'parts' | 'lamp' | 'glow'> {
    const root = new THREE.Group();
    const parts: Live['parts'] = [];
    const g = this.geo.get(kind);
    const stage: Record<Mat, number> = { stone: 0, floor: 0.2, bark: 0.25, cut: 0.25, plank: 0.55, glass: 0.62, thatch: 0.72, canvas: 0.3, rope: 0.6, plaid: 0.8, quilt: 0.75 };
    if (g) for (const k of Object.keys(g) as Mat[]) {
      const me = new THREE.Mesh(g[k]!, this.mats[k]);
      me.castShadow = me.receiveShadow = k !== 'glass';
      root.add(me);
      if (kind === 'mat') me.userData.drape = true;
      parts.push({ o: me, stage: stage[k], roof: k === 'thatch' });
    }
    const add = (n: string, x: number, y: number, z: number, yaw = 0, s = 1, st = 0.85) => {
      const o = this.prop(n);
      o.position.set(x, y, z);
      o.rotation.y = yaw;
      o.scale.setScalar(s);
      root.add(o);
      parts.push({ o, stage: st, roof: false });
    };
    let lamp: THREE.Vector3 | undefined;
    if (kind === 'cabin') {
      add('bed', -1.05, FLOOR, -D + 0.68);
      // Nothing fancy: a wooden settle along one wall, a blanket on the boards to sprawl on.
      add('sofa', W - 0.5, FLOOR, 0.55, -Math.PI / 2, 0.8);
      add('pillows', W - 0.42, FLOOR + 0.45, 1.22, -Math.PI / 2 + 0.3, 0.62);
      add('table', 1.6, FLOOR, -1.12, Math.PI / 2);
      add('basket', 0.42, FLOOR, -2.02);
      add('lantern', 1.6, FLOOR + 0.53, -1.36, 0.5, 0.7);
      add('boombox', 1.64, FLOOR + 0.53, -0.95, -Math.PI / 2, 0.58);
      add('pillows', -1.72, FLOOR, 0.72, Math.PI / 2, 0.8);
      this.lay(root, parts, 'plaid', blanket(1.95, 1.4, -0.72, FLOOR + 0.002, 0.72));
      add('barrel', -W + 0.35, FLOOR, D + 0.6, 0, 0.85);
      lamp = new THREE.Vector3(1.6, FLOOR + 0.7, -1.36);
    } else if (kind === 'round') {
      add('bed', 0, FLOOR, -1.45);
      add('stool', 1.35, FLOOR, 0.2, 1, 1.6);
      add('lantern', 1.35, FLOOR + 0.28, 0.2, 0.3, 0.85);
      add('barrel', -1.55, FLOOR, 0.35, 0, 0.8);
      this.lay(root, parts, 'plaid', blanket(1.6, 1.15, 0.05, FLOOR + 0.002, 0.45));
      lamp = new THREE.Vector3(1.35, FLOOR + 0.48, 0.2);
    } else if (kind === 'tent') {
      add('lantern', 0.42, 0.02, 1.5, 0.5, 0.8);
      add('pot', -0.6, 0, 1.62, 0.7, 0.8);
      lamp = new THREE.Vector3(0.42, 0.2, 1.5);
    } else if (kind === 'mat') add('basket', 0.72, 0, -0.52, 0.4, 0.62);
    else if (kind === 'fire') add('firepit', 0, -0.04, 0, 0, 0.8, 0);
    else if (kind === 'lantern') {
      const post: Parts = {};
      log(post, [0, -0.3, 0], [0, 1.55, 0], 0.055);
      log(post, [0, 1.48, -0.08], [0, 1.48, 0.42], 0.035);
      const pg = this.merge(post);
      for (const k of ['bark', 'cut'] as const) {
        const me = new THREE.Mesh(pg[k]!, this.mats[k]);
        me.castShadow = true;
        root.add(me);
        parts.push({ o: me, stage: 0, roof: false });
      }
      add('lantern', 0, 1.03, 0.34, 0, 1, 0.4);
      lamp = new THREE.Vector3(0, 1.2, 0.34);
    } else add(kind, 0, 0, 0, 0, 1, 0);
    let glow: THREE.Mesh | undefined;
    if (lamp) {
      glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), isHut(kind) ? this.bigHalo : this.halo);
      glow.position.copy(lamp);
      glow.layers.set(1);
      root.add(glow);
    }
    return { root, parts, lamp, glow };
  }

  private lay(root: THREE.Group, parts: Live['parts'], k: Mat, g: THREE.BufferGeometry) {
    const o = new THREE.Mesh(g, this.mats[k]);
    o.receiveShadow = true;
    root.add(o);
    parts.push({ o, stage: 0.85, roof: false });
  }
  /** Height a build sits at: clear of the highest ground under it. */
  private seat(kind: BuildKind, x: number, z: number, rot: number) {
    if (!isHut(kind)) return heightAt(x, z);
    let y = -1e9;
    const c = Math.cos(rot), s = Math.sin(rot);
    for (const lx of [-W, 0, W]) for (const lz of [-D, 0, D, D + PORCH]) y = Math.max(y, heightAt(x + lx * c + lz * s, z - lx * s + lz * c));
    return y - 0.02;
  }

  sync(saves: BuildSave[]) {
    for (let i = this.list.length - 1; i >= 0; i--) if (!saves.includes(this.list[i].save)) this.group.remove(this.list.splice(i, 1)[0].root);
    for (const s of saves) {
      if (this.list.some((l) => l.save === s)) continue;
      const y = this.seat(s.kind, s.x, s.z, s.rot), made = this.make(s.kind);
      made.root.position.set(s.x, y, s.z);
      made.root.rotation.y = s.rot;
      const live: Live = { save: s, y, t: Date.now() - s.made < 1500 ? 0 : 1, ...made };
      made.root.updateMatrixWorld(true);
      // Blankets follow the ground they lie on.
      made.root.traverse((o) => {
        const me = o as THREE.Mesh;
        if (!me.userData.drape) return;
        const g = me.geometry.clone(), p = g.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(me.matrixWorld);
          p.setY(i, p.getY(i) + heightAt(v.x, v.z) - y + 0.025);
        }
        g.computeVertexNormals();
        me.geometry = g;
      });
      if (live.lamp) live.lamp = live.lamp.clone().applyMatrix4(made.root.matrixWorld);
      if (s.kind === 'fire') {
        const pos = new THREE.Vector3(s.x, y + 0.2, s.z), on = { value: 1 };
        live.fire = { pos, on };
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(12).fill(0), 3));
        g.setAttribute('corner', new THREE.Float32BufferAttribute([-1, 0, 1, 0, -1, 1, 1, 1], 2));
        g.setIndex([0, 1, 2, 1, 3, 2]);
        const flame = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, uniforms: { uPos: { value: pos }, uTime: U.uTime, uOn: on } }));
        flame.frustumCulled = false;
        flame.renderOrder = 4;
        made.root.add(flame, this.puffs(26, pos, on, 0), this.puffs(12, pos.clone().setY(y + 1), on, 1));
      } else if (s.kind === 'cabin') {
        const on = { value: 0 };
        live.smoke = { on };
        made.root.add(this.puffs(12, new THREE.Vector3(1.15, 5.2, -D - 0.42).applyMatrix4(made.root.matrixWorld), on, 1));
      }
      this.group.add(made.root);
      this.list.push(live);
    }
  }
  puffs(n: number, pos: THREE.Vector3, on: { value: number }, kind: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aS', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, Math.random), 4));
    const p = new THREE.Points(g, new THREE.ShaderMaterial({ ...ADD, vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG, uniforms: { ...U, uPos: { value: pos }, uPx: this.px, uOn: on, uKind: { value: kind } } }));
    p.frustumCulled = false;
    p.renderOrder = 5;
    p.layers.set(1);
    return p;
  }

  update(dt: number, p: THREE.Vector3) {
    const night = U.uNight.value, dark = Math.max(night, U.uWet.value * 0.4);
    this.pane.color.setRGB(0.05 + 2.3 * dark, 0.07 + 1.1 * dark, 0.1 + 0.32 * dark);
    this.pane.opacity = 0.3 + 0.5 * night;
    this.flare = Math.max(0, this.flare - dt / 9);
    let fire: Live | null = null, lamp: Live | null = null, fd = 45, ld = this.carry ? 3 : 40;
    for (const l of this.list) {
      if (l.t < 1) {
        const was = l.t;
        l.t = Math.min(1, l.t + dt / (isHut(l.save.kind) ? 5 : 1.2));
        for (const q of l.parts) {
          const k = Math.min(1, Math.max(0, (l.t - q.stage) / 0.28)), e = 1 - Math.pow(1 - k, 3);
          q.o.visible = k > 0;
          if (q.roof) q.o.position.y = (1 - e) * 2.2;
          else if (q.stage < 0.8) q.o.scale.y = Math.max(0.02, e);
        }
        this.knockIn -= dt;
        if (this.knockIn <= 0 && was < 0.95) {
          this.knockIn = 0.16 + Math.random() * 0.22;
          this.onKnock();
        }
      }
      if (l.glow) l.glow.visible = l.t >= 1;
      if (l.smoke) l.smoke.on.value = l.t >= 1 ? 0.25 + 0.75 * night : 0;
      const d = Math.hypot(l.save.x - p.x, l.save.z - p.z);
      if (l.fire) {
        // Rain damps a fire, it never puts it out.
        l.fire.on.value = l.t * (1 - U.uWet.value * 0.3) * (1 + (l === this.fed ? this.flare * 0.45 : 0));
        if (d < fd) { fd = d; fire = l; }
      }
      const dl = isHut(l.save.kind) ? d * 0.5 : d; // a lit doorway matters more than a lamp post
      if (l.lamp && l.t >= 1 && dl < ld) { ld = dl; lamp = l; }
    }
    const t = U.uTime.value, flick = 0.86 + 0.1 * Math.sin(t * 11) * Math.sin(t * 7.3) + 0.08 * Math.sin(t * 23 + 1);
    const f = (fire as Live | null)?.fire, reach = f ? Math.min(1, (45 - fd) / 10) * f.on.value : 0;
    if (f && this.breath !== 1) f.on.value *= this.breath;
    if (f) this.fireLight.position.copy(f.pos).y += 0.75;
    this.fireLight.intensity = reach * this.breath * flick * (2 + night * 10);
    if (f) U.uFire.value.set(f.pos.x, f.pos.y + 0.9, f.pos.z, reach * flick * (0.04 + night * 0.6));
    else U.uFire.value.w = 0;
    let spot = (lamp as Live | null)?.lamp ?? null;
    for (const q of this.lanterns) {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < ld) { ld = d; spot = q; }
    }
    const L = spot ?? this.carry;
    if (L) this.lampLight.position.copy(L).y += 0.12;
    this.lampLight.intensity = L ? Math.min(1, (40 - (spot ? ld : 0)) / 8) * (0.8 + dark * 6.5) : 0;
    let room: Live | null = null, rd = 34;
    for (const l of this.list) if (isHut(l.save.kind) && l.t >= 1) {
      const d = Math.hypot(l.save.x - p.x, l.save.z - p.z);
      if (d < rd) { rd = d; room = l; }
    }
    if (room) this.roomLight.position.set(room.save.x, room.y + 1.75, room.save.z);
    this.roomLight.intensity = room ? Math.min(1, (34 - rd) / 8) * (1.1 + dark * 5.5) : 0;
    this.fireAt = f ? f.pos : null;
    /** 0..1, how loud the nearest fire is. */
    this.fireNear = f ? Math.max(0, 1 - fd / 11) : 0;
  }
  /** The fire that was last given a log. */
  fed: Live | null = null;
  /** A stick with bark on it, lying along z from the hand. */
  stick(len: number, r: number) {
    const g = new THREE.Group(), p: Parts = {};
    log(p, [0, 0, -0.1], [0, 0, len], r);
    const m = this.merge(p);
    for (const k of ['bark', 'cut'] as const) g.add(new THREE.Mesh(m[k]!, this.mats[k]));
    return g;
  }
  /** Lanterns that stand somewhere without having been built by you. */
  readonly lanterns: THREE.Vector3[] = [];
  fireNear = 0;
  fireAt: THREE.Vector3 | null = null;
  /** A lamp in someone's hand, or null. */
  carry: THREE.Vector3 | null = null;
  /** Swells and sinks the fire while you breathe with it; 1 is ordinary. */
  breath = 1;

  /** Shared scanned materials, for the boat and jetty. */
  wood(k: 'plank' | 'bark') {
    return this.mats[k];
  }
  // ------------------------------------------------------------- questions
  /** From a build's own floor plan to the world. */
  spot(l: { save: BuildSave }, a: number, b: number): [number, number] {
    const c = Math.cos(l.save.rot), s = Math.sin(l.save.rot);
    return [l.save.x + a * c + b * s, l.save.z - a * s + b * c];
  }
  /** Whether a point is indoors with a little air between it and the wall. */
  airy(l: Live, x: number, z: number): boolean {
    const [a, b] = this.local(l, x, z);
    return l.save.kind === 'cabin' ? Math.abs(a) < W - 0.28 && Math.abs(b) < D - 0.28 : Math.hypot(a, b) < RR - 0.25;
  }
  private local(l: { save: BuildSave }, x: number, z: number): [number, number] {
    const dx = x - l.save.x, dz = z - l.save.z, c = Math.cos(l.save.rot), s = Math.sin(l.save.rot);
    return [dx * c - dz * s, dx * s + dz * c];
  }
  /** The hut you are standing in, if any. */
  inside(x: number, z: number): Live | null {
    for (const l of this.list) {
      const [a, b] = this.local(l, x, z);
      if (l.save.kind === 'cabin' ? Math.abs(a) < W && Math.abs(b) < D : l.save.kind === 'round' && Math.hypot(a, b) < RR) return l;
    }
    return null;
  }
  /** Ground height, or the floor of a hut or its step. */
  floorAt(x: number, z: number): number {
    const h = heightAt(x, z);
    for (const l of this.list) {
      if (!isHut(l.save.kind)) continue;
      const [a, b] = this.local(l, x, z), cab = l.save.kind === 'cabin';
      if (cab ? Math.abs(a) < W + 0.1 && b > -D && b < D + PORCH + 0.1 : Math.hypot(a, b) < RR + 0.4) return Math.max(h, l.y + FLOOR);
      if (Math.abs(a) < 0.85 && b > 0 && b < (cab ? D + PORCH + 0.6 : RR + 1.1)) return Math.max(h, l.y + FLOOR / 2);
    }
    return h;
  }
  onFloor(x: number, z: number) {
    return this.floorAt(x, z) > heightAt(x, z) + 0.04;
  }
  /** What stops the walker: walls with a gap at the door. */
  walls(): [number, number, number][] {
    const o: [number, number, number][] = [];
    for (const l of this.list) {
      const { kind, x, z, rot } = l.save, c = Math.cos(rot), s = Math.sin(rot);
      const put = (a: number, b: number, r: number) => o.push([x + a * c + b * s, z - a * s + b * c, r]);
      if (kind === 'cabin') {
        for (let a = -W; a <= W + 0.01; a += 0.275) {
          put(a, -D, 0.17);
          if (Math.abs(a) > DOOR + 0.1) put(a, D, 0.17);
        }
        for (let b = -D; b <= D + 0.01; b += 0.278) for (const q of [-W, W]) put(q, b, 0.17);
        put(-1.6, -D + 0.68, 0.45); put(-0.6, -D + 0.68, 0.45); put(1.6, -1.12, 0.35); put(1.7, -0.15, 0.36); put(1.7, 0.55, 0.36); put(1.7, 1.25, 0.36); put(0.42, -2.02, 0.2);
        for (const q of [-1, 1]) put(q * (W - 0.15), D + PORCH - 0.05, 0.12);
      } else if (kind === 'round') {
        for (let a = 0.42; a < 5.87; a += 0.11) put(Math.sin(a) * (RR + 0.17), Math.cos(a) * (RR + 0.17), 0.2);
        put(-0.5, -1.45, 0.45); put(0.5, -1.45, 0.45); put(1.35, 0.2, 0.22); put(-1.55, 0.35, 0.35);
      } else if (kind === 'fire') {
        put(0, 0, 0.62);
        for (const a of [0, 2.1, -2.1]) for (const k of [-0.5, 0, 0.5]) put(Math.sin(a) * 2.15 + Math.cos(a) * k, Math.cos(a) * 2.15 - Math.sin(a) * k, 0.18);
      } else if (kind === 'tent') {
        for (let b = -1.2; b <= 1.21; b += 0.24) for (const q of [-1, 1]) put(q * 0.95, b, 0.2);
        for (let a = -0.7; a <= 0.71; a += 0.24) put(a, -1.2, 0.18);
      } else if (kind !== 'mat') put(0, 0, kind === 'lantern' ? 0.07 : kind === 'bench' ? 0.45 : 0.35);
    }
    return o;
  }
  /** Rough footprints for trees, plants and animals to keep out of: [x, z, radius]. */
  footprints(): [number, number, number][] {
    return this.list.map((l) => {
      const f = l.save.kind === 'cabin' ? 0.7 : 0, r = isHut(l.save.kind) ? 3.6 : l.save.kind === 'fire' ? 2.5 : l.save.kind === 'tent' ? 1.7 : l.save.kind === 'mat' ? 1.15 : 0.5;
      return [l.save.x + Math.sin(l.save.rot) * f, l.save.z + Math.cos(l.save.rot) * f, r];
    });
  }
  nearest(kinds: BuildKind[], x: number, z: number, max: number): Live | null {
    let best: Live | null = null;
    for (const l of this.list) {
      const d = Math.hypot(l.save.x - x, l.save.z - z);
      if (kinds.includes(l.save.kind) && d < max) { max = d; best = l; }
    }
    return best;
  }

  // ----------------------------------------------------------------- ghost
  setGhost(kind: BuildKind | null) {
    if (this.ghost) this.group.remove(this.ghost.root, this.ghost.ring);
    this.ghost = null;
    if (!kind) return;
    const { root } = this.make(kind);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(BUILD_BY_KIND[kind].r, BUILD_BY_KIND[kind].r + 0.16, 56).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthTest: false, fog: false, depthWrite: false }),
    );
    ring.renderOrder = 8;
    this.group.add(root, ring);
    this.ghost = { kind, root, ring };
  }
  moveGhost(x: number, z: number, rot: number, ok: boolean) {
    const g = this.ghost;
    if (!g) return;
    const y = this.seat(g.kind, x, z, rot);
    g.root.position.set(x, y, z);
    g.root.rotation.y = rot;
    g.ring.position.set(x, y + 0.12, z);
    (g.ring.material as THREE.MeshBasicMaterial).color.set(ok ? 0xffe2a0 : 0xff5a48);
  }
}
