// The land: rolling ground, a pond and a lookout hill. Shared by the CPU
// (walking, placement) and the GPU (grass sits on the same height map).

import * as THREE from 'three';
import { PLACE, PLACES } from './places';

export const WORLD = 480;
/** The part that remembers where you walked: your own forest. */
export const HOME = 280;
const N = 448;

export const HILL = { x: 41, z: -38, r: 27, h: 8.5 };

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The land before anybody levelled a yard or the water found its bed. */
function rolling(x: number, z: number): number {
  let h = 0, amp = 1, f = 0.018;
  for (let o = 0; o < 4; o++) {
    h += (vnoise(x * f + 31, z * f + 17) - 0.5) * amp;
    amp *= 0.45;
    f *= 2.1;
  }
  // The clearing in the middle stays nearly level; the land rolls more toward the edges.
  const r = Math.hypot(x, z);
  h *= 1.2 + Math.min(1, r / 70) * 3.2;
  const dh = Math.hypot(x - HILL.x, z - HILL.z) / HILL.r;
  if (dh < 1) h += HILL.h * Math.pow(1 - dh * dh, 2);
  return h;
}

export interface Water { id: string; x: number; z: number; r: number; level: number }
export const POND: Water = { id: 'pond', x: -27, z: -31, r: 13.5, level: -0.55 };
const YARD = new Map(PLACES.map((p) => [p.id, rolling(p.x, p.z) + p.lift]));
/** Ground level of a place. */
export const yard = (id: keyof typeof PLACE) => YARD.get(id)!;
export const LAKE: Water = { id: 'lake', x: -165, z: -10, r: 33, level: yard('lake') - 0.75 };
export const POOL: Water = { id: 'pool', x: 10, z: -164, r: 5.6, level: yard('falls') - 0.5 };
export const SPRING: Water = { id: 'spring', x: -118.5, z: 116.5, r: 4.6, level: yard('springs') - 0.32 };
export const WATERS = [POND, LAKE, POOL, SPRING];
/** Where the falls come over: the cliff runs east and west of here, with a dry room behind the water. */
export const CLIFF = { x: 10, z: -169.5, h: 11.5 };

const reach = (w: Water, x: number, z: number) => {
  const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz);
  if (d > w.r * 1.3 + 22) return d - w.r;
  const a = Math.atan2(dz, dx);
  return d - w.r * (1 + 0.13 * Math.sin(a * 2 + 0.7) + 0.08 * Math.sin(a * 3 + 2.1) + 0.04 * Math.sin(a * 7));
};
/** The nearest water, pond or lake. */
export function waterAt(x: number, z: number): Water {
  let best = POND, m = 1e9;
  for (const w of WATERS) {
    const d = reach(w, x, z);
    if (d < m) [m, best] = [d, w];
  }
  return best;
}
/** Distance to the nearest wobbly shoreline; negative is in the water. */
export const shore = (x: number, z: number): number => Math.min(reach(POND, x, z), reach(LAKE, x, z), reach(POOL, x, z), reach(SPRING, x, z));

export function heightAt(x: number, z: number): number {
  let h = rolling(x, z);
  const r = Math.hypot(x, z);
  // Hills close the land in, far out.
  if (r > 200) h += smooth(202, 244, r) * (13 + 7 * Math.sin(Math.atan2(z, x) * 9)) + Math.max(0, r - 244) * 0.12;
  if (r > 70) for (const p of PLACES) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + p.skirt) h += (YARD.get(p.id)! - h) * (1 - smooth(p.r, p.r + p.skirt, d));
  }
  if (z < CLIFF.z + 6 && Math.abs(x - CLIFF.x) < 62) {
    const dx = x - CLIFF.x, back = CLIFF.z - z, room = 1 - Math.hypot(dx / 5.6, (back - 3) / 5.4);
    const wall = smooth(0, 2.6, back + Math.sin(x * 0.35) * 1.2 - 1) * (1 - smooth(20, 60, Math.abs(dx)));
    h += CLIFF.h * wall * (1 - smooth(-0.12, 0.2, room));
  }
  // Ease the ground down to the water and scoop out the bed.
  const s = shore(x, z);
  if (s < 11) {
    const w = waterAt(x, z), wide = Math.min(11, w.r * 0.8 + 0.6), bank = w.level + 0.12 + Math.max(0, s) * 0.09;
    // Behind the falls the bank ends at the rock.
    const k = (1 - smooth(1, wide, s)) * (w === POOL ? smooth(CLIFF.z - 4, CLIFF.z + 1, z) : 1);
    h += (bank - h) * k;
    if (s < 0.6) h -= smooth(0.6, -6, s) * 1.5;
  }
  return h;
}

/** Half-float height map so vertex shaders can sit grass on the ground. G = wetness of the shore. */
export function heightTexture(): THREE.DataTexture {
  const data = new Uint16Array(N * N * 4);
  const F = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N - 0.5) * WORLD;
      const z = ((j + 0.5) / N - 0.5) * WORLD;
      const k = (j * N + i) * 4;
      data[k] = F(heightAt(x, z));
      data[k + 1] = F(Math.min(20, Math.max(-20, shore(x, z))));
    }
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** The ground in square tiles, so that only those in view are drawn. */
export function terrainTiles(): THREE.BufferGeometry[] {
  const T = 4, S = 64, n = T * S, step = WORLD / n, H = new Float32Array((n + 3) * (n + 3));
  const at = (i: number, j: number) => H[(j + 1) * (n + 3) + i + 1];
  for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) H[(j + 1) * (n + 3) + i + 1] = heightAt(i * step - WORLD / 2, j * step - WORLD / 2);
  const index: number[] = [];
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const a = j * (S + 1) + i, b = a + S + 1;
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const v = new THREE.Vector3(), out: THREE.BufferGeometry[] = [];
  for (let q = 0; q < T * T; q++) {
    const ox = (q % T) * S, oz = Math.floor(q / T) * S, P: number[] = [], Q: number[] = [], uv: number[] = [];
    for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) {
      const a = ox + i, b = oz + j;
      P.push(a * step - WORLD / 2, at(a, b), b * step - WORLD / 2);
      v.set(at(a - 1, b) - at(a + 1, b), 2 * step, at(a, b - 1) - at(a, b + 1)).normalize();
      Q.push(v.x, v.y, v.z);
      uv.push(a / n, 1 - b / n);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeBoundingSphere();
    out.push(g);
  }
  return out;
}

/** Keep a spot out of the water: slides it straight out to the bank if needed. */
export function dry(x: number, z: number, margin = 1.5): [number, number] {
  const s = shore(x, z);
  if (s >= margin) return [x, z];
  const w = waterAt(x, z), dx = x - w.x, dz = z - w.z;
  const d = Math.hypot(dx, dz) || 1;
  const k = (d + margin - s) / d;
  return [w.x + dx * k, w.z + dz * k];
}
