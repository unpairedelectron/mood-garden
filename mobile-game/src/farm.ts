// Farm animals and Biscuit the beagle. The scans come with bones but without
// motion, so they are moved here: walking, grazing, pecking, swimming.

import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { natural } from './env';
import { loader } from './forest';

export type BeastKind = 'horse' | 'donkey' | 'sheep' | 'hen' | 'whitehen' | 'rooster' | 'duck' | 'drake' | 'beagle';
interface Spec { stride: number; pace: number; /** How far the neck goes down to eat. */ dip: number; bird?: boolean; tail: number; swing: number }
const SPEC: Record<BeastKind, Spec> = {
  horse: { stride: 0.62, pace: 0.7, dip: 1.45, tail: -1.25, swing: 0.3 }, donkey: { stride: 0.8, pace: 0.6, dip: 1.45, tail: -1.1, swing: 0.3 }, sheep: { stride: 1.05, pace: 0.45, dip: 1.25, tail: -0.5, swing: 0.32 },
  hen: { stride: 2.3, pace: 0.42, dip: 1.5, bird: true, tail: 0, swing: 0.45 }, whitehen: { stride: 2.3, pace: 0.42, dip: 1.5, bird: true, tail: 0, swing: 0.45 }, rooster: { stride: 2.1, pace: 0.42, dip: 1.4, bird: true, tail: 0, swing: 0.45 },
  duck: { stride: 2.4, pace: 0.35, dip: 0.9, bird: true, tail: 0, swing: 0.4 }, drake: { stride: 2.4, pace: 0.35, dip: 0.9, bird: true, tail: 0, swing: 0.4 }, beagle: { stride: 1.75, pace: 1, dip: 0.8, tail: 0, swing: 0.42 },
};
const ASSETS = `${import.meta.env.BASE_URL}assets/animals/`;
const kits = new Map<BeastKind, Promise<THREE.Object3D>>();
function kit(k: BeastKind) {
  let p = kits.get(k);
  if (!p) {
    p = loader.loadAsync(`${ASSETS}${k}.glb`).then((g) => {
      g.scene.traverse((o) => {
        const m = o as THREE.SkinnedMesh;
        if (!m.isMesh) return;
        const map = (m.material as THREE.MeshStandardMaterial).map;
        m.material = natural(new THREE.MeshLambertMaterial({ map }), { key: 'beast', light: '{ vec3 V = normalize(cameraPosition - vWP); float rim = pow(1. - max(dot(normalize(vWN), V), 0.), 3.); outgoingLight += diffuseColor.rgb * rim * (uSunColor * .4 * max(dot(-V, uSunDir) * .5 + .5, 0.) + .08); }' });
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
      });
      return g.scene;
    });
    p.catch(() => kits.delete(k));
    kits.set(k, p);
  }
  return p;
}
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), Q = new THREE.Quaternion(), R = new THREE.Quaternion();
interface Joint { o: THREE.Object3D; rest: THREE.Quaternion; up: THREE.Quaternion; down: THREE.Quaternion }
type Floor = (x: number, z: number) => number;
export interface Pasture { x: number; z: number; r: number; ok?: (x: number, z: number) => boolean }

export class Beast {
  readonly root = new THREE.Group();
  readonly kind: BeastKind;
  /** On the water instead of the grass. */
  swim = false;
  /** Goes here instead of wandering. */
  go: { x: number; z: number; near: number } | null = null;
  /** Stands this much longer, looking at you. */
  hold = 0;
  busy = 0;
  yaw = Math.random() * 6.28;
  speed = 0;
  private home: Pasture;
  private s: Spec;
  private j = new Map<string, Joint>();
  private phase = Math.random();
  private eat = 0;
  private t = Math.random() * 6;
  private mode: 'walk' | 'eat' | 'look' = 'look';
  private to = { x: 0, z: 0 };
  private time = Math.random() * 60;
  private constructor(kind: BeastKind, body: THREE.Object3D, home: Pasture) {
    this.kind = kind;
    this.s = SPEC[kind];
    this.home = home;
    this.root.add(body);
    body.updateMatrixWorld(true);
    let front = 1;
    body.traverse((o) => {
      if (/_Head$/.test(o.name) && o.getWorldPosition(new THREE.Vector3()).z < 0) front = -1;
    });
    if (front < 0) body.rotation.y = Math.PI;
    this.root.updateMatrixWorld(true);
    body.traverse((o) => {
      if (!(o as THREE.Bone).isBone) return;
      const up = o.parent!.getWorldQuaternion(new THREE.Quaternion());
      this.j.set(o.name.replace(/^[a-z]+_/, ''), { o, rest: o.quaternion.clone(), up, down: up.clone().invert() });
    });
    const a = Math.random() * 6.28, d = Math.random() * home.r;
    this.root.position.set(home.x + Math.cos(a) * d, 0, home.z + Math.sin(a) * d);
  }
  static async make(kind: BeastKind, home: Pasture) {
    return new Beast(kind, clone(await kit(kind)), home);
  }
  /** Turn a joint about axes of the whole animal: nod, sway, roll. */
  private turn(n: string, nod: number, sway = 0, roll = 0) {
    const j = this.j.get(n);
    if (!j) return;
    Q.setFromAxisAngle(X, nod);
    if (sway) Q.premultiply(R.setFromAxisAngle(Y, sway));
    if (roll) Q.premultiply(R.setFromAxisAngle(Z, roll));
    j.o.quaternion.copy(j.down).multiply(Q).multiply(j.up).multiply(j.rest);
  }
  headAt(out: THREE.Vector3) {
    return this.j.get('Head')!.o.getWorldPosition(out);
  }
  update(dt: number, floor: Floor, me: { x: number; z: number }) {
    const P = this.root.position, S = this.s;
    this.time += dt;
    this.t -= dt;
    this.hold -= dt;
    this.busy = Math.max(0, this.busy - dt);
    let want = 0;
    const aim = this.go ?? (this.mode === 'walk' && this.hold <= 0 ? { ...this.to, near: 0.3 } : null);
    if (aim) {
      const dx = aim.x - P.x, dz = aim.z - P.z, d = Math.hypot(dx, dz);
      if (d > aim.near) {
        want = this.go ? Math.min(S.pace * 2.2, S.pace * 0.7 + (d - aim.near) * 0.8) : S.pace;
        const turn = Math.atan2(dx, dz) - this.yaw, a = Math.atan2(Math.sin(turn), Math.cos(turn));
        this.yaw += Math.max(-2.4, Math.min(2.4, a * 3)) * dt;
        want *= Math.max(0.15, Math.cos(a));
      } else if (!this.go) this.t = 0;
    }
    if (this.hold > 0 && !this.go) {
      const turn = Math.atan2(me.x - P.x, me.z - P.z) - this.yaw;
      this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 0.9);
    }
    if (this.t <= 0 && !this.go) {
      const r = Math.random();
      this.mode = r < 0.45 ? 'eat' : r < 0.62 ? 'look' : 'walk';
      this.t = this.mode === 'walk' ? 14 : 4 + Math.random() * 8;
      for (let i = 0; i < 9 && this.mode === 'walk'; i++) {
        const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * this.home.r;
        this.to = { x: this.home.x + Math.cos(a) * d, z: this.home.z + Math.sin(a) * d };
        if (!this.home.ok || this.home.ok(this.to.x, this.to.z)) break;
      }
    }
    this.speed += (want - this.speed) * Math.min(1, dt * 4);
    P.x += Math.sin(this.yaw) * this.speed * dt;
    P.z += Math.cos(this.yaw) * this.speed * dt;
    const y = floor(P.x, P.z);
    P.y = this.swim ? y + Math.sin(this.time * 1.4) * 0.008 : P.y ? P.y + (y - P.y) * Math.min(1, dt * 10) : y;
    this.root.rotation.set(this.swim || S.bird ? 0 : -Math.atan2(floor(P.x + Math.sin(this.yaw) * 0.4, P.z + Math.cos(this.yaw) * 0.4) - floor(P.x - Math.sin(this.yaw) * 0.4, P.z - Math.cos(this.yaw) * 0.4), 0.8), this.yaw, 0, 'YXZ');
    this.pose(dt);
  }
  private pose(dt: number) {
    const S = this.s, k = Math.min(1, this.speed / (S.pace * 0.6)), t = this.time, tau = Math.PI * 2;
    this.phase += dt * this.speed * S.stride;
    const leg = (thigh: string, calf: string, foot: string, off: number, hind: boolean) => {
      const p = ((this.phase + off) % 1 + 1) % 1, lift = p > 0.62 ? Math.sin(((p - 0.62) / 0.38) * Math.PI) : 0;
      const sw = p > 0.62 ? -Math.cos(((p - 0.62) / 0.38) * Math.PI) : 1 - (p / 0.62) * 2; // forward in the air, back on the ground
      this.turn(thigh, -sw * S.swing * k - (hind ? 0 : lift * 0.12 * k));
      this.turn(calf, (hind ? 0.55 : 0.8) * lift * k * (S.bird ? 1.1 : 1));
      this.turn(foot, (hind ? -0.35 : 0.5) * lift * k);
    };
    if (this.swim) for (const [s, o] of [['L', 0], ['R', 0.5]] as const) this.turn(`${s}_Thigh`, 0.5 + Math.sin(t * 5 + o * tau) * 0.3 * k);
    else {
      leg('L_Thigh', 'L_Calf', 'L_Foot', 0, true);
      leg('R_Thigh', 'R_Calf', 'R_Foot', 0.5, true);
      if (!S.bird) {
        leg('L_UpperArm', 'L_Forearm', 'L_Hand', 0.25, false);
        leg('R_UpperArm', 'R_Forearm', 'R_Hand', 0.75, false);
      }
    }
    const down = (this.mode === 'eat' && !aimless(this)) || this.busy > 0 ? 1 : 0;
    this.eat += (down * (1 - k) - this.eat) * Math.min(1, dt * (S.bird ? 3.5 : 1.4));
    // Hens peck; the others keep their noses in the grass and pull.
    const e = S.bird && !this.swim ? this.eat * (0.45 + 0.55 * Math.pow(Math.max(0, Math.sin(t * 3.1) * Math.sin(t * 0.9 + 1)), 0.4)) : this.eat * (1 + Math.sin(t * 4.2) * 0.025);
    const bob = S.bird ? Math.sin(this.phase * 2 * tau) * 0.16 * k : Math.sin(this.phase * tau * 2) * 0.035 * k, look = Math.sin(t * 0.37 + this.kind.length) * Math.sin(t * 0.23) * 0.5 * (1 - this.eat), n = S.dip * e;
    this.turn('Neck', n * 0.42 + bob, look * 0.35);
    this.turn('Neck1', n * 0.33 - bob * 0.5, look * 0.35);
    this.turn('Neck2', n * 0.25, look * 0.3);
    this.turn('Head', (S.bird ? -n * 0.15 : -n * 0.45) - bob * 0.4, look * 0.3, S.bird ? Math.sin(t * 1.7) * 0.06 : 0);
    if (S.bird) this.turn('Spine', n * 0.2);
    const wag = this.kind === 'beagle' ? Math.sin(t * 11) * 0.45 * (0.35 + 0.65 * Math.max(k, this.hold > 0 || this.go ? 1 : 0)) : Math.sin(t * 1.9) * 0.12 + Math.pow(Math.max(0, Math.sin(t * 0.61)), 12) * Math.sin(t * 9) * 0.5;
    this.turn('Tail', S.tail, wag);
    this.turn('Tail1', S.tail * 0.12, wag * 0.5);
    this.turn('Tail2', 0, wag * 0.6);
    const flick = Math.pow(Math.max(0, Math.sin(t * 0.83 + 2)), 30);
    for (const q of ['Ear_L', 'EarL', 'Ear_R', 'EarR']) this.turn(q, flick * 0.35, 0, 0);
  }
}
const aimless = (b: Beast) => b.go !== null || b.hold > 0;
