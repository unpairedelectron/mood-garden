// The realm: nine glades that make up the land. You hold the first; the rest
// are claimed by growing trees there and lighting their cairn. Nothing you hold
// can ever be taken.

import { STANDS } from './growing';
import * as THREE from 'three';
import { U, natural } from './env';
import { MOODS } from './moods';
import type { TreeSave } from './state';
import { heightAt } from './terrain';

export interface Glade { id: string; name: string; x: number; z: number; /** The cairn. */ cx: number; cz: number }
export const GLADES: Glade[] = [
  { id: 'home', name: 'First Clearing', x: 0, z: 0, cx: -4, cz: 1.5 },
  { id: 'water', name: 'Stillwater', x: -28, z: -30, cx: -13.5, cz: -20 },
  { id: 'hill', name: 'The Lookout', x: 41, z: -38, cx: 38, cz: -36 },
  { id: 'north', name: 'Fern Hollow', x: 4, z: -54, cx: 4, cz: -47 },
  { id: 'east', name: 'Sunrise Meadow', x: 54, z: 3, cx: 44, cz: 3 },
  { id: 'stones', name: 'Old Stones', x: 38, z: 42, cx: 31, cz: 33 },
  { id: 'south', name: 'Amber Glade', x: 0, z: 54, cx: 1, cz: 44 },
  { id: 'hollow', name: 'Quiet Hollow', x: -40, z: 38, cx: -32, cz: 31 },
  { id: 'west', name: 'Evening Meadow', x: -57, z: 0, cx: -46, cz: 1 },
];
export const TREES_TO_CLAIM = 3;
const RANKS: [number, string][] = [[9, 'Living Realm'], [7, 'Great Forest'], [5, 'Woodland'], [3, 'Grove'], [1, 'Clearing']];
export const rankOf = (n: number) => RANKS.find(([k]) => n >= k)?.[1] ?? 'Clearing';
export const nextRank = (n: number) => [...RANKS].reverse().find(([k]) => k > n);

export function gladeAt(x: number, z: number): Glade {
  let best = GLADES[0], d = 1e9;
  for (const g of GLADES) {
    const q = Math.hypot(g.x - x, g.z - z);
    if (q < d) { d = q; best = g; }
  }
  return best;
}
export interface GladeState { glade: Glade; held: boolean; grown: number; planted: number; ready: boolean }
export function survey(trees: TreeSave[], held: string[]): GladeState[] {
  const n = new Map<string, [number, number]>();
  for (const t of trees) {
    const id = gladeAt(t.x, t.z).id, q = n.get(id) ?? [0, 0];
    n.set(id, [q[0] + (t.growth >= STANDS ? 1 : 0), q[1] + 1]);
  }
  return GLADES.map((glade) => {
    const [grown, planted] = n.get(glade.id) ?? [0, 0], mine = held.includes(glade.id);
    return { glade, held: mine, grown, planted, ready: !mine && grown >= TREES_TO_CLAIM };
  });
}

/** For the ground shader: glade centres, z = 1 when held. */
export const gladeUniform = { value: GLADES.map((g) => new THREE.Vector3(g.x, g.z, g.id === 'home' ? 1 : 0)) };
export const GLADE_GLSL = `uniform vec3 uGlades[${GLADES.length}];
vec2 gladeEdge(vec2 p) { // x = held here, y = metres to land that differs
  float a = 1e9, h = 0.; for (int i = 0; i < ${GLADES.length}; i++) { float d = distance(p, uGlades[i].xy); if (d < a) { a = d; h = uGlades[i].z; } }
  float b = 1e9; for (int i = 0; i < ${GLADES.length}; i++) if (abs(uGlades[i].z - h) > .5) b = min(b, distance(p, uGlades[i].xy));
  float r = length(p); float rim = 76. - r; h *= step(0., rim);
  return vec2(h, min((b - a) * .5, h > .5 ? rim : 1e9)); }`;

export class Realm {
  readonly group = new THREE.Group();
  private marks: { glade: Glade; flag: THREE.Mesh; pole: THREE.Mesh; beam: THREE.Mesh; rise: number; held: boolean }[] = [];

  build(stone: THREE.BufferGeometry, mat: THREE.Material) {
    const poleGeo = new THREE.CylinderGeometry(0.03, 0.045, 3.4, 8).translate(0, 1.7, 0);
    const poleMat = natural(new THREE.MeshLambertMaterial({ color: 0x4a3524 }), { key: 'pole' });
    const flagGeo = new THREE.PlaneGeometry(1.15, 0.6, 14, 5).translate(0.6, 2.95, 0);
    // Cut to a swallowtail.
    const fp = flagGeo.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i), v = Math.abs(fp.getY(i) - 2.95) / 0.3;
      fp.setX(i, x - Math.max(0, x - 0.75) * (1 - v) * 0.8);
    }
    const beamGeo = new THREE.CylinderGeometry(0.5, 0.75, 26, 20, 1, true).translate(0, 13, 0);
    for (const g of GLADES) {
      const root = new THREE.Group();
      root.position.set(g.cx, heightAt(g.cx, g.cz), g.cz);
      let y = -0.05;
      [0.62, 0.48, 0.36, 0.25, 0.15].forEach((s, i) => {
        const m = new THREE.Mesh(stone, mat);
        m.scale.set(s, s * 0.62, s);
        m.position.set(Math.sin(i * 2.4) * 0.03, y, Math.cos(i * 1.9) * 0.03);
        m.rotation.y = i * 1.9 + g.x;
        m.castShadow = m.receiveShadow = true;
        y += s * 0.44;
        root.add(m);
      });
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(0.55, 0, 0.1);
      pole.castShadow = true;
      const flag = new THREE.Mesh(flagGeo, natural(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
        key: 'flag', translucent: 0.8,
        begin: 'float fx = position.x; transformed.z += sin(fx * 4.5 - uTime * 4.2) * .13 * fx * (.5 + .5 * uWind); transformed.y -= fx * fx * .1 / (.4 + uWind);',
        fragmentHead: '', color: 'diffuseColor.rgb *= .86 + .14 * sin(vWP.y * 160.) * sin((vWP.x + vWP.z) * 160.);',
      }));
      flag.position.copy(pole.position);
      flag.castShadow = true;
      const beam = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uNight: U.uNight, uAerial: U.uAerial },
        vertexShader: 'varying vec3 vP, vN; varying float vN2; uniform float uAerial; void main() { vP = position; vN2 = smoothstep(4., 16., distance(cameraPosition.xz, modelMatrix[3].xz)) * (1. - .6 * uAerial); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'varying vec3 vP, vN; varying float vN2; uniform float uTime, uNight; void main() { float a = pow(abs(vN.z), 2.) * pow(max(1. - vP.y / 26., 0.), 1.6) * (.75 + .25 * sin(uTime * 1.6 - vP.y * .5)); gl_FragColor = vec4(vec3(1., .78, .38) * a * mix(.2, .16, uNight) * vN2, 1.); }',
      }));
      beam.layers.set(1);
      root.add(pole, flag, beam);
      this.group.add(root);
      this.marks.push({ glade: g, flag, pole, beam, rise: -1, held: false });
    }
  }

  /** Flags fly the colour of the feeling most planted in each glade. */
  sync(states: GladeState[], trees: TreeSave[]) {
    states.forEach((s, i) => {
      const m = this.marks[i];
      if (m.rise < 0) m.rise = s.held ? 1 : 0;
      m.held = s.held;
      m.beam.visible = s.ready;
      gladeUniform.value[i].z = s.held ? 1 : 0;
      const n = new Map<string, number>();
      for (const t of trees) if (gladeAt(t.x, t.z) === s.glade) n.set(t.mood, (n.get(t.mood) ?? 0) + 1);
      const top = [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
      (m.flag.material as THREE.MeshLambertMaterial).color.set(MOODS.find((q) => q.id === top)?.css ?? '#f3d9a4').lerp(new THREE.Color(0xe9dcc0), 0.3).multiplyScalar(0.72);
    });
  }
  /** Start over without the raising animation (when arriving in another forest). */
  reset() {
    for (const m of this.marks) m.rise = -1;
  }
  update(dt: number) {
    for (const m of this.marks) {
      const to = m.held ? 1 : 0;
      m.rise += Math.max(-dt, Math.min(dt * 0.45, to - m.rise));
      const k = Math.max(0, m.rise);
      m.pole.visible = m.flag.visible = k > 0.01;
      m.pole.scale.y = Math.min(1, k * 2) || 0.01;
      m.flag.position.y = -2.2 * (1 - Math.min(1, Math.max(0, k * 2 - 1)));
      m.flag.visible = k > 0.5;
    }
  }
}
