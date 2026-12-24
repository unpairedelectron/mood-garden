// The pond: a real mirror of the trees and sky, broken by ripples and rain.

import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { FOG_GLSL, U } from './env';
import { POND, WATERS, WORLD, type Water } from './terrain';

export class Pond {
  readonly mesh: Reflector;
  constructor(size: number, height: THREE.Texture, boat: { value: THREE.Vector3 }) {
    const geo = new THREE.CircleGeometry(1.35, 64);
    this.mesh = new Reflector(geo, {
      textureWidth: size,
      textureHeight: size,
      clipBias: 0.02,
      multisample: 0,
      shader: {
        name: 'Pond',
        uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uHeight: { value: null }, uRain: { value: 0 }, uStill: { value: 0 } },
        vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
          void main() { vUv = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `uniform sampler2D tDiffuse, uHeight; uniform float uTime, uWind, uRain, uStill; uniform vec3 uBoat; uniform vec3 uSky;
          varying vec4 vUv; varying vec3 vW;
          ${FOG_GLSL}
          float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
          float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
            return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
          float waves(vec2 p) { float t = uTime; return n2(p * 1.3 + t * vec2(.25, .12)) * .5 + n2(p * 3.1 - t * vec2(.2, .3)) * .3 + n2(p * 7. + t * vec2(.5, -.4)) * .12; }
          vec2 drops(vec2 p) {
            vec2 g = vec2(0.);
            for (int k = 0; k < 2; k++) {
              vec2 q = p * (1.6 + float(k)) + float(k) * 7.3; vec2 i = floor(q), f = fract(q) - .5;
              float r = h2(i); float t = fract(uTime * (.7 + r * .5) + r * 9.);
              vec2 c = f - (vec2(h2(i + 3.), h2(i + 9.)) - .5) * .5; float d = length(c);
              g += c / max(d, .01) * sin((d - t * .45) * 50.) * exp(-abs(d - t * .45) * 22.) * (1. - t);
            }
            return g;
          }
          void main() {
            float shoreD = texture2D(uHeight, vW.xz / ${WORLD.toFixed(1)} + .5).g;
            float e = .08;
            float h0 = waves(vW.xz);
            vec2 slope = vec2(waves(vW.xz + vec2(e, 0.)) - h0, waves(vW.xz + vec2(0., e)) - h0) / e * (.012 + .022 * uWind);
            slope += drops(vW.xz) * .16 * uRain;
            { vec2 b = vW.xz - uBoat.xy; float q = length(b); slope += b / max(q, .2) * sin(q * 7. - uTime * 5.) * exp(-q * .55) * (.012 + .07 * uBoat.z); }
            vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
            vec3 n = normalize(vec3(-slope.x, 1., -slope.y));
            vec4 uv = vUv; uv.xy += slope * uv.w * .32;
            vec3 refl = uStill > .5 ? mix(uFogColor, uSky * 1.3, .55) : texture2DProj(tDiffuse, uv).rgb;
            float fres = .03 + .97 * pow(1. - max(dot(n, V), 0.), 4.2);
            float depth = clamp(-shoreD * .28, 0., 1.);
            vec3 body = mix(vec3(.075, .08, .04), vec3(.012, .03, .028), depth) * (uSky * 1.4 + uSunColor * max(uSunDir.y, 0.) * .8);
            vec3 c = mix(body, refl, clamp(fres + .16, 0., 1.));
            vec3 R = reflect(-V, n);
            c += uSunColor * pow(max(dot(R, uSunDir), 0.), 420.) * 5.;
            float edge = smoothstep(.55, -.35, shoreD + (h0 - .45) * .5);
            gl_FragColor = vec4(haze(c, vW), edge);
          }`,
      },
    });
    const m = this.mesh.material as THREE.ShaderMaterial;
    Object.assign(m.uniforms, U);
    m.uniforms.uHeight.value = height;
    m.uniforms.uBoat = boat;
    m.transparent = true;
    m.depthWrite = false;
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.renderOrder = 2;
    // Waters too far off for a mirror to be told from the sky.
    const plain = m.clone();
    Object.assign(plain.uniforms, U, { uHeight: { value: height }, uBoat: boat, uRain: m.uniforms.uRain, uStill: { value: 1 } });
    this.far = WATERS.map((w) => {
      const o = new THREE.Mesh(this.mesh.geometry, plain);
      o.rotation.x = -Math.PI / 2;
      o.position.set(w.x, w.level, w.z);
      o.scale.setScalar(w.r);
      o.renderOrder = 2;
      this.group.add(o);
      return o;
    });
    this.group.add(this.mesh);
    this.at(POND);
  }
  readonly group = new THREE.Group();
  private far: THREE.Mesh[];
  private now: Water | null = null;
  private at(w: Water) {
    if (w === this.now) return;
    this.now = w;
    this.mesh.position.set(w.x, w.level, w.z);
    this.mesh.scale.setScalar(w.r);
    WATERS.forEach((q, i) => (this.far[i].visible = q !== w));
  }
  /** The mirror follows you to whichever water you are near. */
  follow(p: THREE.Vector3) {
    let best = this.now!, m = Math.hypot(best.x - p.x, best.z - p.z) - best.r - 8;
    for (const w of WATERS) {
      const d = Math.hypot(w.x - p.x, w.z - p.z) - w.r;
      if (d < m) [m, best] = [d, w];
    }
    this.at(best);
    this.mesh.visible = m < 95;
    this.far[WATERS.indexOf(best)].visible = !this.mesh.visible;
  }
  setRain(r: number) {
    (this.mesh.material as THREE.ShaderMaterial).uniforms.uRain.value = r;
  }
}
