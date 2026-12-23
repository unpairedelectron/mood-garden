// Rare things in the sky: rainbows after rain, shooting stars, northern lights,
// and the paper lanterns you send up yourself. All of it shows in the pond too.

import * as THREE from 'three';
import { U, qs } from './env';
import { heightAt } from './terrain';

export type WonderId = 'rainbow' | 'star' | 'aurora';

const VERT = `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = p.xyww; }`;
const FRAG = `
varying vec3 vD;
uniform float uTime, uBow, uAur, uCloud, uAerial; uniform vec3 uAnti; uniform vec3 uA[3], uB[3]; uniform vec2 uM[3];
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
vec3 spectrum(float x) { // 0 violet .. 1 red
  vec3 c = exp(-(vec3(x) - vec3(.8, .5, .2)) * (vec3(x) - vec3(.8, .5, .2)) / vec3(.058, .04, .036));
  c.r += .16 * exp(-(x - .05) * (x - .05) / .01);
  c = mix(vec3(dot(c, vec3(.4))), c, .72); // sunlight through real drops is never this pure
  return c * smoothstep(0., .3, x) * smoothstep(1., .72, x);
}
// Folded curtains seen from below: long bands, each with fine upright rays.
float curtain(vec2 p, float s) {
  float t = uTime * .035;
  vec2 w = vec2(n2(p * .55 + t + s), n2(p * .55 - t + s * 3.7)) - .5;
  p += w * 2.6;
  float band = abs(p.y + sin(p.x * .7 + s + t * 3.) * .75 + (n2(vec2(p.x * 1.6 + t * 4., s)) - .5) * .5);
  float ray = .45 + .55 * n2(vec2(p.x * 9. + s * 9., uTime * .22 + s));
  return exp(-band * 5.5) * ray * smoothstep(.12, .6, n2(vec2(p.x * .4 - t * 2., s * 5.)));
}
void main() {
  vec3 d = normalize(vD); vec3 c = vec3(0.);
  if (uBow > .003 && d.y > -.02) {
    float a = degrees(acos(clamp(dot(d, uAnti), -1., 1.)));
    float lift = smoothstep(-.01, .1, d.y) * (.75 + .25 * n2(d.xz * 4. + uTime * .02));
    c += spectrum((a - 39.9) / 3.) * .3 * lift * uBow;
    c += spectrum(1. - (a - 49.6) / 4.2) * .05 * lift * uBow;
    c += vec3(.045) * smoothstep(40.6, 30., a) * smoothstep(0., 30., a) * lift * uBow; // brighter inside the arc
  }
  if (uAur > .003 && d.y > .03) {
    vec3 sum = vec3(0.);
    for (int i = 0; i < 9; i++) {
      float k = float(i) / 8.; float lift = 1. + k * .75;
      vec2 p = d.xz / (d.y + .16) * lift * .85; p = mat2(.86, .5, -.5, .86) * p;
      float v = curtain(p, 1.3) + .7 * curtain(p * .8 + vec2(3., 2.2), 6.1);
      sum += v * mix(vec3(.06, .95, .42), k < .55 ? vec3(.1, .7, .75) : vec3(.62, .16, .72), smoothstep(.15, 1., k)) * exp(-k * 1.6);
    }
    c += sum * .16 * smoothstep(.03, .22, d.y) * (1. - .55 * smoothstep(.55, 1., d.y)) * uAur;
    c += vec3(.012, .06, .035) * smoothstep(.0, .3, d.y) * smoothstep(.8, .2, d.y) * uAur;
  }
  for (int i = 0; i < 3; i++) if (uM[i].y > .002) {
    float head = uM[i].x, tail = max(0., head - .32);
    vec3 a = mix(uA[i], uB[i], tail), b = mix(uA[i], uB[i], head), ab = b - a;
    float k = clamp(dot(d - a, ab) / max(dot(ab, ab), 1e-6), 0., 1.);
    float q = distance(d, a + ab * k);
    float wide = mix(.0007, .0021, k * k);
    c += vec3(.8, .92, 1.) * (exp(-q * q / (wide * wide)) * 3. * k * k + exp(-distance(d, b) * 190.) * 1.6) * uM[i].y;
  }
  gl_FragColor = vec4(c * (1. - uCloud), 1.);
}`;

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

interface Kite { x: number; y: number; z: number; vx: number; vz: number; s: number; t: number; life: number; seed: number }
const MAX = 40;

export class Wonders {
  readonly dome: THREE.Mesh;
  readonly group = new THREE.Group();
  /** Which wonders are in the sky right now. */
  readonly now = new Set<WonderId>();
  /** A shooting star just crossed: seconds left to make a wish. */
  wishFor = 0;
  onSeen: (id: WonderId) => void = () => {};
  /** Things already seen; the first aurora is promised early, later ones are rare. */
  seen: (id: WonderId) => boolean = () => false;
  private u = {
    uTime: U.uTime, uAerial: U.uAerial, uBow: { value: 0 }, uAur: { value: 0 }, uCloud: { value: 0 }, uAnti: { value: new THREE.Vector3(0, -0.3, 1) },
    uA: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uB: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uM: { value: [0, 1, 2].map(() => new THREE.Vector2()) },
  };
  private bowLeft = 0;
  private wasRain = 0;
  private aurora = false;
  private shower = false;
  private wasNight = false;
  private starIn = 14;
  private kites: Kite[] = [];
  private paper: THREE.InstancedMesh;
  private halo: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private force = qs.get('sky');

  constructor() {
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 20),
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }),
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -5;
    this.dome.visible = false;

    // A paper lantern: a soft-shouldered bag, brightest at its open mouth.
    const pts = [[0.2, 0], [0.26, 0.12], [0.31, 0.32], [0.32, 0.5], [0.27, 0.66], [0.14, 0.76], [0, 0.79]].map(([x, y]) => new THREE.Vector2(x, y));
    this.paper = new THREE.InstancedMesh(
      new THREE.LatheGeometry(pts, 14),
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        vertexShader: `varying vec3 vP; varying float vA; void main() { vP = position; vA = instanceMatrix[3][3]; mat4 m = instanceMatrix; m[3][3] = 1.; gl_Position = projectionMatrix * modelViewMatrix * m * vec4(position, 1.); }`,
        fragmentShader: `varying vec3 vP; uniform float uTime; void main() { float a = atan(vP.z, vP.x); float rib = .9 + .1 * smoothstep(.25, .0, abs(fract(a * 1.2732) - .5));
          float g = exp(-vP.y * 2.1); vec3 c = mix(vec3(.75, .2, .035), vec3(2.6, 1.25, .38), g) * rib * (.94 + .06 * sin(uTime * 9. + a)); gl_FragColor = vec4(c, 1.); }`,
        uniforms: { uTime: U.uTime },
      }),
      MAX,
    );
    this.halo = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `varying vec2 vU; void main() { vU = uv - .5; vec4 c = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.); c.xy += position.xy * instanceMatrix[0][0]; gl_Position = projectionMatrix * c; }`,
        fragmentShader: `varying vec2 vU; void main() { float d = length(vU) * 2.; gl_FragColor = vec4(vec3(1., .5, .16) * pow(max(0., 1. - d), 3.) * .5, 1.); }`,
      }),
      MAX,
    );
    this.paper.frustumCulled = this.halo.frustumCulled = false;
    this.paper.count = this.halo.count = 0;
    this.group.add(this.dome, this.paper, this.halo);
  }

  /** Send lanterns up: one from your hands, the rest from all over the forest. */
  release(x: number, z: number, yaw: number, n = 26) {
    this.kites = [];
    for (let i = 0; i < Math.min(n, MAX); i++) {
      const a = Math.random() * 6.28, d = i ? 9 + Math.random() * 34 : 3.4;
      const px = i ? x + Math.cos(a) * d : x - Math.sin(yaw) * d, pz = i ? z + Math.sin(a) * d : z - Math.cos(yaw) * d;
      this.kites.push({ x: px, z: pz, y: heightAt(px, pz) + (i ? 0.4 : 0.9), vx: 0, vz: 0, s: 0.9 + Math.random() * 0.5, t: i ? -1.5 - Math.random() * 9 : 0, life: 75 + Math.random() * 20, seed: Math.random() * 99 });
    }
  }
  get flying() {
    return this.kites.length > 0;
  }

  update(dt: number, w: { night: number; cloud: number; rain: number; sun: THREE.Vector3; low: boolean }) {
    const go = (v: number, to: number, rate: number) => v + Math.max(-rate * dt, Math.min(rate * dt, to - v));
    // ---- rainbow: the rain thins while the sun is out
    if (this.wasRain > 0.45 && w.rain <= 0.45 && w.night < 0.2) this.bowLeft = 85;
    this.wasRain = w.rain;
    this.bowLeft -= dt;
    const bow = (this.bowLeft > 0 || this.force === 'bow') && w.night < 0.3 ? 1 : 0;
    this.u.uBow.value = go(this.u.uBow.value, bow, 0.12);
    // Opposite the sun, which is drawn lower than it is so the arc always clears the trees.
    this.u.uAnti.value.set(-w.sun.x, 0, -w.sun.z).normalize().multiplyScalar(0.955).setY(-0.295);

    // ---- night: each one is dealt its own sky
    const night = w.night > 0.6;
    if (night && !this.wasNight) {
      this.aurora = !this.seen('aurora') ? Math.random() < 0.6 : Math.random() < 0.18;
      this.shower = !this.aurora && Math.random() < 0.3;
      this.starIn = 8 + Math.random() * 16;
    }
    this.wasNight = night;
    this.u.uAur.value = go(this.u.uAur.value, (this.aurora && night) || (this.force === 'aurora' && night) ? 1 : 0, 0.07);
    const clear = 1 - w.cloud;
    this.wishFor = Math.max(0, this.wishFor - dt);
    if (night && clear > 0.6) {
      this.starIn -= dt;
      if (this.starIn <= 0) {
        this.starIn = this.shower || this.force === 'stars' ? 1.2 + Math.random() * 4 : 28 + Math.random() * 50;
        this.star();
      }
    }
    for (const m of this.u.uM.value) if (m.x < 1.6) {
      m.x += dt * 1.25;
      m.y = smooth(0, 0.1, m.x) * smooth(1.32, 0.75, m.x) || (m.x < 1.32 ? Math.max(0, 1 - Math.abs(m.x - 0.6) / 0.72) : 0);
    } else m.y = 0;

    this.u.uCloud.value = this.u.uBow.value > 0.01 ? w.cloud * 0.35 : w.cloud;
    this.dome.visible = this.u.uBow.value > 0.003 || this.u.uAur.value > 0.003 || this.u.uM.value.some((m) => m.y > 0.002);
    this.mark('rainbow', this.u.uBow.value > 0.5);
    this.mark('aurora', this.u.uAur.value > 0.5 && clear > 0.5);
    this.mark('star', this.u.uM.value.some((m) => m.y > 0.15));

    // ---- lanterns
    let n = 0;
    for (const k of this.kites) {
      k.t += dt;
      if (k.t < 0) continue;
      const rise = 0.35 + 0.75 * smooth(0, 9, k.t);
      const wind = 0.3 * U.uWind.value * smooth(3, 25, k.t);
      k.vx += (Math.sin(k.t * 0.31 + k.seed) * 0.28 + wind - k.vx) * dt;
      k.vz += (Math.cos(k.t * 0.27 + k.seed) * 0.28 + wind * 0.6 - k.vz) * dt;
      k.x += k.vx * dt;
      k.z += k.vz * dt;
      k.y += rise * dt;
      const f = smooth(0, 1.2, k.t) * smooth(k.life, k.life - 12, k.t), s = k.s * Math.max(0.001, f);
      this.q.setFromEuler(this.e.set(k.vz * 0.35, k.seed, -k.vx * 0.35));
      this.m.compose(new THREE.Vector3(k.x, k.y, k.z), this.q, new THREE.Vector3(s, s, s));
      this.paper.setMatrixAt(n, this.m);
      this.m.makeScale(s * 3.2, 1, 1).setPosition(k.x, k.y + 0.2 * s, k.z);
      this.halo.setMatrixAt(n++, this.m);
    }
    this.kites = this.kites.filter((k) => k.t < k.life);
    this.paper.count = this.halo.count = n;
    this.paper.visible = this.halo.visible = n > 0;
    this.paper.instanceMatrix.needsUpdate = this.halo.instanceMatrix.needsUpdate = true;
  }
  private mark(id: WonderId, on: boolean) {
    if (on && !this.now.has(id)) {
      this.now.add(id);
      this.onSeen(id);
    } else if (!on) this.now.delete(id);
  }
  /** Aim shooting stars where the walker is looking, so they are not missed. */
  yaw = 0;
  private star() {
    const i = this.u.uM.value.findIndex((m) => m.y <= 0.002 && (m.x >= 1.6 || m.x === 0));
    if (i < 0) return;
    const at = (yaw: number, el: number, v: THREE.Vector3) => v.set(-Math.sin(yaw) * Math.cos(el), Math.sin(el), -Math.cos(yaw) * Math.cos(el));
    const y = this.yaw + (Math.random() - 0.5) * 0.9, e = 0.42 + Math.random() * 0.4, side = Math.random() < 0.5 ? -1 : 1;
    at(y, e, this.u.uA.value[i]);
    at(y + side * (0.35 + Math.random() * 0.4), e - 0.12 - Math.random() * 0.18, this.u.uB.value[i]);
    this.u.uM.value[i].set(0.001, 0);
    this.wishFor = 9;
  }
  /** Where a wonder is on the sky, for the camera to check it is in frame. */
  toward(id: WonderId, out: THREE.Vector3): THREE.Vector3 {
    if (id === 'rainbow') return out.copy(this.u.uAnti.value).setY(0).normalize().multiplyScalar(0.92).setY(0.39);
    if (id === 'star') {
      const i = Math.max(0, this.u.uM.value.findIndex((m) => m.y > 0.05));
      return out.copy(this.u.uA.value[i]).lerp(this.u.uB.value[i], 0.6);
    }
    return out.set(-Math.sin(this.yaw) * 0.8, 0.55, -Math.cos(this.yaw) * 0.8); // the lights fill the sky
  }
}
