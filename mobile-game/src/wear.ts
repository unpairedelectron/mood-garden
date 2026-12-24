// Things to wear. Knitwear and shawls are shaped from each person's own body, so
// they sit and move properly on all twelve; hats and headphones are measured to
// the head and its hair.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PersonId } from './cast';
import { natural } from './env';
import { FILL, type People, type Person } from './people';
import { suits, wearCode, type Wear } from './wearing';

const TINT: Record<Wear['dye'], [number, number, number]> = { oat: [1.05, 0.86, 0.6], moss: [0.3, 0.38, 0.14], rust: [0.72, 0.23, 0.09], dusk: [0.24, 0.32, 0.5] };

const AZ = 40, EL = 18;
/** One person measured as built: metres, upright, facing +z. */
interface Fit {
  eye: THREE.Vector3; eyeHalf: number; centre: THREE.Vector3;
  /** How far head and hair reach from the centre, by direction. */
  reach: Float32Array;
  neck: THREE.Vector3; shoulder: number;
  shawl: THREE.BufferGeometry; bones: string[]; inverses: THREE.Matrix4[]; inv: Map<string, THREE.Matrix4>;
}
const V = new THREE.Vector3();

function measure(root: THREE.Object3D): Fit {
  root.updateMatrixWorld(true);
  const bone = (n: string) => root.getObjectByName(`Bip01_${n}`)!, at = (n: string) => bone(n).getWorldPosition(new THREE.Vector3());
  const L = at('LEye'), R = at('REye'), eye = L.clone().add(R).multiplyScalar(0.5), centre = new THREE.Vector3(0, eye.y + 0.02, eye.z - 0.085);
  const inv = new Map<string, THREE.Matrix4>();
  root.traverse((o) => (o as THREE.Bone).isBone && inv.set(o.name, o.matrixWorld.clone().invert()));
  const reach = new Float32Array(AZ * (EL + 1));
  let shawl: THREE.BufferGeometry | null = null, bones: string[] = [], inverses: THREE.Matrix4[] = [];
  const shoulder = at('L_UpperArm').y, neck = at('Neck'), arm = Math.abs(at('L_UpperArm').x);
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const kind = (m.material as THREE.Material).name, p = m.geometry.attributes.position;
    const pos = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      m.getVertexPosition(i, V).applyMatrix4(m.matrixWorld).toArray(pos, i * 3);
      if (kind === 'eye' || pos[i * 3 + 1] < eye.y - 0.03) continue;
      // Spread each point a little so no direction is left empty.
      V.sub(centre);
      const d = V.length(), a = Math.atan2(V.x, V.z), e = Math.acos(Math.min(1, Math.max(-1, V.y / d))) / (Math.PI * 0.62) * EL;
      const ai = Math.round((a / (Math.PI * 2)) * AZ);
      for (let q = -1; q <= 1; q++) for (let w = -1; w <= 1; w++) {
        const ei = Math.round(e) + w, k = ((ai + q + AZ * 2) % AZ) + Math.min(EL, Math.max(0, ei)) * AZ;
        if (ei >= -1 && ei <= EL) reach[k] = Math.max(reach[k], d);
      }
    }
    if (kind !== 'body' || shawl) return;
    bones = m.skeleton.bones.map((b) => b.name);
    inverses = m.skeleton.bones.map((b) => inv.get(b.name)!.clone());
    shawl = drape(m.geometry, pos, shoulder, neck, arm);
  });
  // Smooth over single strands and fill gaps.
  for (let n = 0; n < 3; n++) {
    const was = reach.slice();
    for (let e = 0; e <= EL; e++) for (let a = 0; a < AZ; a++) {
      let s = 0, c = 0;
      for (const [q, w] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const v = was[((a + q + AZ) % AZ) + Math.min(EL, Math.max(0, e + w)) * AZ];
        if (v > 0) { s += v; c++; }
      }
      reach[a + e * AZ] = Math.max(was[a + e * AZ] * 0.985, c ? s / c : 0.11);
    }
  }
  return { eye, eyeHalf: Math.abs(L.x - R.x) / 2, centre, reach, neck, shoulder, shawl: shawl!, bones, inverses, inv };
}

/** A cloth laid over the shoulders: the body's own surface, relaxed and lifted. */
function drape(src: THREE.BufferGeometry, pos: Float32Array, shoulder: number, neck: THREE.Vector3, arm: number): THREE.BufferGeometry {
  const ix = src.index!, si = src.attributes.skinIndex, sw = src.attributes.skinWeight, ids = new Map<string, number>(), of = new Map<number, number>();
  const P: number[] = [], from: number[] = [], tri: number[] = [];
  const low = shoulder - 0.5, out = arm + 0.2, high = neck.y + 0.035;
  const id = (v: number) => {
    let q = of.get(v);
    if (q === undefined) {
      const k = [0, 1, 2].map((c) => Math.round(pos[v * 3 + c] * 400)).join();
      q = ids.get(k);
      if (q === undefined) {
        ids.set(k, (q = from.length));
        from.push(v);
        P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      }
      of.set(v, q);
    }
    return q;
  };
  for (let i = 0; i < ix.count; i += 3) {
    const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    if (!t.every((v) => pos[v * 3 + 1] > low && pos[v * 3 + 1] < high && Math.abs(pos[v * 3]) < out)) continue;
    const [a, b, c] = t.map(id);
    if (a !== b && b !== c && a !== c) tri.push(a, b, c);
  }
  const n = from.length, near: Set<number>[] = Array.from({ length: n }, () => new Set());
  for (let i = 0; i < tri.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    near[tri[i + a]].add(tri[i + b]);
    near[tri[i + b]].add(tri[i + a]);
  }
  let cur = Float32Array.from(P);
  const relax = (times: number, k: number) => {
    for (let r = 0; r < times; r++) {
      const nx = cur.slice();
      near.forEach((s, i) => {
        if (s.size < 3) return;
        for (let c = 0; c < 3; c++) {
          let m = 0;
          for (const j of s) m += cur[j * 3 + c];
          nx[i * 3 + c] += (m / s.size - cur[i * 3 + c]) * k;
        }
      });
      cur = nx;
    }
  };
  // The way out of the body at each point, before anything is smoothed.
  const raw = new THREE.BufferGeometry();
  raw.setAttribute('position', new THREE.BufferAttribute(cur.slice(), 3));
  raw.setIndex(tri);
  raw.computeVertexNormals();
  const B = raw.attributes.normal.array;
  relax(16, 0.6);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(cur, 3));
  g.setIndex(tri);
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let i = 0; i < n; i++) {
    // Never inside the clothes underneath; looser toward the hem.
    const y = P[i * 3 + 1], lift = 0.024 + 0.02 * Math.min(1, Math.max(0, (shoulder - y) / 0.35)), fold = Math.sin(P[i * 3] * 46 + y * 9) * 0.004;
    for (let c = 0; c < 3; c++) {
      const nn = N.getComponent(i, c), sunk = Math.max(0, (P[i * 3] - cur[i * 3]) * N.getX(i) + (P[i * 3 + 1] - cur[i * 3 + 1]) * N.getY(i) + (P[i * 3 + 2] - cur[i * 3 + 2]) * N.getZ(i));
      cur[i * 3 + c] += nn * (lift + fold + sunk);
    }
  }
  relax(6, 0.5);
  // Wherever smoothing pulled the cloth back into the clothes, lift it clear again.
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < n; i++) {
      const d = (cur[i * 3] - P[i * 3]) * B[i * 3] + (cur[i * 3 + 1] - P[i * 3 + 1]) * B[i * 3 + 1] + (cur[i * 3 + 2] - P[i * 3 + 2]) * B[i * 3 + 2], short = 0.021 - d;
      if (short > 0) for (let c = 0; c < 3; c++) cur[i * 3 + c] += B[i * 3 + c] * short;
    }
    if (r < 2) relax(1, 0.35);
  }
  g.setAttribute('position', new THREE.BufferAttribute(cur, 3));
  g.computeVertexNormals();
  const J = new Uint16Array(n * 4), W = new Float32Array(n * 4), uv = new Float32Array(n * 2), cut = new Float32Array(n * 3);
  from.forEach((v, i) => {
    let sum = 0;
    for (let c = 0; c < 4; c++) {
      J[i * 4 + c] = si.getComponent(v, c);
      sum += W[i * 4 + c] = sw.getComponent(v, c);
    }
    for (let c = 0; c < 4; c++) W[i * 4 + c] /= sum || 1;
    const x = cur[i * 3], y = cur[i * 3 + 1], z = cur[i * 3 + 2];
    // Woven on the bias, as a square cloth folded corner to corner lies.
    uv[i * 2] = (x * 0.8 + y * 0.6) * 3.1;
    uv[i * 2 + 1] = (y * 0.8 - x * 0.6) * 3.1;
    cut.set([x, y - shoulder, z - neck.z], i * 3);
  });
  g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('cut', new THREE.BufferAttribute(cut, 3));
  return g;
}

const LIGHT = `{ vec3 wn = normalize(inverseTransformDirection(normal, viewMatrix)); vec3 V = normalize(cameraPosition - vWP);
  outgoingLight += diffuseColor.rgb * (uSky * .8 + uSunColor * vec3(.1, .085, .07)) * uFill * (.35 + .65 * max(dot(wn, normalize(V + vec3(0., .5, 0.))), 0.));
  outgoingLight += diffuseColor.rgb * (uSky * .6 + uSunColor * .06) * pow(1. - max(dot(wn, V), 0.), 3.) * .6; }`;

export class Wardrobe {
  private fits = new Map<PersonId, Promise<Fit>>();
  private maps: Record<string, THREE.Texture> = {};
  private mats = new Map<string, THREE.Material>();
  private on = new WeakMap<Person, { key: string; parts: THREE.Object3D[] }>();
  private people: People;
  private prop: (n: string) => THREE.Object3D;
  constructor(people: People, prop: (n: string) => THREE.Object3D) {
    this.people = people;
    this.prop = prop;
  }
  use(maps: Record<string, THREE.Texture>) {
    this.maps = maps;
  }
  private fit(id: PersonId) {
    let f = this.fits.get(id);
    if (!f) {
      f = this.people.model(id).then(measure);
      f.catch(() => this.fits.delete(id));
      this.fits.set(id, f);
    }
    return f;
  }
  private mat(kind: 'knit' | 'plaid' | 'shawl' | 'dark' | 'metal' | 'petals', dye: Wear['dye']) {
    const key = `${kind}-${dye}`;
    let m = this.mats.get(key);
    if (m) return m;
    const cloth = kind === 'knit' || kind === 'plaid' || kind === 'shawl', c = cloth ? TINT[dye] : ([1, 1, 1] as const), map = kind === 'knit' ? 'knit' : 'plaid';
    m = natural(
      new THREE.MeshStandardMaterial({
        color: kind === 'dark' ? new THREE.Color(0.022, 0.02, 0.019) : kind === 'metal' ? new THREE.Color(0.32, 0.27, 0.2) : new THREE.Color(...c).multiplyScalar(kind === 'knit' ? 0.85 : 1.5),
        map: cloth ? this.maps[map] : null, normalMap: cloth ? this.maps[`${map}_n`] : null, normalScale: new THREE.Vector2(1.6, 1.6),
        roughness: kind === 'dark' ? 0.55 : kind === 'metal' ? 0.35 : 0.95, metalness: kind === 'metal' ? 0.6 : 0, side: cloth || kind === 'petals' ? THREE.DoubleSide : THREE.FrontSide, vertexColors: kind === 'petals',
      }),
      {
        key: `wear-${kind}`, uniforms: { uFill: FILL }, light: LIGHT,
        vertexHead: kind === 'shawl' ? 'attribute vec3 cut; varying vec3 vCut;' : '', begin: kind === 'shawl' ? 'vCut = cut;' : '',
        fragmentHead: `uniform vec3 uSky, uGround; uniform float uFill;${kind === 'shawl' ? 'varying vec3 vCut;' : ''}`,
        // The hem hangs in a soft point front and back, short over the arms, with a fringe.
        color: kind === 'shawl' ? `{ float ax = abs(vCut.x); float hem = -.4 + ax * .78 + (vCut.z > 0. ? .0 : -.03); float open = vCut.z > 0. ? smoothstep(.02, .36, -vCut.y) * .03 : 0.;
          float strand = step(.42, fract((vCut.x * 1.2 + vCut.z) * 95.)); float edge = vCut.y - hem;
          if (edge < -.045 * strand || ax > .335 || (vCut.z > .03 && ax < open)) discard;
          diffuseColor.rgb *= mix(.62, 1., smoothstep(-.045, .012, edge)) * mix(.82, 1., smoothstep(.0, .02, ax - open + (vCut.z > .03 ? 0. : 1.))); }` : '',
      },
    );
    this.mats.set(key, m);
    return m;
  }

  /** Put these things on someone, replacing what they wore. */
  async dress(p: Person, all: Wear) {
    const w = suits(p.def.id, all);
    const key = wearCode(w);
    if (this.on.get(p)?.key === key) return;
    const f = key === '0000' ? null : await this.fit(p.def.id), was = this.on.get(p);
    for (const o of was?.parts ?? []) o.removeFromParent();
    const parts: THREE.Object3D[] = [];
    this.on.set(p, { key, parts });
    if (!f) return;
    // Built in standing space, then handed to the bone it rides on.
    const ride = (name: string, o: THREE.Object3D) => {
      const g = new THREE.Group();
      g.add(o);
      g.matrixAutoUpdate = false;
      g.matrix.copy(f.inv.get(`Bip01_${name}`)!);
      p.bone(name).add(g);
      parts.push(g);
      o.traverse((q) => {
        q.castShadow = true;
        q.frustumCulled = false;
      });
    };
    if (w.head === 'phones') ride('Head', this.phones(f, w.dye));
    else if (w.head === 'beanie') ride('Head', this.beanie(f, w.dye));
    else if (w.head === 'hat') ride('Head', this.hat(f));
    else if (w.head === 'crown') ride('Head', this.crown(f));
    if (w.face === 'glasses') ride('Head', this.glasses(f));
    if (w.neck === 'scarf') ride('Spine2', this.scarf(f, w.dye));
    else if (w.neck === 'shawl') {
      const m = new THREE.SkinnedMesh(f.shawl, this.mat('shawl', w.dye));
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      p.root.add(m);
      p.root.updateMatrixWorld(true);
      m.bind(new THREE.Skeleton(f.bones.map((n) => p.root.getObjectByName(n) as THREE.Bone), f.inverses), new THREE.Matrix4());
      parts.push(m);
    }
  }
  /** Reach of the head in a direction: angle round from the front, and down from the crown (radians). */
  private at(f: Fit, a: number, e: number) {
    const x = (((a / (Math.PI * 2)) * AZ) % AZ + AZ) % AZ, y = Math.min(EL - 0.001, (e / (Math.PI * 0.62)) * EL), x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const g = (q: number, r: number) => f.reach[(q % AZ) + r * AZ];
    return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy;
  }
  private dir(f: Fit, a: number, e: number, more: number, out = new THREE.Vector3()) {
    const r = this.at(f, a, e) + more;
    return out.set(Math.sin(a) * Math.sin(e) * r, Math.cos(e) * r, Math.cos(a) * Math.sin(e) * r).add(f.centre);
  }

  private beanie(f: Fit, dye: Wear['dye']) {
    const g = new THREE.Group(), U = 56, R = 16, pos: number[] = [], uv: number[] = [], ix: number[] = [];
    // Pulled down over the ears and the back of the head, clear of the brow.
    const rim = (a: number) => 1.12 + 0.34 * (0.5 - 0.5 * Math.cos(a)) + 0.1 * Math.sin(a) ** 2;
    for (let i = 0; i <= R; i++) for (let j = 0; j <= U; j++) {
      const a = (j / U) * Math.PI * 2, e = (i / R) * rim(a), slouch = 0.012 + 0.018 * Math.max(0, 1 - i / (R * 0.6)) + 0.0025 * Math.sin(a * 22) * (i / R);
      this.dir(f, a, e, slouch, V);
      if (i < 5) V.z -= (1 - i / 5) * 0.012;
      pos.push(V.x, V.y, V.z);
      uv.push((j / U) * 5, (i / R) * 1.8);
      if (i < R && j < U) {
        const q = i * (U + 1) + j;
        ix.push(q, q + U + 1, q + 1, q + 1, q + U + 1, q + U + 2);
      }
    }
    const cap = new THREE.BufferGeometry();
    cap.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    cap.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    cap.setIndex(ix);
    cap.computeVertexNormals();
    // A turned-up cuff.
    const rib: number[] = [], ruv: number[] = [], rix: number[] = [], K = 9;
    for (let j = 0; j <= U * 2; j++) for (let k = 0; k <= K; k++) {
      const a = (j / (U * 2)) * Math.PI * 2, t = (k / K) * Math.PI, e = rim(a) - 0.3 * (0.5 + 0.5 * Math.cos(t)) + 0.012;
      this.dir(f, a, Math.max(0.1, e), 0.0125 + Math.sin(t) * 0.006 + (j % 2) * 0.002, V);
      rib.push(V.x, V.y, V.z);
      ruv.push((j / (U * 2)) * 6, (k / K) * 0.5);
      if (j < U * 2 && k < K) {
        const q = j * (K + 1) + k;
        rix.push(q, q + K + 1, q + 1, q + 1, q + K + 1, q + K + 2);
      }
    }
    const cuff = new THREE.BufferGeometry();
    cuff.setAttribute('position', new THREE.Float32BufferAttribute(rib, 3));
    cuff.setAttribute('uv', new THREE.Float32BufferAttribute(ruv, 2));
    cuff.setIndex(rix);
    cuff.computeVertexNormals();
    const m = this.mat('knit', dye);
    g.add(new THREE.Mesh(cap, m), new THREE.Mesh(cuff, m));
    return g;
  }

  private phones(f: Fit, dye: Wear['dye']) {
    const g = new THREE.Group(), ear = new THREE.Vector3(0, f.eye.y - 0.018, f.eye.z - 0.098), side = Math.PI / 2;
    const w = Math.max(this.at(f, side + 0.2, Math.PI * 0.55), this.at(f, -side - 0.2, Math.PI * 0.55)) - 0.002, h = this.at(f, 0, 0) + f.centre.y - ear.y + 0.008;
    const arc = new THREE.CatmullRomCurve3(Array.from({ length: 21 }, (_, i) => {
      const t = (i / 20) * Math.PI, c = Math.cos(t), s = Math.sin(t);
      return new THREE.Vector3(Math.sign(c) * Math.abs(c) ** 0.8 * (w + 0.014), ear.y + 0.012 + s ** 0.85 * (h - 0.012), ear.z + 0.004);
    }));
    const band = new THREE.TubeGeometry(arc, 48, 0.0065, 8), pad = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc.getPoints(30).slice(9, 22).map((v) => v.setY(v.y - 0.003))), 24, 0.011, 8);
    // The band is a flat strip, wider front to back.
    for (const q of [band, pad]) {
      const p = q.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, ear.z + 0.004 + (p.getZ(i) - ear.z - 0.004) * 1.9);
      q.computeVertexNormals();
    }
    g.add(new THREE.Mesh(band, this.mat('metal', dye)), new THREE.Mesh(pad, this.mat('knit', dye)));
    const cushion = new THREE.LatheGeometry([[0.018, 0], [0.036, 0.001], [0.043, 0.007], [0.043, 0.014], [0.037, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
    const shell = new THREE.LatheGeometry([[0.04, 0.018], [0.041, 0.026], [0.036, 0.036], [0.022, 0.04], [0, 0.041]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
    const ring = new THREE.TorusGeometry(0.027, 0.0018, 6, 28).rotateX(Math.PI / 2).translate(0, 0.0395, 0);
    for (const s of [1, -1]) {
      const cup = new THREE.Group();
      cup.add(new THREE.Mesh(cushion, this.mat('dark', dye)), new THREE.Mesh(shell, this.mat('metal', dye)), new THREE.Mesh(ring, this.mat('dark', dye)));
      cup.rotation.z = -s * Math.PI / 2 + s * 0.07;
      cup.scale.set(1.12, 1, 0.98);
      cup.position.set(s * (w - 0.012), ear.y, ear.z);
      g.add(cup);
    }
    return g;
  }

  private hat(f: Fit) {
    const o = this.prop('hat'), b = new THREE.Box3().setFromObject(o), size = b.getSize(new THREE.Vector3()), g = new THREE.Group();
    // Wide enough for the hair at the brim, resting a finger above the brow.
    let w = 0;
    for (let i = 0; i < 12; i++) w = Math.max(w, this.at(f, (i / 12) * 6.283, 1.2));
    const s = (w * 2 + 0.012) / (Math.min(size.x, size.z) * 0.56);
    o.scale.multiplyScalar(s);
    g.add(o);
    g.position.set(0, Math.max(f.eye.y + 0.03, f.centre.y + this.at(f, 0, 0) - size.y * s * 0.97), f.centre.z - 0.004);
    g.rotation.x = -0.1;
    return g;
  }

  private crown(f: Fit) {
    const parts: THREE.BufferGeometry[] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const add = (g: THREE.BufferGeometry, c: number[], tip = c) => {
      const h = g.index ? g.toNonIndexed() : g, n = h.attributes.position.count, col = new Float32Array(n * 3), uv = h.attributes.uv;
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) col[i * 3 + k] = c[k] + (tip[k] - c[k]) * (uv ? uv.getY(i) : 0);
      h.setAttribute('color', new THREE.BufferAttribute(col, 3));
      for (const k of Object.keys(h.attributes)) if (!['position', 'normal', 'color'].includes(k)) h.deleteAttribute(k);
      parts.push(h);
    };
    const petal = (l: number, w: number, bend: number) => {
      const g = new THREE.PlaneGeometry(w, l, 4, 5).translate(0, l / 2, 0), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = p.getY(i) / l;
        p.setX(i, p.getX(i) * Math.sin(Math.PI * (0.16 + 0.8 * t)) ** 0.7);
        p.setZ(i, bend * t * t + Math.abs(p.getX(i)) * 0.3);
      }
      g.computeVertexNormals();
      return g;
    };
    const spot = (a: number, lift: number) => this.dir(f, a, 1.02 + 0.16 * (0.5 - 0.5 * Math.cos(a)) + lift, 0.008);
    const ring = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => spot((i / 24) * 6.283, 0)), true), 60, 0.004, 5, true);
    add(ring, [0.09, 0.06, 0.03]);
    for (let i = 0; i < 74; i++) {
      const a = (i / 74) * 6.283 + r() * 0.05, at = spot(a, (r() - 0.5) * 0.1), out = at.clone().sub(f.centre).normalize();
      const g = petal(0.024 + r() * 0.014, 0.011, 0.007).rotateX(0.5 + r() * 0.5).rotateY(r() * 6.28);
      g.applyQuaternion(q.setFromUnitVectors(up, out)).translate(at.x, at.y, at.z);
      const k = 0.7 + r() * 0.6;
      add(g, [0.045 * k, 0.085 * k, 0.02 * k], [0.12 * k, 0.19 * k, 0.05 * k]);
    }
    const hues = [[0.85, 0.82, 0.72], [0.8, 0.5, 0.14], [0.42, 0.36, 0.72], [0.78, 0.38, 0.36]];
    for (let i = 0; i < 19; i++) {
      const a = (i / 19) * 6.283 + (r() - 0.5) * 0.16, at = spot(a, (r() - 0.5) * 0.08), out = at.clone().sub(f.centre).normalize(), size = 0.0105 + r() * 0.007, hue = hues[Math.floor(r() * 4)], many = hue === hues[0] ? 11 : 6;
      at.addScaledVector(out, 0.009);
      q.setFromUnitVectors(up, out);
      for (let k = 0; k < many; k++) add(petal(size, size * (many > 8 ? 0.4 : 0.72), 0.003).rotateX(1.15 + (r() - 0.5) * 0.2).rotateY((k / many) * 6.283).applyQuaternion(q).translate(at.x, at.y, at.z), hue.map((v) => v * 0.7), hue);
      add(new THREE.SphereGeometry(size * 0.28, 7, 5).scale(1, 0.6, 1).translate(0, 0.0015, 0).applyQuaternion(q).translate(at.x, at.y, at.z), [0.75, 0.5, 0.08]);
    }
    return new THREE.Mesh(mergeGeometries(parts)!, this.mat('petals', 'oat'));
  }

  private glasses(f: Fit) {
    const g = new THREE.Group(), m = this.mat('metal', 'oat'), z = f.eye.z + 0.026, y = f.eye.y - 0.004, r = 0.0225;
    const wire = (pts: number[][]) => g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), 16, 0.0011, 6), m));
    const lens = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, roughness: 0.05, depthWrite: false });
    const ear = Math.max(0.062, Math.min(0.074, this.at(f, Math.PI / 2, 1.75) - 0.006));
    for (const s of [1, -1]) {
      const x = s * f.eyeHalf, ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0012, 6, 36), m), glass = new THREE.Mesh(new THREE.CircleGeometry(r, 28), lens);
      for (const o of [ring, glass]) {
        o.position.set(x, y, z);
        o.rotation.set(-0.08, s * 0.1, 0);
        g.add(o);
      }
      wire([[s * (f.eyeHalf + r), y + 0.003, z - 0.003], [s * (ear - 0.002), y + 0.005, z - 0.02], [s * ear, y + 0.004, z - 0.085], [s * (ear - 0.002), y - 0.018, z - 0.115]]);
    }
    wire([[f.eyeHalf - r, y + 0.003, z], [0, y + 0.007, z + 0.004], [-f.eyeHalf + r, y + 0.003, z]]);
    return g;
  }

  private scarf(f: Fit, dye: Wear['dye']) {
    const g = new THREE.Group(), m = this.mat('knit', dye), n = f.neck;
    const loop = (y: number, rx: number, rz: number, thick: number, tip: number, ph: number) => {
      const pts = Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * 6.283;
        return new THREE.Vector3(Math.sin(a) * rx, y - Math.cos(a) * tip + Math.sin(a * 3 + ph) * 0.005, n.z + 0.012 + Math.cos(a) * rz);
      });
      const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 90, thick, 14, true), p = t.attributes.position, nn = t.attributes.normal, uv = t.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const w = Math.sin(uv.getX(i) * 60 + uv.getY(i) * 6.283 * 2 + ph) * 0.0035 + Math.sin(uv.getX(i) * 23 + ph) * 0.004;
        p.setXYZ(i, p.getX(i) + nn.getX(i) * w, n.y + (p.getY(i) - n.y) + nn.getY(i) * w * 1.4, p.getZ(i) + nn.getZ(i) * w);
        uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * 1.5);
      }
      t.computeVertexNormals();
      g.add(new THREE.Mesh(t, m));
    };
    loop(n.y + 0.022, 0.083, 0.088, 0.03, 0.028, 0);
    loop(n.y - 0.012, 0.1, 0.1, 0.03, 0.036, 2);
    // Two ends hanging down the chest.
    for (const [x, len, ph] of [[0.045, 0.34, 0], [0.012, 0.25, 1.5]]) {
      const t = new THREE.BoxGeometry(0.085, len, 0.016, 8, 16, 2), p = t.attributes.position, uv = t.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const v = 0.5 - p.getY(i) / len, X = p.getX(i);
        p.setXYZ(i, X * (0.72 + 0.3 * v) + x + v * 0.03, n.y - 0.03 - v * len, p.getZ(i) + n.z + 0.125 + Math.sin(X * 70 + ph) * 0.005 + 0.052 * Math.sin(Math.min(1, v * 1.35) * 1.75) + ph * 0.007);
        uv.setXY(i, uv.getX(i) * 0.6, uv.getY(i) * 2.4);
      }
      t.computeVertexNormals();
      g.add(new THREE.Mesh(t, m));
    }
    return g;
  }
}
