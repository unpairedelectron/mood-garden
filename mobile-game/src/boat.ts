// A small clinker rowing boat at the edge of the pond, with a plank jetty.
// Built from the same scanned planks as the huts.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { POND, heightAt, shore } from './terrain';

const LEN = 3.5, HALF = 0.66;
/** Half-width and height of the hull at u (0 stern .. 1 bow). */
const beam = (u: number) => HALF * (u < 0.45 ? 0.74 + 0.26 * Math.sin((u / 0.45) * Math.PI * 0.5) : Math.pow(Math.max(0, Math.cos(((u - 0.45) / 0.55) * Math.PI * 0.5)), 0.72));
const sheer = (u: number) => 0.34 + 0.2 * Math.pow(Math.abs(u - 0.42) * 1.72, 2.2);
const keel = (u: number) => -0.2 + 0.34 * Math.pow(Math.max(0, (u - 0.62) / 0.38), 2.4);

function hull(inset: number): THREE.BufferGeometry {
  const P: number[] = [], UV: number[] = [], I: number[] = [], NU = 26, STRAKES = 5;
  // Each strake overlaps the one below, like the real thing.
  for (const side of [-1, 1]) for (let s = 0; s < STRAKES; s++) {
    const base = P.length / 3;
    for (let i = 0; i <= NU; i++) {
      const u = i / NU;
      for (const [v, lap] of [[s / STRAKES, 0.016], [(s + 1) / STRAKES, 0]]) {
        const a = v * Math.PI * 0.5, w = Math.max(0, beam(u) - inset);
        const x = (Math.pow(Math.sin(a), 0.72) * w + (inset ? 0 : lap)) * side;
        const y = keel(u) + inset * 0.8 + (sheer(u) - keel(u) - inset * 0.8) * (1 - Math.pow(Math.cos(a), 1.25));
        P.push(x, y, (u - 0.5) * LEN);
        UV.push(v * 0.55 + s * 0.31, u * 1.7);
      }
      if (i < NU) {
        const k = base + i * 2;
        if ((side > 0) === !inset) I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
        else I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
function slab(w: number, h: number, d: number, x: number, y: number, z: number, along: 'x' | 'z') {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (along === 'x' ? p.getZ(i) : p.getX(i)) * 0.6 + p.getY(i) * 0.4, (along === 'x' ? p.getX(i) : p.getZ(i)) * 0.5);
  return g;
}

/** Where the boat is tied up, and the jetty that leads to it. */
const DIR = Math.atan2(7, 10);
const edge = (() => {
  let r = POND.r * 1.5;
  while (r > 1 && shore(POND.x + Math.cos(DIR) * r, POND.z + Math.sin(DIR) * r) > 0) r -= 0.1;
  return r;
})();
export const JETTY = { x: POND.x + Math.cos(DIR) * (edge + 1.1), z: POND.z + Math.sin(DIR) * (edge + 1.1) };
const MOOR = { x: POND.x + Math.cos(DIR) * (edge - 3.4) - Math.sin(DIR) * 1.35, z: POND.z + Math.sin(DIR) * (edge - 3.4) + Math.cos(DIR) * 1.35, yaw: -DIR - Math.PI / 2 };
const DECK = POND.level + 0.42;

export class Boat {
  readonly root = new THREE.Group();
  readonly jetty = new THREE.Group();
  /** x, z and how fast it moves, for ripples in the pond. */
  readonly wake = { value: new THREE.Vector3(MOOR.x, MOOR.z, 0) };
  x = MOOR.x;
  z = MOOR.z;
  yaw = MOOR.yaw;
  speed = 0;
  aboard = false;
  onStroke: () => void = () => {};
  private oars: THREE.Group[] = [];
  private stroke = 0;
  private bob = 0;

  build(plank: THREE.Material, bark: THREE.Material, lantern: THREE.Object3D) {
    const wood = (plank as THREE.MeshLambertMaterial).clone() as THREE.MeshLambertMaterial;
    wood.side = THREE.DoubleSide;
    wood.onBeforeCompile = plank.onBeforeCompile;
    wood.customProgramCacheKey = plank.customProgramCacheKey;
    const rail = [-1, 1].map((s) => {
      const c = new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => { const u = i / 14; return new THREE.Vector3(s * (beam(u) - 0.005), sheer(u), (u - 0.5) * LEN); }));
      return new THREE.TubeGeometry(c, 28, 0.027, 6);
    });
    const parts = [
      hull(0), hull(0.045), ...rail,
      slab(HALF * 1.42, sheer(0) + 0.14, 0.045, 0, (sheer(0) - 0.14) / 2 + 0.03, -LEN / 2, 'x'),
      slab(0.92, 0.035, LEN * 0.72, 0, 0.035, -0.2, 'z'), // floorboards sit above the waterline, so no water shows inside
      slab(0.5, 0.035, 0.6, 0, 0.055, 1.15, 'z'),
      slab(beam(0.36) * 2 - 0.03, 0.04, 0.27, 0, 0.27, -0.42, 'x'), slab(beam(0.68) * 2 - 0.03, 0.04, 0.24, 0, 0.29, 0.62, 'x'), slab(beam(0.08) * 2 - 0.05, 0.04, 0.34, 0, 0.27, -1.45, 'x'),
    ].map((g) => (g.index ? g.toNonIndexed() : g));
    const body = new THREE.Mesh(mergeGeometries(parts)!, wood);
    body.castShadow = body.receiveShadow = true;
    this.root.add(body);
    for (const s of [-1, 1]) {
      const o = new THREE.Group();
      const shaft = new THREE.CylinderGeometry(0.021, 0.025, 2.15, 7).rotateZ(Math.PI / 2).translate(s * 0.62, 0, 0);
      const blade = new THREE.BoxGeometry(0.52, 0.13, 0.018).translate(s * 1.86, 0, 0);
      const oar = new THREE.Mesh(mergeGeometries([shaft.toNonIndexed(), blade.toNonIndexed()])!, wood);
      oar.castShadow = true;
      o.position.set(s * (HALF - 0.02), 0.4, 0.02);
      o.add(oar);
      this.oars.push(o);
      this.root.add(o);
    }
    lantern.scale.multiplyScalar(0.72);
    lantern.position.set(0, 0.31, 1.28);
    this.root.add(lantern);

    // ---- the jetty: planks on posts, running out over the water
    const deck: THREE.BufferGeometry[] = [];
    const L = 5.4;
    for (let i = 0; i < 25; i++) deck.push(slab(1.05 + ((i * 7) % 5) * 0.014, 0.045, 0.195, ((i * 13) % 7) * 0.006 - 0.02, ((i * 5) % 3) * 0.004, -L / 2 + (i + 0.5) * (L / 25), 'x'));
    for (const s of [-1, 1]) deck.push(slab(0.09, 0.11, L, s * 0.42, -0.08, 0, 'z'));
    const planks = new THREE.Mesh(mergeGeometries(deck)!, plank);
    const posts = new THREE.Mesh(mergeGeometries([-1, 1].flatMap((s) => [-2.45, -0.4, 1.7].map((z, i) => new THREE.CylinderGeometry(0.062, 0.07, i ? 2.3 : 2.85, 9).translate(s * 0.53, i ? -1.03 : -0.75, z))))!, bark);
    for (const m of [planks, posts]) m.castShadow = m.receiveShadow = true;
    this.jetty.add(planks, posts);
    this.jetty.position.set(POND.x + Math.cos(DIR) * (edge - 1.5), DECK - 0.02, POND.z + Math.sin(DIR) * (edge - 1.5));
    this.jetty.rotation.y = Math.PI / 2 - DIR + Math.PI;
    this.settle(0);
  }
  /** Height of the jetty under a point, or null. */
  deckAt(x: number, z: number): number | null {
    const dx = x - this.jetty.position.x, dz = z - this.jetty.position.z;
    const along = dx * Math.cos(DIR) + dz * Math.sin(DIR), across = -dx * Math.sin(DIR) + dz * Math.cos(DIR);
    return Math.abs(across) < 0.56 && Math.abs(along) < 2.75 ? DECK : null;
  }
  near(x: number, z: number) {
    return Math.hypot(x - this.x, z - this.z) < 3.3;
  }
  /** Back where it belongs, with the oars shipped. */
  home() {
    this.x = MOOR.x;
    this.z = MOOR.z;
    this.yaw = MOOR.yaw;
    this.speed = 0;
    this.aboard = false;
  }
  /** Row toward (tx, tz); both zero lets it glide. */
  row(dt: number, tx: number, tz: number) {
    const pull = Math.min(1, Math.hypot(tx, tz));
    if (pull > 0.12) {
      const want = Math.atan2(tx, tz);
      const da = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
      this.yaw += Math.max(-0.75, Math.min(0.75, da * 1.3)) * dt;
      const was = Math.floor(this.stroke);
      this.stroke += dt * (0.32 + pull * 0.22);
      if (Math.floor(this.stroke) !== was) this.onStroke();
      const s = this.stroke % 1;
      if (s < 0.45) this.speed += pull * Math.max(0.15, Math.cos(da)) * Math.sin((s / 0.45) * Math.PI) * 1.75 * dt;
    }
    this.speed *= Math.exp(-dt * 0.42);
    let nx = this.x + Math.sin(this.yaw) * this.speed * dt, nz = this.z + Math.cos(this.yaw) * this.speed * dt;
    // The hull slides along the bank and the jetty instead of climbing them.
    const out = shore(nx, nz) + 1.55;
    if (out > 0) {
      const a = Math.atan2(nz - POND.z, nx - POND.x);
      nx -= Math.cos(a) * out;
      nz -= Math.sin(a) * out;
      this.speed *= Math.exp(-dt * 2.2);
    }
    const dx = nx - this.jetty.position.x, dz = nz - this.jetty.position.z;
    const along = dx * Math.cos(DIR) + dz * Math.sin(DIR), across = -dx * Math.sin(DIR) + dz * Math.cos(DIR);
    if (along > -3.9 && Math.abs(across) < 1.3) {
      const push = Math.min((across < 0 ? -1 : 1) * 1.3 - across, 9);
      nx += -Math.sin(DIR) * push * Math.min(1, dt * 5);
      nz += Math.cos(DIR) * push * Math.min(1, dt * 5);
    }
    this.x = nx;
    this.z = nz;
  }
  settle(dt: number) {
    this.bob += dt;
    const t = this.bob, s = this.stroke % 1, rowing = this.aboard && this.speed > 0.08;
    this.root.position.set(this.x, POND.level + 0.055 + Math.sin(t * 1.1) * 0.012, this.z);
    this.root.rotation.set(Math.sin(t * 0.8) * 0.012 - Math.min(0.03, this.speed * 0.02), this.yaw, Math.sin(t * 0.93 + 1) * 0.022, 'YXZ');
    this.oars.forEach((o, i) => {
      const side = i ? 1 : -1;
      // Drive with the blade in the water, then lift and swing back; at rest the oars trail.
      const sweep = rowing ? Math.cos(Math.min(1, s / 0.45) * Math.PI) * (s < 0.45 ? 1 : 0) + (s >= 0.45 ? -Math.cos(((s - 0.45) / 0.55) * Math.PI) : 0) : -1.5;
      const dip = rowing ? (s < 0.45 ? -0.2 : 0.05 + 0.1 * Math.sin(((s - 0.45) / 0.55) * Math.PI)) : 0.03;
      o.rotation.y += (sweep * 0.5 * side * -1 - o.rotation.y) * Math.min(1, dt * 9 + (dt ? 0 : 1));
      o.rotation.z += (dip * side - o.rotation.z) * Math.min(1, dt * 9 + (dt ? 0 : 1));
    });
    this.wake.value.set(this.x, this.z, Math.min(1, this.speed));
  }
  /** Where the rower holds the oars, left and right. */
  grips(): [THREE.Vector3, THREE.Vector3] {
    this.root.updateMatrixWorld(true);
    const at = (o: THREE.Group, s: number) => o.localToWorld(new THREE.Vector3(-s * 0.4, 0.02, 0));
    return [at(this.oars[1], 1), at(this.oars[0], -1)];
  }
  /** Dry land beside the jetty, for stepping ashore. */
  static ashore(): [number, number] {
    return [JETTY.x, JETTY.z];
  }
  static ground = () => heightAt(JETTY.x, JETTY.z);
}
