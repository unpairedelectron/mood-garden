// The land: rolling ground, a pond and a lookout hill. Shared by the CPU
// (walking, placement) and the GPU (grass sits on the same height map).

import * as THREE from 'three';

export const WORLD = 280;
const N = 256;

export const POND = { x: -27, z: -31, r: 13.5, level: -0.55 };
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

/** Distance to the pond's wobbly shoreline; negative is in the water. */
export function shore(x: number, z: number): number {
  const dx = x - POND.x, dz = z - POND.z;
  const a = Math.atan2(dz, dx);
  const r = POND.r * (1 + 0.13 * Math.sin(a * 2 + 0.7) + 0.08 * Math.sin(a * 3 + 2.1) + 0.04 * Math.sin(a * 7));
  return Math.hypot(dx, dz) - r;
}

export function heightAt(x: number, z: number): number {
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
  // Ease the ground down to the water and scoop out the bed.
  const s = shore(x, z);
  if (s < 11) {
    const bank = POND.level + 0.12 + Math.max(0, s) * 0.09;
    h += (bank - h) * (1 - smooth(1, 11, s));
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

export function terrainGeometry(): THREE.BufferGeometry {
  const seg = 150;
  const g = new THREE.PlaneGeometry(WORLD, WORLD, seg, seg);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  return g;
}

/** Keep a spot out of the water: slides it straight out to the bank if needed. */
export function dry(x: number, z: number, margin = 1.5): [number, number] {
  const s = shore(x, z);
  if (s >= margin) return [x, z];
  const dx = x - POND.x, dz = z - POND.z;
  const d = Math.hypot(dx, dz) || 1;
  const k = (d + margin - s) / d;
  return [POND.x + dx * k, POND.z + dz * k];
}
