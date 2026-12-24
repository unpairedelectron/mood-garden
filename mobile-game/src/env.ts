// The living sky: time of day, weather and seasons. Everything here ends up in
// the shared uniforms `U`, which every material in the grove reads.

import * as THREE from 'three';
import type { Air } from './memory';
import type { Settings } from './state';

const ASSETS = `${import.meta.env.BASE_URL}assets/`;
export const qs = new URLSearchParams(location.search);

export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
  uSunColor: { value: new THREE.Color(1, 1, 1) },
  uSky: { value: new THREE.Color(0.5, 0.6, 0.8) },
  uGround: { value: new THREE.Color(0.2, 0.2, 0.15) },
  uFogColor: { value: new THREE.Color(0.7, 0.8, 0.9) },
  /** Haze on the sun's side of the sky. */
  uFogSun: { value: new THREE.Color(0.8, 0.8, 0.8) },
  uFogDensity: { value: 0.006 },
  /** Low-lying mist that pools near the ground. */
  uMist: { value: 0 },
  uWind: { value: 1 },
  /** A wave of light passing through the forest: where from (x, z), how far it has got, how bright. */
  uPulse: { value: new THREE.Vector4(0, 0, 0, 0) },
  uWet: { value: 0 },
  uNight: { value: 0 },
  uAutumn: { value: 0 },
  /** 0 on foot, 1 looking down over the whole forest. */
  /** Trees closer to the lens than this melt away (metres), so they never hide what you look at. */
  uLens: { value: 0 },
  uAerial: { value: 0 },
  /** The nearest campfire: position and strength. */
  uFire: { value: new THREE.Vector4(0, 0, 0, 0) },
};

/** Distance haze plus ground mist, warmed toward the sun. */
export const FOG_GLSL = /* glsl */ `
uniform vec3 uFogColor, uFogSun, uSunDir, uSunColor;
uniform float uFogDensity, uMist, uAerial;
vec3 hazeColor(vec3 dir) { float s = dot(normalize(dir.xz + 1e-5), normalize(uSunDir.xz + 1e-5)) * .5 + .5; return mix(uFogColor, uFogSun, pow(s, 3.5)); }
vec3 haze(vec3 col, vec3 wp) {
  vec3 v = wp - cameraPosition;
  float d = length(v);
  vec3 dir = v / max(d, .001);
  float f = 1. - exp(-pow(uFogDensity * d * (1. - .82 * uAerial), 1.35));
  float low = exp(-max(wp.y + .5, 0.) * .33);
  f = 1. - (1. - f) * exp(-uMist * low * d * .05 * (1. - .95 * uAerial));
  // From above, the land fades out into a ring of mist.
  f = max(f, uAerial * smoothstep(190., 238., length(wp.xz)));
  float s = pow(max(dot(dir, uSunDir), 0.), 5.);
  return mix(col, hazeColor(dir) + uSunColor * s * .1, f);
}`;

const NOISE = /* glsl */ `
float nHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float nNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(nHash(i), nHash(i + vec2(1, 0)), f.x), mix(nHash(i + vec2(0, 1)), nHash(i + vec2(1, 1)), f.x), f.y); }`;

export interface NaturalOptions {
  key: string;
  /** Bend in the wind, metres per metre of height. */
  sway?: number;
  /** Shift greens with the season. */
  season?: boolean;
  /** Light through thin leaves. */
  translucent?: number;
  uniforms?: Record<string, THREE.IUniform>;
  vertexHead?: string;
  /** Replaces the instance transform with a custom world position `wPos`. */
  world?: string;
  begin?: string;
  fragmentHead?: string;
  /** Runs after the colour texture; may edit diffuseColor. */
  color?: string;
  /** Runs last, before haze; may edit outgoingLight. */
  light?: string;
}

/** Give a built-in material the grove's wind, wetness, seasons and haze. */
export function natural<T extends THREE.Material>(mat: T, o: NaturalOptions): T {
  (mat as unknown as { fog: boolean }).fog = false;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime, uWind;\nvarying vec3 vWP; varying vec3 vWN;\n${o.vertexHead ?? ''}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         ${o.begin ?? ''}
         #ifdef USE_INSTANCING
           mat4 iM = modelMatrix * instanceMatrix;
         #else
           mat4 iM = modelMatrix;
         #endif
         ${o.sway
           ? `{ vec3 ib = iM[3].xyz; float hh = max(transformed.y, 0.);
              float w1 = sin(uTime * 1.3 + ib.x * .6 + ib.z * .4 + transformed.x * 2.) + .5 * sin(uTime * 2.9 + ib.x * 1.7 + transformed.z * 3.);
              transformed.xz += vec2(.8, .5) * w1 * hh * ${o.sway.toFixed(3)} * uWind; }`
           : ''}`,
      )
      .replace(
        '#include <project_vertex>',
        `#if 1
           vec3 nn = objectNormal;
         #else
           vec3 nn = normal;
         #endif
         vWN = normalize(mat3(iM) * nn);
         vec3 wPos = (iM * vec4(transformed, 1.)).xyz;
         ${o.world ?? ''}
         vWP = wPos;
         vec4 mvPosition = viewMatrix * vec4(wPos, 1.);
         gl_Position = projectionMatrix * mvPosition;`,
      )
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(wPos, 1.);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN;\nuniform float uTime, uWet, uNight, uAutumn; uniform vec4 uPulse;\n${FOG_GLSL}\n${NOISE}\n${o.fragmentHead ?? ''}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         ${o.season
           ? `{ float gr = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b) * .92) * 14., 0., 1.);
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(2.1, 1.05, .45), gr * uAutumn * .75); }`
           : ''}
         ${o.color ?? ''}
         diffuseColor.rgb *= 1. - .38 * uWet;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `${o.translucent ? `{ vec3 V = normalize(cameraPosition - vWP); outgoingLight += diffuseColor.rgb * uSunColor * pow(max(dot(-V, uSunDir), 0.), 3.) * ${o.translucent.toFixed(2)}; }` : ''}
         ${o.light ?? ''}
         if (uPulse.w > 0.) { float pd = (distance(vWP.xz, uPulse.xy) - uPulse.z) / (1.4 + uPulse.z * .13); outgoingLight += (diffuseColor.rgb + .012) * vec3(1.5, .95, .42) * uPulse.w * exp(-pd * pd); }
         outgoingLight = haze(outgoingLight, vWP);
         #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => 'natural-' + o.key;
  return mat;
}

// --------------------------------------------------------------------- sky
type SkyId = 'night' | 'morning' | 'day' | 'sunset';
interface SkyInfo { u: number; elevation: number; fog: number[]; fogSun: number[]; zenith: number[] }
interface Look { sun: [number, number, number]; power: number; ambient: number; gain: number; fog: number; mist: number; az: number; el: number; noon: number; exposure: number }
const LOOKS: Record<SkyId, Look> = {
  morning: { sun: [1, 0.84, 0.62], power: 5.2, ambient: 1.6, gain: 0.74, fog: 0.007, mist: 0.55, az: -0.5, el: 24, noon: 7.4, exposure: 1.05 },
  day: { sun: [1, 0.95, 0.86], power: 7.6, ambient: 2.6, gain: 1.04, fog: 0.0036, mist: 0, az: 0.5, el: 47, noon: 12.9, exposure: 1 },
  sunset: { sun: [1, 0.58, 0.3], power: 7.4, ambient: 2.1, gain: 0.95, fog: 0.0058, mist: 0.07, az: 1.75, el: 13, noon: 18.1, exposure: 1.2 },
  night: { sun: [0.5, 0.66, 1], power: 3.8, ambient: 1.75, gain: 0.2, fog: 0.0062, mist: 0.35, az: -1.2, el: 48, noon: 0.6, exposure: 1.35 },
};
// [from, to, start hour, end hour] of each cross-fade.
const FADES: [SkyId, SkyId, number, number][] = [
  ['night', 'morning', 5, 6.3], ['morning', 'day', 8.4, 9.8], ['day', 'sunset', 16.1, 17.4], ['sunset', 'night', 18.9, 20.3],
];

const SKY_VERT = /* glsl */ `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`;
const SKY_FRAG = /* glsl */ `
varying vec3 vD;
uniform sampler2D tA, tB, tO;
uniform float uMix, uCloud, uRotA, uRotB, uGainA, uGainB, uGainO, uLow, uTime, uStars;
uniform vec3 uSunDir, uSunColor, uFogColor, uFogSun;
uniform float uDisc, uHazeSky, uAerial;
float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 sky(sampler2D t, vec3 d, float rot) {
  float az = atan(d.z, d.x) / 6.2831853;
  float v = (degrees(asin(clamp(d.y, -1., 1.))) - uLow) / (90. - uLow);
  vec2 uv = vec2(az + rot, clamp(v, .002, .998));
  // Explicit gradients hide the seam where the angle wraps.
  vec2 g = vec2(length(fwidth(d.xz)) / 6.2831853 / max(length(d.xz), .05), fwidth(v));
  return textureGrad(t, uv, vec2(g.x, 0.), vec2(0., g.y)).rgb;
}
void main() {
  vec3 d = normalize(vD);
  vec3 a = sky(tA, d, uRotA) * uGainA;
  vec3 b = uMix > .001 ? sky(tB, d, uRotB) * uGainB : a;
  vec3 c = mix(a, b, uMix);
  if (uStars > .01 && d.y > 0.) {
    vec3 q = d * 160.; vec3 i = floor(q); float r = h3(i);
    float s = step(.986, r) * smoothstep(.5, .05, length(fract(q) - .5));
    c += vec3(.8, .9, 1.1) * s * (.5 + .5 * sin(uTime * (1. + r * 5.) + r * 90.)) * uStars * smoothstep(.03, .4, d.y) * (.4 + fract(r * 77.) * .9);
  }
  float sd = max(dot(d, uSunDir), 0.);
  c += uSunColor * (pow(sd, 1800.) * 5. + pow(sd, 60.) * .1) * uDisc * (1. - uCloud);
  if (uCloud > .001) c = mix(c, sky(tO, d, uRotA + uTime * .0006) * uGainO, uCloud);
  { float s = dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz + 1e-5)) * .5 + .5; c = mix(c, mix(uFogColor, uFogSun, pow(s, 3.5)), uHazeSky * exp(-max(d.y, 0.) * 7.));
    c = mix(c, uFogColor, uAerial * smoothstep(.06, -.05, d.y)); }
  gl_FragColor = vec4(c, 1.);
}`;

export type WeatherId = 'clear' | 'breeze' | 'mist' | 'rain';
/** It never snows here: after autumn the grove goes straight back into flower. */
export const SEASONS = ['spring', 'summer', 'autumn'] as const;

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const col = (a: number[]) => new THREE.Color(a[0], a[1], a[2]);

export class Environment {
  readonly dome: THREE.Mesh;
  readonly sun = new THREE.DirectionalLight(0xffffff, 3);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x445533, 1);
  hour: number;
  weather: WeatherId = 'clear';
  /** 0..3, spring to autumn; fractional parts blend. */
  season = 1;
  rain = 0;
  cloud = 0;
  exposure = 1;
  /** 0 = night, 1 = full daylight. */
  day = 1;
  /** Share of the grove grown from sorrow; it brings gentle rain a little more often. */
  sorrow = 0;
  private warp: { h: number; left: number } | null = null;
  private shift = 0;
  /** What the feelings planted round you do to the light, the mist and the wind. */
  air: Air = { light: [1, 1, 1], mist: 0, wind: 0 };
  /** Another time of year for a while, 0..3; null for now. */
  then: number | null = null;
  private settings: Settings;
  private info!: { low: number; skies: Record<SkyId | 'overcast', SkyInfo> };
  private tex = new Map<string, THREE.Texture>();
  private pending = new Set<string>();
  private mat: THREE.ShaderMaterial;
  private left = 90;
  private fixedWeather = qs.get('weather') as WeatherId | null;
  private small: boolean;
  private c1 = new THREE.Color();
  private c2 = new THREE.Color();

  constructor(settings: Settings, small: boolean) {
    this.settings = settings;
    this.small = small;
    const n = new Date();
    this.hour = qs.has('hour') ? parseFloat(qs.get('hour')!) : n.getHours() + n.getMinutes() / 60;
    if (this.fixedWeather) this.weather = this.fixedWeather;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false,
      uniforms: {
        tA: { value: null }, tB: { value: null }, tO: { value: null }, uMix: { value: 0 }, uCloud: { value: 0 }, uRotA: { value: 0 }, uRotB: { value: 0 },
        uGainA: { value: 1 }, uGainB: { value: 1 }, uGainO: { value: 1 }, uLow: { value: -10 }, uTime: U.uTime, uStars: { value: 0 },
        uSunDir: U.uSunDir, uSunColor: U.uSunColor, uFogColor: U.uFogColor, uFogSun: U.uFogSun, uAerial: U.uAerial, uDisc: { value: 1 }, uHazeSky: { value: 0 },
      },
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), this.mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    this.sun.castShadow = true;
  }

  async load() {
    this.info = await fetch(`${ASSETS}sky/skies.json`).then((r) => r.json());
    const f = this.fade();
    await Promise.all([this.get(f.a), this.get(f.b), this.get('overcast')]);
    this.applySeason();
    if (this.weather === 'rain') {
      this.cloud = 1;
      this.rain = U.uWet.value = 1;
    }
    this.update(0.001);
  }

  private get(id: string): Promise<THREE.Texture> {
    const have = this.tex.get(id);
    if (have) return Promise.resolve(have);
    return new Promise((res, rej) => {
      new THREE.TextureLoader().load(`${ASSETS}sky/${id}.webp`, (t: THREE.Texture<TexImageSource>) => {
        if (this.small) {
          const cv = document.createElement('canvas');
          cv.width = 2048;
          cv.height = 576;
          cv.getContext('2d')!.drawImage(t.image as CanvasImageSource, 0, 0, 2048, 576);
          t.image = cv;
        }
        t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = THREE.RepeatWrapping;
        this.tex.set(id, t);
        this.pending.delete(id);
        res(t);
      }, undefined, rej);
    });
  }

  private fade(): { a: SkyId; b: SkyId; k: number; next: SkyId } {
    const h = this.hour;
    for (let i = 0; i < FADES.length; i++) {
      const [a, b, s, e] = FADES[i];
      if (h < s) return { a, b: a, k: 0, next: b };
      if (h < e) return { a, b, k: smooth(s, e, h), next: b };
    }
    return { a: 'night', b: 'night', k: 0, next: 'morning' };
  }

  /** Move the clock by hand (photo mode). */
  setHour(h: number) {
    this.hour = ((h % 24) + 24) % 24;
  }
  /** Let time run on until this hour. `now` skips straight to it. */
  waitFor(h: number, now = false) {
    this.pace = 1;
    const left = (h - this.hour + 24) % 24;
    if (now) {
      if (this.settings.time === 'clock') this.shift = (this.shift + left) % 24;
      else this.hour = h;
    } else this.warp = { h, left };
  }
  /** How fast the light moves; slower on the first evening. */
  pace = 1;
  /** Clear skies, for a while. */
  /** Remember the hour, to come back to it. */
  mark(): () => void {
    const h = this.hour, s = this.shift, at = Date.now();
    return () => {
      this.warp = null;
      this.shift = s;
      if (this.settings.time !== 'clock') this.hour = (h + (Date.now() - at) / 6e4) % 24;
    };
  }
  fair() {
    if (this.fixedWeather) return;
    this.weather = 'clear';
    this.cloud = this.rain = U.uWet.value = 0;
    this.left = 900;
  }
  get waiting() {
    return !!this.warp;
  }
  setSettings(s: Settings) {
    this.settings = s;
    this.applySeason();
  }

  private seasonOf(d: Date) {
    const m = d.getMonth() + d.getDate() / 31; // 2 = 1 March
    const q = ((m - 2 + (this.settings.hemisphere === 'south' ? 6 : 0) + 12) % 12) / 3;
    return q < 3 ? q : q < 3.5 ? 2 + (q - 3) * 2 : (q - 3.5) * 1.4; // the calendar's winter is half late gold, half early blossom
  }
  /** See the forest at another time of year; null for now. */
  recall(at: number | null) {
    this.then = at === null ? null : this.seasonOf(new Date(at));
    U.uAutumn.value = this.weights()[2];
  }
  private applySeason() {
    const forced = qs.get('season') ?? this.settings.season;
    let s: number;
    if (forced !== 'auto') s = Math.max(0, SEASONS.indexOf(forced as (typeof SEASONS)[number])) + 0.5;
    else s = this.seasonOf(new Date());
    this.season = s;
    const w = this.weights();
    U.uAutumn.value = w[2];
  }
  /** Blend weights for spring, summer and autumn. Seasons hold, then turn over their last weeks. */
  weights(): [number, number, number] {
    const s = this.then ?? this.season, i = Math.floor(s) % 3;
    const k = smooth(0.72, 1, s - Math.floor(s));
    const w: [number, number, number] = [0, 0, 0];
    w[i] = 1 - k;
    w[(i + 1) % 3] += k;
    return w;
  }
  get seasonName() {
    const w = this.weights();
    return SEASONS[w.indexOf(Math.max(...w))];
  }

  private nextWeather() {
    const r = Math.random();
    const wet = 0.2 + Math.min(0.25, this.sorrow * 0.5);
    if (this.weather === 'rain') this.weather = r < 0.55 ? 'clear' : r < 0.8 ? 'mist' : 'breeze';
    else this.weather = r < wet ? 'rain' : r < wet + 0.13 ? 'mist' : r < wet + 0.4 ? 'breeze' : 'clear';
    this.left = this.weather === 'rain' ? 80 + Math.random() * 90 : 130 + Math.random() * 180;
  }

  /** Keeps the light at this hour, whatever the clock says. */
  hold: number | null = null;
  /** Where the sun stands low, when it matters: over the water. */
  aim: number | null = null;
  update(dt: number, frozenClock = false) {
    if (!frozenClock) {
      if (this.settings.time === 'clock' && !qs.has('hour')) {
        const n = new Date();
        this.hour = (n.getHours() + n.getMinutes() / 60 + n.getSeconds() / 3600 + this.shift) % 24;
      } else if (!qs.has('hour')) {
        // One game hour a minute; the night passes a little quicker.
        this.hour = (this.hour + (dt / 60) * this.pace * (this.hour > 20.3 || this.hour < 5 ? 1.7 : 1)) % 24;
      }
      if (this.warp) {
        // The sky wheels round to the hour you are waiting for.
        const step = Math.min(this.warp.left, dt * Math.min(1.6, 0.35 + this.warp.left * 0.5));
        this.warp.left -= step;
        if (this.settings.time === 'clock') this.shift = (this.shift + step) % 24;
        else this.hour = (this.hour + step) % 24;
        if (this.warp.left < 0.01) this.warp = null;
      }
      this.left -= dt;
      if (this.left <= 0 && !this.fixedWeather) this.nextWeather();
    }
    if (this.hold !== null) this.hour = this.hold;
    const w = this.weather;
    const go = (v: number, to: number, rate: number) => v + Math.max(-rate * dt, Math.min(rate * dt, to - v));
    this.cloud = go(this.cloud, w === 'rain' ? 1 : w === 'mist' ? 0.55 : 0, 0.05);
    const pour = w === 'rain' && this.cloud > 0.7 ? 1 : 0;
    this.rain = go(this.rain, pour, 0.07);
    U.uWet.value = go(U.uWet.value, this.rain > 0.3 ? 1 : 0, this.rain > 0.3 ? 0.05 : 0.008);
    U.uWind.value = go(U.uWind.value, w === 'breeze' ? 2.1 : w === 'rain' ? 1.5 : w === 'mist' ? 0.4 : 0.9 + this.air.wind, 0.12);

    // ---- blend the two photographed skies
    const f = this.fade();
    for (const id of [f.b, f.next]) if (!this.tex.has(id) && !this.pending.has(id)) {
      this.pending.add(id);
      void this.get(id).catch(() => this.pending.delete(id));
    }
    for (const [id, t] of this.tex) if (id !== 'overcast' && id !== f.a && id !== f.b && id !== f.next) {
      t.dispose();
      this.tex.delete(id);
    }
    const u = this.mat.uniforms;
    const A = LOOKS[f.a], B = LOOKS[f.b];
    const tA = this.tex.get(f.a) ?? this.tex.get(f.b) ?? u.tA.value;
    const tB = this.tex.get(f.b) ?? tA;
    const k = f.k;
    const drift = (l: Look) => (this.aim ?? l.az) + (((this.hour - l.noon + 36) % 24) - 12) * 0.05;
    const rot = (id: SkyId) => this.info.skies[id].u - drift(LOOKS[id]) / (Math.PI * 2);
    u.tA.value = tA;
    u.tB.value = tB;
    u.tO.value = this.tex.get('overcast');
    u.uMix.value = k;
    u.uRotA.value = rot(f.a);
    u.uRotB.value = rot(f.b);
    u.uGainA.value = A.gain;
    u.uGainB.value = B.gain;
    const mix = (a: number, b: number) => a + (b - a) * k;
    const night = mix(f.a === 'night' ? 1 : 0, f.b === 'night' ? 1 : 0);
    const cl = this.cloud;
    this.day = 1 - night;
    U.uNight.value = night;
    const dusk = mix(f.a === 'sunset' || f.a === 'morning' ? 1 : 0, f.b === 'sunset' || f.b === 'morning' ? 1 : 0);
    const gO = (0.95 - dusk * 0.2) * (1 - night) + 0.045 * night;
    u.uGainO.value = gO;
    u.uCloud.value = cl;
    u.uStars.value = night * (1 - cl);

    // ---- sun or moon. Its direction switches at the middle of a fade, while it is dimmed.
    const S = k < 0.5 ? A : B;
    const az = drift(S), el = THREE.MathUtils.degToRad(S.el);
    U.uSunDir.value.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    const turn = f.a === f.b ? 1 : Math.pow(Math.abs(k * 2 - 1), 0.7);
    const power = S.power * turn * (1 - cl * 0.86);
    this.c1.setRGB(...S.sun);
    const by = this.air.light;
    this.c1.r *= by[0];
    this.c1.g *= by[1];
    this.c1.b *= by[2];
    this.sun.color.copy(this.c1);
    this.sun.intensity = power;
    U.uSunColor.value.copy(this.c1).multiplyScalar(power / Math.PI);
    u.uDisc.value = turn * (night > 0.5 ? 0.35 : 1);

    // ---- ambient light and haze take their colour from the photographs
    const inf = this.info.skies;
    const zen = this.c1.copy(col(inf[f.a].zenith).multiplyScalar(A.gain)).lerp(this.c2.copy(col(inf[f.b].zenith).multiplyScalar(B.gain)), k);
    zen.lerp(this.c2.copy(col(inf.overcast.zenith)).multiplyScalar(gO * 1.05), cl);
    const amb = mix(A.ambient, B.ambient) * (1 + cl * 0.55);
    const fog = U.uFogColor.value.copy(col(inf[f.a].fog).multiplyScalar(A.gain)).lerp(this.c2.copy(col(inf[f.b].fog).multiplyScalar(B.gain)), k);
    fog.lerp(this.c2.copy(col(inf.overcast.fog)).multiplyScalar(gO), cl);
    const fs = U.uFogSun.value.copy(col(inf[f.a].fogSun).multiplyScalar(A.gain)).lerp(this.c2.copy(col(inf[f.b].fogSun).multiplyScalar(B.gain)), k);
    fs.lerp(this.c2.copy(col(inf.overcast.fog)).multiplyScalar(gO), cl);
    // Low sun gilds the morning mist.
    const am = mix(f.a === 'morning' ? 1 : 0, f.b === 'morning' ? 1 : 0) * (1 - cl);
    fs.multiply(this.c2.setRGB(1 + 0.32 * am, 1 + 0.06 * am, 1 - 0.24 * am));
    fog.multiply(this.c2.setRGB(1 - 0.06 * am, 1 - 0.03 * am, 1 + 0.03 * am));
    // The last sun turns the air gold, and the far trees with it.
    const ev = mix(f.a === 'sunset' ? 1 : 0, f.b === 'sunset' ? 1 : 0) * (1 - cl);
    fs.multiply(this.c2.setRGB(1 + 0.4 * ev, 1 + 0.02 * ev, 1 - 0.34 * ev));
    fog.multiply(this.c2.setRGB(1 + 0.16 * ev, 1 - 0.02 * ev, 1 - 0.1 * ev));
    const lift = 1 + 0.25 * (1 - night) * (1 - cl) * (1 - dusk);
    fog.multiplyScalar(lift).multiply(this.c2.setRGB(...by));
    fs.multiplyScalar(lift).multiply(this.c2.setRGB(...by));
    // A little neutral fill keeps shaded greens from turning blue.
    const L = zen.r * 0.25 + zen.g * 0.6 + zen.b * 0.15;
    zen.lerp(this.c2.setRGB(L, L, L), 0.45);
    zen.multiply(this.c2.setRGB(...by));
    this.hemi.color.copy(zen);
    this.hemi.groundColor.setRGB(L * 0.34, L * 0.33, L * 0.22);
    this.hemi.intensity = amb * 2.6;
    U.uSky.value.copy(zen).multiplyScalar((amb * 2.6) / Math.PI);
    U.uGround.value.copy(this.hemi.groundColor).multiplyScalar((amb * 2.6) / Math.PI);
    const misty = w === 'mist' ? 1 : 0;
    U.uFogDensity.value += (mix(A.fog, B.fog) * (this.aim === null ? 1 : 0.62) + cl * 0.004 + misty * 0.006 + this.rain * 0.003 - U.uFogDensity.value) * Math.min(1, dt * 0.4 + (dt < 0.002 ? 1 : 0));
    // Looking into a low sun across water, the far trees must melt into the sky, not stand out from it.
    if (this.aim !== null) fs.lerp(fog, 0.3 + 0.6 * night);
    U.uMist.value += (mix(A.mist, B.mist) + misty * 1.3 + this.air.mist - U.uMist.value) * Math.min(1, dt * 0.25 + (dt < 0.002 ? 1 : 0));
    u.uHazeSky.value = Math.min(1, U.uFogDensity.value * 55 + U.uMist.value * 0.35);
    this.exposure = mix(A.exposure, B.exposure);
  }

  placeSun(focus: THREE.Vector3, extent: number) {
    const far = 90 + extent * 0.6;
    const texel = (extent * 2) / this.sun.shadow.mapSize.x;
    this.sun.target.position.set(Math.round(focus.x / texel) * texel, focus.y, Math.round(focus.z / texel) * texel);
    this.sun.position.copy(this.sun.target.position).addScaledVector(U.uSunDir.value, far);
    this.sun.target.updateMatrixWorld();
  }

  describe(): string {
    const h = Math.floor(this.hour), m = Math.floor((this.hour % 1) * 60);
    const wx = this.rain > 0.3 ? 'rain' : this.weather === 'mist' ? 'mist' : this.weather === 'breeze' ? 'breezy' : this.day < 0.4 ? 'clear night' : 'clear';
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} · ${wx}`;
  }
}
