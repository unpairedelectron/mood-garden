// The people of the forest: twelve to choose from. Bodies and motion were
// captured from real people (Microsoft Rocketbox); here they get living skin
// and eyes, a calm face, and movement that follows the ground.

import * as THREE from 'three';
import { type Shape } from './flow';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { natural } from './env';
import { loader } from './forest';
import { PERSON, type PersonDef, type PersonId } from './cast';

const ASSETS = `${import.meta.env.BASE_URL}assets/people/`;

export type Pose = 'stand' | 'sit' | 'sway' | 'crouch' | 'sleep' | 'floor';
/** Something the hands are busy with. */
export type Task = 'offer' | 'warm' | 'mug' | 'stick' | 'pour' | 'smell' | 'carry';
export type Gesture = 'talk' | 'listen' | 'wave' | 'laugh';
type Clip = 'walk' | 'stroll' | 'idle' | 'look' | 'stretch' | 'yawn' | 'crouch' | 'sit' | 'sitlook' | 'sway' | 'sittalk';
/** Ground covered by one second of each gait, measured from the planted foot. */
const PACE = { f: { stroll: 0.93, walk: 1.22 }, m: { stroll: 0.69, walk: 1.01 } };

// ------------------------------------------------------------------ skin
/** Soft light from beside the camera, so a face is never lost in the shade. */
export const FILL = { value: 0.3 };
const WORLD_N = 'vec3 wn = normalize(inverseTransformDirection(normal, viewMatrix)); vec3 V = normalize(cameraPosition - vWP);';
const SKIN = `{ ${WORLD_N}
  // Skin only: scarves, collars and grey hair share this picture.
  float flesh = smoothstep(.12, .38, (diffuseColor.r - diffuseColor.b) / max(diffuseColor.r, .02)) * smoothstep(.02, .07, diffuseColor.r);
  // Light sinks into skin and comes back redder, a little past the edge of the shade.
  float hard = dot(wn, uSunDir), soft = dot(normalize(vWN), uSunDir);
  vec3 wrap = max((vec3(soft) + vec3(.42, .16, .08)) / vec3(1.42, 1.16, 1.08), 0.) - max(hard, 0.);
  outgoingLight += diffuseColor.rgb * uSunColor * max(wrap, 0.) * vec3(.3, .2, .15) * flesh;
  // Thin parts glow against the sun, and the edge of a face catches the sky.
  outgoingLight += diffuseColor.rgb * vec3(1., .3, .16) * uSunColor * pow(max(dot(-V, uSunDir), 0.), 4.) * .3 * flesh;
  outgoingLight += uSky * pow(1. - max(dot(normalize(vWN), V), 0.), 4.) * .1 * diffuseColor.r;
  outgoingLight += diffuseColor.rgb * (uSky * vec3(1., .86, .74) + uSunColor * vec3(.13, .1, .08)) * uFill * (.35 + .65 * max(dot(wn, normalize(V + vec3(0., .5, 0.))), 0.)); }`;
const EYE = `{ ${WORLD_N} vec3 R = reflect(-V, normalize(mix(wn, normalize(vWN), .8)));
  float f = .035 + .5 * pow(1. - max(dot(wn, V), 0.), 5.);
  outgoingLight *= .9 + uFill * .5;
  outgoingLight += (mix(uGround, uSky, smoothstep(-.1, .5, R.y)) * f * 1.6 + uSunColor * pow(max(dot(R, uSunDir), 0.), 260.) * 1.4);
  // The small light that makes an eye look alive: open sky, up and to one side of whoever looks.
  vec3 side = normalize(cross(vec3(0., 1., 0.), V)); vec3 key = normalize(V + vec3(0., .55, 0.) + side * .35);
  outgoingLight += (uSky * .8 + uSunColor * .16 + vec3(.012)) * pow(max(dot(R, key), 0.), 190.); }`;
const SOFT = 'outgoingLight += diffuseColor.rgb * (uSky * .8 + uSunColor * vec3(.1, .085, .07)) * uFill * (.35 + .65 * max(dot(wn, normalize(V + vec3(0., .5, 0.))), 0.));';
const CLOTH = `{ ${WORLD_N} ${SOFT} outgoingLight += diffuseColor.rgb * (uSky * .5 + uSunColor * .05) * pow(1. - max(dot(wn, V), 0.), 3.) * .5; }`;
const HEAD = 'uniform vec3 uSky, uGround; uniform float uFill;';

function dress(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh) return;
    m.frustumCulled = false;
    const old = m.material as THREE.MeshStandardMaterial, kind = old.name;
    const mat = new THREE.MeshStandardMaterial({ name: kind, map: old.map, normalMap: old.normalMap, metalness: 0, roughness: kind === 'eye' ? 0.25 : kind === 'opacity' ? 0.8 : 0.86 });
    if (old.map) old.map.anisotropy = 4;
    m.castShadow = kind !== 'eye';
    m.receiveShadow = kind !== 'opacity';
    if (kind === 'opacity') {
      Object.assign(mat, { transparent: true, side: THREE.DoubleSide, alphaTest: 0.12, depthWrite: true });
      m.renderOrder = 3;
    }
    const shine = old.emissiveMap;
    natural(mat, {
      key: `person-${kind}`,
      uniforms: { uFill: FILL, ...(kind === 'head' && shine ? { uShine: { value: shine } } : {}) },
      fragmentHead: HEAD + (kind === 'head' ? 'uniform sampler2D uShine; float gShine;' : ''),
      color: kind === 'head' ? 'gShine = texture2D(uShine, vMapUv).g;' : '',
      light: kind === 'head' ? SKIN : kind === 'eye' ? EYE : CLOTH,
    });
    if (kind === 'head') {
      const base = mat.onBeforeCompile;
      mat.onBeforeCompile = (s, r) => {
        base.call(mat, s, r);
        // Oilier where the photograph says so: nose, brow, lips.
        s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(.74 - gShine * .55, .36, .8);');
      };
    }
    m.material = mat;
  });
}

// ---------------------------------------------------------------- a person
const Q = new THREE.Quaternion(), P = new THREE.Vector3(), P2 = new THREE.Vector3(), P3 = new THREE.Vector3(), E = new THREE.Euler();
/** Gestures move only the head, shoulders and arms, so they work standing or sitting. */
const GESTURES: Gesture[] = ['talk', 'listen', 'wave', 'laugh'];
const uppers = new WeakMap<THREE.AnimationClip, THREE.AnimationClip>();
const upper = (c: THREE.AnimationClip) => {
  let u = uppers.get(c);
  if (!u) uppers.set(c, (u = new THREE.AnimationClip(`${c.name}-up`, c.duration, c.tracks.filter((t) => /Clavicle|UpperArm|Forearm|Hand|Finger|Neck|Head/.test(t.name)))));
  return u;
};
const LOOPS: Clip[] = ['walk', 'stroll', 'idle', 'crouch', 'sit', 'sway'];

export class Person {
  /** Stands at the feet; turn it with `heading`. */
  readonly root = new THREE.Group();
  heading = 0;
  pose: Pose = 'stand';
  /** Where the head turns, in the world; null looks ahead. */
  gaze: THREE.Vector3 | null = null;
  /** Left and right hand reach for these, in the world (oars, a lamp). */
  hands: [THREE.Vector3 | null, THREE.Vector3 | null] | null = null;
  /** The ground under the feet while seated; null when they hang free. */
  sole: ((x: number, z: number) => number) | null = null;
  private planted = 0;
  /** Height of whatever is being sat on or lain on, above the feet. */
  top = 0.5;
  /** Leaning back in a rocking chair. */
  tilt = 0;
  /** Bending down over something on the ground, 0 to 1. */
  stoop = 0;
  private stooped = 0;
  /** Called as each foot comes down. */
  onStep: (() => void) | null = null;
  /** Held across the lap and played. */
  private uke: THREE.Object3D | null = null;
  private lamp: THREE.Object3D | null = null;
  private lead = 0;
  private leadV = 0;
  /** 0 calm, 1 openly smiling. */
  smile = 0;
  /** You are looking down past your own chin: nothing of your head should be in the way. */
  unseen = false;
  private nape: THREE.Vector3 | null = null;
  /** 0 upright, 1 bent low and stepping softly. */
  low = 0;
  private bent = 0;
  private crossed = 0;
  private task: Task | null = null;
  private item: THREE.Object3D | null = null;
  private busyHands = 0;
  private words = 0;
  private up: { a: THREE.AnimationAction; t: number; len: number } | null = null;
  private ups = {} as Record<Gesture, THREE.AnimationAction>;
  /** Eyes closed, resting or listening. */
  dozing = false;
  readonly def: PersonDef;
  readonly head: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private acts = {} as Record<Clip, THREE.AnimationAction>;
  private w = {} as Record<Clip, number>;
  private faces: THREE.Mesh[] = [];
  private bones: Record<string, THREE.Object3D> = {};
  private rest = new Map<THREE.Object3D, THREE.Quaternion>();
  private gait = 0;
  private speed = 0;
  private once: { clip: Clip; t: number; len: number } | null = null;
  /** 1 settles back into a sofa, 0 sits up. */
  lean = 0;
  private back = 0;
  private fidget = 9 + Math.random() * 9;
  private blinkIn = 1 + Math.random() * 3;
  private lid = 0;
  /** A pose held while moving with the breath; null when standing or sitting as usual. */
  flow: Shape | null = null;
  private last: Shape | null = null;
  private flowing = 0;
  private grin = 0;
  private turn = 0;
  private nod = 0;
  private reach = 0;
  private time = Math.random() * 50;
  private body: THREE.Object3D;

  constructor(def: PersonDef, body: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.def = def;
    this.body = body;
    this.root.add(body);
    this.mixer = new THREE.AnimationMixer(body);
    for (const c of clips) {
      if ((GESTURES as string[]).includes(c.name)) {
        this.ups[c.name as Gesture] = this.mixer.clipAction(upper(c));
        continue;
      }
      const n = c.name as Clip, a = this.mixer.clipAction(c);
      a.setEffectiveWeight(0).play();
      a.time = LOOPS.includes(n) ? Math.random() * c.duration : 0;
      this.acts[n] = a;
      this.w[n] = 0;
    }
    this.w.idle = 1;
    body.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.bones[o.name.replace('Bip01_', '')] = o;
      const m = o as THREE.Mesh;
      if (m.isMesh && m.morphTargetInfluences) this.faces.push(m);
    });
    this.head = this.bones.Head;
    for (const n of ['Neck', 'Head', 'LEye', 'REye', 'L_UpperArm', 'L_Forearm', 'R_UpperArm', 'R_Forearm', 'L_Hand', 'R_Hand', 'L_Thigh', 'L_Calf', 'L_Foot', 'R_Thigh', 'R_Calf', 'R_Foot', 'Spine', 'Spine1', 'Spine2']) if (this.bones[n]) this.rest.set(this.bones[n], this.bones[n].quaternion.clone());
    this.update(0, 0);
  }
  /** Stand quietly, attention on whoever is looking. */
  attend() {
    this.fidget = 4;
    if (this.once && this.once.clip !== 'stretch') this.once = null;
  }
  /** Play something once, unless walking. */
  act(clip: 'look' | 'stretch' | 'yawn' | 'sitlook' | 'sittalk') {
    if (!this.acts[clip]) return;
    this.once = { clip, t: 0, len: this.acts[clip].getClip().duration };
    this.acts[clip].time = 0;
  }
  /** Move the arms and head once, whatever the legs are doing. */
  gesture(g: Gesture, secs = 99) {
    const a = this.ups[g];
    if (!a) return;
    if (this.up && this.up.a !== a) this.up.a.stop();
    a.reset().setEffectiveWeight(0).play();
    this.up = { a, t: 0, len: Math.min(secs, a.getClip().duration - 0.05) };
  }
  /** Say something: the mouth moves for a while. */
  speak(secs: number) {
    this.words = secs;
    this.gesture('talk', secs + 0.8);
  }
  get speaking() {
    return this.words > 0;
  }
  /** Busy the hands with something, or free them with null. */
  busyWith(task: Task | null, item: THREE.Object3D | null = null) {
    if (this.item && this.item !== item) this.root.remove(this.item);
    this.task = task;
    this.item = item;
    if (item) this.root.add(item);
  }
  get doing() {
    return this.task;
  }
  /** Where the held thing is, in the world. */
  itemAt(out: THREE.Vector3) {
    return this.item ? this.item.getWorldPosition(out) : (this.bones.R_Hand.getWorldPosition(out));
  }
  bone(name: string) {
    return this.bones[name];
  }
  hold(what: 'uke' | 'lamp', o: THREE.Object3D | null) {
    if (this[what]) this.root.remove(this[what]!);
    this[what] = o;
    if (o) this.root.add(o);
  }
  get playing() {
    return !!this.uke;
  }
  get busy() {
    return !!this.once;
  }

  /** How far the captured sitting pose has to sink to meet this seat. */
  private get drop() {
    return (0.5 - this.top) * Math.min(1, this.w.sit + this.w.sway + (this.w.sitlook ?? 0) + (this.w.sittalk ?? 0));
  }
  /** Lay the body on its back with the head toward local +x, or set it upright. */
  private lay(down: boolean) {
    const b = this.body;
    if (down) {
      b.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(P.set(0, 0, 1), P2.set(1, 0, 0), P3.set(0, 1, 0)));
      b.position.set(-0.95, this.top + 0.1, 0);
    } else {
      b.quaternion.setFromAxisAngle(P.set(1, 0, 0), -this.tilt);
      b.position.set(0, -this.drop - this.bent * 0.2, 0);
    }
  }

  update(dt: number, speed: number, soft = 1) {
    this.time += dt;
    this.speed += (speed - this.speed) * Math.min(1, dt * 8);
    const s = this.speed, pace = PACE[this.def.build], still = this.pose === 'stand' && s < 0.15 && !this.task && !this.up && this.low < 0.5;
    const want = {} as Partial<Record<Clip, number>>;
    this.bent += ((this.pose === 'stand' ? this.low : 0) - this.bent) * (dt === 0 ? 1 : Math.min(1, dt * 4));
    this.crossed += ((this.pose === 'floor' ? 1 : 0) - this.crossed) * (dt === 0 ? 1 : Math.min(1, dt * 5));
    if (this.pose === 'sit' || this.pose === 'floor') want.sit = 1;
    else if (this.pose === 'sway') want.sway = 1;
    else if (this.pose === 'crouch') want.crouch = 1;
    else if (this.pose === 'sleep') want.idle = 1;
    else {
      const go = THREE.MathUtils.smoothstep(s, 0.06, 0.45), brisk = THREE.MathUtils.smoothstep(s, 0.9, 1.5);
      want.idle = 1 - go;
      want.stroll = go * (1 - brisk);
      want.walk = go * brisk;
      // Nobody runs, not even crossing the whole land seen from the sky.
      // One shared step, so changing pace never tangles the feet.
      const stride = (k: 'stroll' | 'walk') => pace[k] * this.acts[k].getClip().duration;
      const len = (stride('stroll') * want.stroll + stride('walk') * want.walk) / Math.max(go, 1e-3);
      if (go > 0.01) this.gait = (this.gait + (dt * Math.min(s, 1.7)) / Math.max(0.6, len)) % 1;
      for (const k of ['stroll', 'walk'] as const) this.acts[k].time = this.gait * this.acts[k].getClip().duration;
    }
    // Now and then a person standing still looks about or stretches.
    const seated = this.pose === 'sit' || this.pose === 'floor';
    if (still || seated) {
      this.fidget -= dt;
      if (this.fidget < 0 && !this.once) {
        this.fidget = 14 + Math.random() * 18;
        if (!this.hands && !this.dozing && !this.task && !this.up) this.act(seated ? (Math.random() < 0.7 ? 'sitlook' : 'sittalk') : Math.random() < 0.7 ? 'look' : Math.random() < 0.6 ? 'stretch' : 'yawn');
      }
    } else if (this.once && this.pose !== 'crouch') this.once = null;
    if (this.once) {
      const o = this.once;
      o.t += dt;
      const k = Math.min(1, o.t / 0.6, Math.max(0, (o.len - o.t) / 0.7));
      for (const q of Object.keys(want) as Clip[]) want[q]! *= 1 - k;
      want[o.clip] = k;
      if (o.t >= o.len - 0.02) this.once = null;
    }
    let sum = 0;
    const r = dt === 0 ? 1 : 1 - Math.exp(-dt * 7);
    for (const k of Object.keys(this.acts) as Clip[]) {
      const goal = want[k] ?? 0, now = (this.w[k] += (goal - this.w[k]) * (k === this.once?.clip ? 1 : r));
      if (now < 0.002) this.w[k] = goal;
      sum += this.w[k];
    }
    for (const k of Object.keys(this.acts) as Clip[]) this.acts[k].setEffectiveWeight(this.w[k] / (sum || 1));
    for (const k of ['stroll', 'walk'] as const) this.acts[k].timeScale = 0;
    if (this.up) {
      const u = this.up;
      u.t += dt;
      const k = Math.min(0.97, u.t / 0.45, Math.max(0, (u.len - u.t) / 0.6));
      // Outweigh the rest of the body by as much as this share asks for.
      u.a.setEffectiveWeight(k / (1 - k));
      if (u.t >= u.len) {
        u.a.stop();
        this.up = null;
      }
    }
    this.lay(this.pose === 'sleep');
    // Start from the captured pose every frame, so what is added on top never piles up.
    for (const [b, q] of this.rest) b.quaternion.copy(q);
    this.mixer.update(dt);
    for (const [b, q] of this.rest) q.copy(b.quaternion);
    this.root.rotation.y = this.heading;
    this.root.updateMatrixWorld(true);
    if (this.bent > 0.01) for (const n of ['Spine', 'Spine1'] as const) if (this.bones[n]) this.bend(this.bones[n], 0, 0.24 * this.bent, 0);
    this.stooped += (this.stoop - this.stooped) * (dt === 0 ? 1 : Math.min(1, dt * 3));
    if (this.stooped > 0.01) for (const n of ['Spine', 'Spine1', 'Spine2'] as const) if (this.bones[n]) this.bend(this.bones[n], 0, 0.27 * this.stooped, 0);
    this.flowing += ((this.flow ? 1 : 0) - this.flowing) * (dt === 0 ? 1 : Math.min(1, dt * 2.6));
    if (this.flow) this.last = this.flow;
    if (this.flowing < 0.02) this.neck(dt, soft);
    if (this.pose === 'sleep') this.settle();
    const drop = this.drop + this.bent * 0.2;
    this.planted += ((this.sole && this.pose === 'sit' && this.top >= 0.35 ? 1 : 0) - this.planted) * r;
    if (this.crossed > 0.02 && this.pose !== 'sleep') this.cross();
    else if ((drop > 0.01 || this.planted > 0.01) && this.pose !== 'sleep') for (const side of ['L', 'R'] as const) {
      // Sitting lower or higher than the actor did: keep the soles on the floor.
      const f = this.bones[`${side}_Foot`], keep = f.getWorldQuaternion(new THREE.Quaternion()), to = f.getWorldPosition(new THREE.Vector3());
      to.y += drop;
      // Whatever the ground does in front of the seat, the feet rest on it.
      if (this.planted > 0.01 && this.sole) to.y += (this.sole(to.x, to.z) + Math.min(0.125, Math.max(0.1, to.y - this.root.position.y)) - to.y) * this.planted;
      // A knee bends forward when walking low, and up when seated.
      this.limb(side, 'Thigh', 'Calf', 'Foot', to, this.dir(side === 'L' ? 0.12 : -0.12, this.bent > 0.05 ? 0.1 : 1, this.bent > 0.05 ? 1 : 0.8), 1);
      f.quaternion.copy(f.parent!.getWorldQuaternion(Q).invert().multiply(keep));
      f.updateMatrixWorld(true);
    }
    const skull = this.bones.Head;
    if (skull) {
      this.nape ??= skull.position.clone();
      // Folded down inside the collar.
      skull.position.copy(this.nape).multiplyScalar(this.unseen ? -0.5 : 1);
      skull.scale.setScalar(this.unseen ? 0.001 : 1);
    }
    if (this.last && this.flowing >= 0.02) this.moveWith(this.last, this.flowing);
    this.back += ((this.lean && this.pose === 'sit' ? this.lean : 0) - this.back) * r;
    if (this.back > 0.01) this.sinkBack(this.back);
    let hands = this.hands, aim: [THREE.Vector3, THREE.Vector3] | null = null;
    if (this.uke) {
      const chest = this.root.worldToLocal(this.bones.Spine2.getWorldPosition(P)), y = chest.y - 0.17, z = chest.z + 0.25, beat = this.time * 7.2;
      this.uke.position.set(0.03, y, z);
      this.uke.rotation.set(-0.15, 0.12, -1.2);
      const at = (a: number, b: number, c: number) => this.root.localToWorld(new THREE.Vector3(a, b, c));
      hands = [at(0.3 + Math.sin(this.time * 0.8) * 0.02, y + 0.035, z - 0.02), at(-0.19, y + 0.045 + Math.sin(beat) * 0.018, z + 0.035)];
      aim = [this.dir(-0.35, 0.75, 0.55), this.dir(1, -0.42 + Math.sin(beat) * 0.22, 0.12)];
    } else if (this.task) [hands, aim] = this.work();
    else if (this.lamp) {
      const y = this.root.worldToLocal(this.bones.Pelvis.getWorldPosition(P)).y + 0.1, sway = Math.sin(this.gait * Math.PI * 4) * 0.012 * Math.min(1, s);
      this.lamp.position.set(-0.27, y - 0.33 + sway, 0.33);
      this.lamp.rotation.x = sway * 5;
      hands = [null, this.root.localToWorld(new THREE.Vector3(-0.27, y + 0.02 + sway, 0.33))];
    }
    this.reach += ((hands ? 1 : 0) - this.reach) * r;
    if (hands && this.reach > 0.02) {
      if (hands[0]) this.arm('L', hands[0]);
      if (hands[1]) this.arm('R', hands[1]);
      if (aim && !this.task) {
        this.point('L', aim[0]);
        this.point('R', aim[1]);
      }
      if (this.task) this.present();
    }
    if (this.onStep && s > 0.25 && this.pose === 'stand') {
      // A heel lands when the feet are furthest apart.
      const L = this.bones.L_Foot.getWorldPosition(P), R = this.bones.R_Foot.getWorldPosition(P2), d = (L.x - R.x) * Math.sin(this.heading) + (L.z - R.z) * Math.cos(this.heading), v = d - this.lead;
      if (v * this.leadV < 0 && Math.abs(d) > 0.12) this.onStep();
      if (v) this.leadV = v;
      this.lead = d;
    }
    this.face(dt);
  }
  /** Where the hands go for what they are doing. */
  private work(): [[THREE.Vector3 | null, THREE.Vector3 | null], null] {
    const at = (a: number, b: number, c: number) => this.root.localToWorld(new THREE.Vector3(a, b, c));
    const chest = this.root.worldToLocal(this.bones.Spine2.getWorldPosition(P)), y = chest.y, z = chest.z, w = Math.sin(this.time * 1.3) * 0.01;
    switch (this.task) {
      case 'warm': return [[at(0.15 + w, y - 0.04, z + 0.44), at(-0.15 + w, y - 0.03 + w, z + 0.45)], null];
      case 'mug': {
        // A sip now and then.
        const q = this.time % 8, k = THREE.MathUtils.smoothstep(q, 0.6, 2) * (1 - THREE.MathUtils.smoothstep(q, 3.4, 4.8)), h = this.root.worldToLocal(this.head.getWorldPosition(P2));
        const cy = y - 0.17 + (h.y - 0.07 - (y - 0.17)) * k, cz = z + 0.3 + (h.z + 0.17 - z - 0.3) * k;
        this.busyHands = k;
        return [[at(0.075, cy, cz), at(-0.075, cy, cz)], null];
      }
      case 'stick': return [[null, at(-0.17, y - 0.17 + w, z + 0.36)], null];
      case 'pour': return [[null, at(-0.16, y - 0.12 + w, z + 0.42)], null];
      case 'carry': return [[null, at(-0.27, y - 0.42, z + 0.12)], null];
      case 'smell': {
        const h = this.root.worldToLocal(this.head.getWorldPosition(P2));
        return [[null, at(h.x - 0.04, h.y - 0.13 + w, h.z + 0.21)], null];
      }
      default: return [[null, at(-0.13, y - 0.14 + w, z + 0.47)], null];
    }
  }
  /** Turn the busy hands the right way and put the thing in them. */
  private present() {
    const t = this.task!, o = this.item;
    if (t === 'warm') {
      this.palm('L', this.dir(0, 0.75, 0.6), this.dir(0, -0.35, 1));
      this.palm('R', this.dir(0, 0.75, 0.6), this.dir(0, -0.35, 1));
    } else if (t === 'mug') {
      this.palm('L', this.dir(-0.35, 0.25, 1), this.dir(-1, 0, -0.3));
      this.palm('R', this.dir(0.35, 0.25, 1), this.dir(1, 0, -0.3));
    } else if (t === 'offer') this.palm('R', this.dir(0.1, -0.1, 1), this.dir(0, 1, 0.1));
    else if (t === 'smell') this.palm('R', this.dir(0.5, 0.75, -0.1), this.dir(0.4, 0, -1));
    else if (t === 'carry') this.palm('R', this.dir(0, -1, 0.1), this.dir(1, 0, 0));
    else this.palm('R', this.dir(0.9, -0.1, 0.4), this.dir(0, -1, 0.15));
    if (!o) return;
    const hand = this.bones.R_Hand.getWorldPosition(P), knuckle = this.bones.R_Finger2.getWorldPosition(P2);
    const c = new THREE.Vector3().lerpVectors(hand, knuckle, t === 'offer' ? 0.95 : 0.8);
    if (t === 'mug') c.add(this.bones.L_Finger2.getWorldPosition(P2)).multiplyScalar(0.5);
    this.root.worldToLocal(c);
    if (t === 'offer') c.y += 0.022;
    else if (t === 'mug') c.y -= 0.045;
    else if (t === 'stick' || t === 'pour') c.y -= 0.03;
    o.position.copy(c);
    o.rotation.set(t === 'mug' ? -this.busyHands * 0.55 : 0, 0, 0);
  }
  /** Turn a hand so its fingers lie one way and its palm faces another. */
  private palm(side: 'L' | 'R', fingers: THREE.Vector3, face: THREE.Vector3, much = this.reach) {
    const H = this.bones[`${side}_Hand`], f2 = this.bones[`${side}_Finger2`], f1 = this.bones[`${side}_Finger1`], f4 = this.bones[`${side}_Finger4`];
    if (!H || !f2 || !f1 || !f4) return;
    const frame = (f: THREE.Vector3, n: THREE.Vector3) => {
      const a = f.clone().normalize(), b = n.clone().addScaledVector(a, -n.dot(a)).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, b, a.clone().cross(b)));
    };
    const f = f2.getWorldPosition(new THREE.Vector3()).sub(H.getWorldPosition(P)), across = f1.getWorldPosition(new THREE.Vector3()).sub(f4.getWorldPosition(P));
    const n = f.clone().cross(across).multiplyScalar(side === 'L' ? 1 : -1);
    const q = frame(fingers, face).multiply(frame(f, n).invert());
    if (much < 0.98) q.slerp(new THREE.Quaternion(), 1 - much);
    const up = H.parent!.getWorldQuaternion(new THREE.Quaternion()), inv = up.clone().invert();
    H.quaternion.premultiply(inv.multiply(q).multiply(up));
    H.updateMatrixWorld(true);
  }
  /** Sitting on the ground: knees out, ankles crossed, hands on the knees. */
  private cross() {
    const k = this.crossed, hip = this.root.worldToLocal(this.bones.Pelvis.getWorldPosition(new THREE.Vector3()));
    const at = (x: number, y: number, z: number) => this.root.localToWorld(new THREE.Vector3(x, y, z));
    for (const [side, s] of [['L', 1], ['R', -1]] as const) {
      this.limb(side, 'Thigh', 'Calf', 'Foot', at(-s * 0.1, 0.075 + (s > 0 ? 0 : 0.05), hip.z + (s > 0 ? 0.42 : 0.31)), this.dir(s, 0.42, 0.35), k);
      this.point2(side, this.dir(-s * 0.75, -0.25, 0.5), k);
    }
    if (this.task || this.uke || this.up || this.hands || this.flowing > 0.5) return;
    for (const [side, s] of [['L', 1], ['R', -1]] as const) {
      const knee = this.root.worldToLocal(this.bones[`${side}_Calf`].getWorldPosition(new THREE.Vector3()));
      this.limb(side, 'UpperArm', 'Forearm', 'Hand', at(knee.x * 0.84, knee.y + 0.1, knee.z - 0.085), this.dir(s, -0.8, -0.6), k);
      // Fingers draped over the knee.
      this.palm(side, this.dir(s * 0.42, -0.52, 0.85), this.dir(-s * 0.1, -1, -0.5), k);
    }
  }
  /** Take up a pose: spine first, then arms with it, then the feet back to where they stand. */
  private moveWith(f: Shape, k: number) {
    const B = this.bones, up = 1 - f.sit, to = (x: number, y: number, z: number) => this.root.localToWorld(new THREE.Vector3(x, y, z));
    const hips = this.root.worldToLocal(B.Pelvis.getWorldPosition(new THREE.Vector3()));
    if (up > 0.02) {
      this.body.position.x += f.hip[0] * k * up;
      this.body.position.y -= f.hip[1] * k * up;
      this.body.updateMatrixWorld(true);
    }
    for (const n of ['Spine', 'Spine1', 'Spine2'] as const) if (B[n]) this.bend(B[n], (f.spine[0] / 3) * k, (f.spine[1] / 3) * k, (-f.spine[2] / 3) * k);
    for (const [n, q] of [['Neck', 0.45], ['Head', 0.55]] as const) if (B[n]) this.bend(B[n], f.head[0] * q * k, f.head[1] * q * k, 0);
    const mid = this.root.worldToLocal(B.L_UpperArm.getWorldPosition(new THREE.Vector3()).add(B.R_UpperArm.getWorldPosition(P)).multiplyScalar(0.5));
    const long = (B.L_UpperArm.getWorldPosition(P).distanceTo(B.L_Forearm.getWorldPosition(P2)) + P2.distanceTo(B.L_Hand.getWorldPosition(P3))) / 0.52;
    const lean = new THREE.Quaternion().setFromEuler(E.set(f.spine[1], f.spine[0], -f.spine[2], 'YXZ')).slerp(new THREE.Quaternion(), 1 - f.carry), face = new THREE.Quaternion().setFromAxisAngle(P3.set(0, 1, 0), this.heading);
    const go = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(lean).applyQuaternion(face).normalize();
    for (const [side, s, h] of [['L', 1, f.L], ['R', -1, f.R]] as const) {
      const p = new THREE.Vector3(s * h[0] * long, h[1] * long, h[2] * long).applyQuaternion(lean).add(mid);
      // Hands never go through the ground they rest on.
      p.y = Math.max(p.y, 0.045);
      this.limb(side, 'UpperArm', 'Forearm', 'Hand', to(p.x, p.y, p.z), go(s * h[9], h[10], h[11]), k);
      this.palm(side, go(s * h[3], h[4], h[5]), go(s * h[6], h[7], h[8]), k);
    }
    if (up > 0.02) for (const [side, s, q] of [['L', 1, f.fL], ['R', -1, f.fR]] as const) {
      const F = B[`${side}_Foot`], lift = F.getWorldPosition(new THREE.Vector3()), keep = Math.max(0.07, Math.min(0.14, this.root.worldToLocal(lift).y + f.hip[1] * k * up));
      this.limb(side, 'Thigh', 'Calf', 'Foot', to(s * q[0], keep + q[1], hips.z + q[2] - 0.02), this.dir(s * Math.min(3, q[4]), 0, 1), k * up);
      const a = s * q[3], down = q[1] > 0.05 ? Math.min(1, q[1] * 3) : 0;
      this.point2(side, this.dir(Math.sin(a) * (1 - down), -0.42 - down, Math.cos(a) * (1 - down * 0.8)), k * up);
    }
  }
  /** Turn a foot so its toes lie along a direction. */
  private point2(side: 'L' | 'R', to: THREE.Vector3, k: number) {
    const F = this.bones[`${side}_Foot`], T = this.bones[`${side}_Toe0`];
    if (!F || !T) return;
    const q = new THREE.Quaternion().setFromUnitVectors(T.getWorldPosition(P).sub(F.getWorldPosition(P2)).normalize(), to);
    q.slerp(new THREE.Quaternion(), 1 - k);
    const up = F.parent!.getWorldQuaternion(new THREE.Quaternion()), inv = up.clone().invert();
    F.quaternion.premultiply(inv.multiply(q).multiply(up));
    F.updateMatrixWorld(true);
  }
  /** A direction given in the person's own frame. */
  private dir(x: number, y: number, z: number) {
    return new THREE.Vector3(x, y, z).applyAxisAngle(P3.set(0, 1, 0), this.heading).normalize();
  }
  /** Turn the head toward what is being looked at, no further than comfortable. */
  private neck(dt: number, soft: number) {
    const h = this.head, n = this.bones.Neck;
    if (!h || !n) return;
    let yaw = 0, pitch = 0;
    if (this.gaze && this.pose !== 'sleep' && !this.dozing) {
      h.getWorldPosition(P);
      P2.copy(this.gaze).sub(P);
      const a = Math.atan2(P2.x, P2.z) - this.heading;
      yaw = Math.max(-1.05, Math.min(1.05, Math.atan2(Math.sin(a), Math.cos(a))));
      pitch = Math.max(-0.45, Math.min(0.4, -Math.atan2(P2.y, Math.hypot(P2.x, P2.z))));
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 2.1) yaw = pitch = 0;
    } else if (this.dozing) pitch = 0.16;
    const k = Math.min(1, dt * 3.2 * soft);
    this.turn += (yaw - this.turn) * k;
    this.nod += (pitch - this.nod) * k;
    for (const [b, part] of [[n, 0.4], [h, 0.6]] as const) this.bend(b, this.turn * part, this.nod * part, 0);
  }
  /** Rotate a bone about the person's own upright axes, whatever its rest pose. */
  private bend(b: THREE.Object3D, yaw: number, pitch: number, roll: number) {
    if (Math.abs(yaw) + Math.abs(pitch) + Math.abs(roll) < 1e-3 || !b.parent) return;
    const up = b.parent.getWorldQuaternion(Q), body = this.root.getWorldQuaternion(new THREE.Quaternion());
    const turn = body.clone().multiply(new THREE.Quaternion().setFromEuler(E.set(pitch, yaw, roll, 'YXZ'))).multiply(body.invert());
    const inv = up.clone().invert();
    b.quaternion.premultiply(inv.multiply(turn).multiply(up));
    b.updateMatrixWorld(true);
  }
  /** Asleep: arms folded on the chest, knees a touch bent, slow breath. */
  private settle() {
    const b = Math.sin(this.time * 1.15) * 0.5 + 0.5, sp = this.bones.Spine2;
    if (sp) sp.scale.setScalar(1 + b * 0.018);
    const at = (x: number, y: number, z: number) => this.root.localToWorld(new THREE.Vector3(x, y, z));
    // One hand rests on the belly and rises with it; the other lies open on the ground.
    this.limb('R', 'UpperArm', 'Forearm', 'Hand', at(0.1, this.top + 0.235 + b * 0.014, -0.05), this.dir(-0.25, -0.55, -1), 1);
    this.palm('R', this.dir(-0.35, -0.16, 1), this.dir(0.05, -1, -0.1), 1);
    this.limb('L', 'UpperArm', 'Forearm', 'Hand', at(0, this.top + 0.055, 0.315), this.dir(0, -0.35, 1), 1);
    this.palm('L', this.dir(-1, -0.1, 0.1), this.dir(0, -0.75, -0.65), 1);
    // Ankles loosely crossed, the head rolled a little to one side.
    for (const [side, z, y] of [['L', -0.015, 0.075], ['R', 0.045, 0.165]] as const) {
      const f = this.root.worldToLocal(this.bones[`${side}_Foot`].getWorldPosition(new THREE.Vector3()));
      this.limb(side, 'Thigh', 'Calf', 'Foot', at(f.x + 0.03, this.top + y, z), this.dir(0, 1, side === 'L' ? 0.25 : -0.25), 1);
    }
    if (this.dozing) this.roll(this.head, 0.3);
  }
  /** Sitting back into a sofa: the spine eases into the cushions, hands loose on the thighs. */
  private sinkBack(k: number) {
    for (const [n, a] of [['Spine', -0.17], ['Spine1', -0.1], ['Neck', 0.11], ['Head', 0.09]] as const) if (this.bones[n]) this.bend(this.bones[n], 0, a * k, 0);
    if (this.task || this.uke || this.up || this.hands || this.once) return;
    for (const [side, s] of [['L', 1], ['R', -1]] as const) {
      const hip = this.root.worldToLocal(this.bones[`${side}_Thigh`].getWorldPosition(new THREE.Vector3())), knee = this.root.worldToLocal(this.bones[`${side}_Calf`].getWorldPosition(new THREE.Vector3())), t = s > 0 ? 0.46 : 0.6;
      this.limb(side, 'UpperArm', 'Forearm', 'Hand', this.root.localToWorld(new THREE.Vector3(hip.x + (knee.x - hip.x) * t + s * 0.015, hip.y + (knee.y - hip.y) * t + 0.095, hip.z + (knee.z - hip.z) * t)), this.dir(s, -0.7, -0.5), k);
      this.palm(side, this.dir(-s * 0.32, -0.2, 1), this.dir(0, -1, -0.15), k);
    }
  }
  /** Roll a lying head about the length of the body. */
  private roll(b: THREE.Object3D, a: number) {
    if (!b?.parent) return;
    const up = b.parent.getWorldQuaternion(new THREE.Quaternion()), inv = up.clone().invert();
    b.quaternion.premultiply(inv.multiply(new THREE.Quaternion().setFromAxisAngle(this.dir(1, 0, 0), a)).multiply(up));
    b.updateMatrixWorld(true);
  }
  /** Rest a hand on a point, elbow low and out. */
  private arm(side: 'L' | 'R', target: THREE.Vector3) {
    const lying = this.pose === 'sleep';
    this.limb(side, 'UpperArm', 'Forearm', 'Hand', target, this.dir(side === 'L' ? 1 : -1, lying ? 0 : -1.1, lying ? 0 : -0.5), lying ? 1 : this.reach);
  }
  /** Turn a hand so its fingers lie along a direction. */
  private point(side: 'L' | 'R', to: THREE.Vector3) {
    const H = this.bones[`${side}_Hand`], F = this.bones[`${side}_Finger2`];
    if (!H || !F) return;
    const now = F.getWorldPosition(P).sub(H.getWorldPosition(P2)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(now, to);
    const up = H.parent!.getWorldQuaternion(new THREE.Quaternion()), inv = up.clone().invert();
    H.quaternion.premultiply(inv.multiply(q).multiply(up));
    H.updateMatrixWorld(true);
  }
  /** Bend a limb of two bones so its end meets a point, with the joint pushed toward `out`. */
  private limb(side: 'L' | 'R', upper: string, lower: string, end: string, target: THREE.Vector3, out: THREE.Vector3, much: number) {
    const A = this.bones[`${side}_${upper}`], B = this.bones[`${side}_${lower}`], C = this.bones[`${side}_${end}`];
    if (!A || !B || !C) return;
    const a = A.getWorldPosition(new THREE.Vector3()), b = B.getWorldPosition(new THREE.Vector3()), c = C.getWorldPosition(new THREE.Vector3());
    const l1 = a.distanceTo(b), l2 = b.distanceTo(c), to = target.clone().sub(a), d = Math.min(l1 + l2 - 0.01, Math.max(Math.abs(l1 - l2) + 0.02, to.length()));
    to.normalize();
    out.addScaledVector(to, -out.dot(to)).normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const joint = a.clone().addScaledVector(to, x).addScaledVector(out, y), tip = a.clone().addScaledVector(to, d);
    const aim = (bone: THREE.Object3D, from: THREE.Vector3, now: THREE.Vector3, goal: THREE.Vector3) => {
      const q = new THREE.Quaternion().setFromUnitVectors(now.clone().sub(from).normalize(), goal.clone().sub(from).normalize());
      if (much < 0.98) q.slerp(new THREE.Quaternion(), 1 - much);
      const up = bone.parent!.getWorldQuaternion(new THREE.Quaternion()), inv = up.clone().invert();
      bone.quaternion.premultiply(inv.multiply(q).multiply(up));
      bone.updateMatrixWorld(true);
    };
    aim(A, a, b, joint);
    B.getWorldPosition(b);
    C.getWorldPosition(c);
    aim(B, b, c, tip);
  }
  private say = 0;
  private face(dt: number) {
    this.blinkIn -= dt;
    if (this.blinkIn < -0.16) this.blinkIn = 1.8 + Math.random() * 4.5;
    const shut = this.dozing || this.w.yawn > 0.6 ? 1 : 0, t = -this.blinkIn;
    const blink = t > 0 ? Math.sin(Math.min(1, t / 0.16) * Math.PI) : 0;
    this.lid += (shut - this.lid) * Math.min(1, dt * 3);
    this.grin += (this.smile - this.grin) * Math.min(1, dt * 1.8);
    // Syllables, unevenly, with small pauses for breath.
    this.words = Math.max(0, this.words - dt);
    const q = this.time, open = this.words > 0 && Math.sin(q * 1.9 + this.root.id) > -0.75 ? Math.max(0, Math.sin(q * 17) * 0.45 + Math.sin(q * 11.3 + 1) * 0.35 + 0.25) : 0;
    this.say += (open - this.say) * Math.min(1, dt * 16);
    for (const m of this.faces) {
      const d = m.morphTargetDictionary!, v = m.morphTargetInfluences!;
      v[d.blink] = Math.max(this.lid, blink);
      v[d.smile] = this.grin + Math.sin(this.time * 0.31) * 0.05;
      if (d.speak !== undefined) v[d.speak] = this.say;
    }
    // Eyes are never perfectly still.
    if (this.lid < 0.5) {
      const j = Math.floor(this.time * 0.7), x = (Math.sin(j * 12.9) * 43758.5) % 1, y = (Math.sin(j * 78.2) * 12543.1) % 1;
      for (const k of ['LEye', 'REye']) if (this.bones[k]) this.bend(this.bones[k], x * 0.09, y * 0.04, 0);
    }
  }
}

/** Phones get faces at half the scan's size: the same to the eye, a quarter of the memory. */
async function slim(root: THREE.Object3D, limit: number) {
  const seen = new Set<THREE.Texture>();
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    for (const q of Array.isArray(m) ? m : m ? [m] : []) for (const v of Object.values(q)) if ((v as THREE.Texture)?.isTexture) seen.add(v as THREE.Texture);
  });
  for (const t of seen) {
    const im = t.image as ImageBitmap, k = limit / Math.max(im.width, im.height);
    if (!(k < 1)) continue;
    try {
      const small = await createImageBitmap(im, { resizeWidth: Math.round(im.width * k), resizeHeight: Math.round(im.height * k), resizeQuality: 'high', premultiplyAlpha: 'none', imageOrientation: t.flipY ? 'flipY' : 'from-image' });
      t.flipY = false;
      t.image = small;
      t.needsUpdate = true;
      im.close?.();
    } catch {
      /* keep the full size */
    }
  }
}

export class People {
  /** Widest picture to keep for a face. */
  limit = 2048;
  private files = new Map<string, Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] }>>();
  private file(name: string) {
    let f = this.files.get(name);
    if (!f) {
      f = loader.loadAsync(`${ASSETS}${name}.glb`).then(async (g) => {
        if (!name.startsWith('motion')) {
          if (this.limit < 2048) await slim(g.scene, this.limit);
          dress(g.scene);
        }
        return g;
      });
      f.catch(() => this.files.delete(name));
      this.files.set(name, f);
    }
    return f;
  }
  /** The untouched model, standing as it was built, for fitting clothes to. */
  async model(id: PersonId) {
    return (await this.file(id)).scene;
  }
  async make(id: PersonId): Promise<Person> {
    const def = PERSON[id], [who, motion] = await Promise.all([this.file(id), this.file(`motion-${def.build}`)]);
    return new Person(def, clone(who.scene), motion.animations);
  }
}
