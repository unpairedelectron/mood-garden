// Film finish: HDR scene -> light shafts and bloom at quarter size -> tone map
// and grade in one last pass. Kept to a few cheap passes for phone GPUs.

import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });

export class Post {
  /** Extra finish; off on the lowest setting. */
  glow = true;
  readonly sun = new THREE.Vector3(0.5, 0.5, 0); // screen xy, strength
  readonly grade = { uSat: { value: 1.06 }, uWarm: { value: 0 }, uVignette: { value: 0.32 }, uFade: { value: 1 }, uExposure: { value: 1 }, uTime: { value: 0 } };
  private rt: THREE.WebGLRenderTarget;
  private a: THREE.WebGLRenderTarget;
  private b: THREE.WebGLRenderTarget;
  private quad = new FullScreenQuad();
  private bright: THREE.ShaderMaterial;
  private blur: THREE.ShaderMaterial;
  private shaft: THREE.ShaderMaterial;
  private final: THREE.ShaderMaterial;
  private shafts: THREE.WebGLRenderTarget;
  private r: THREE.WebGLRenderer;

  constructor(r: THREE.WebGLRenderer, samples: number) {
    this.r = r;
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.a = new THREE.WebGLRenderTarget(4, 4, o);
    this.b = new THREE.WebGLRenderTarget(4, 4, o);
    this.shafts = new THREE.WebGLRenderTarget(4, 4, o);
    this.bright = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main() {
      vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += min(texture2D(t, vUv + px * (vec2(float(i & 1), float(i >> 1)) * 2. - 1.)).rgb, vec3(12.)); c *= .25;
      float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.85, 2.2, l), l); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.blur = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main() {
      vec4 c = texture2D(t, vUv) * .204; c += (texture2D(t, vUv + d * 1.41) + texture2D(t, vUv - d * 1.41)) * .304; c += (texture2D(t, vUv + d * 3.29) + texture2D(t, vUv - d * 3.29)) * .094; gl_FragColor = c; }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.shaft = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec3 s; uniform float asp;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
      void main() { vec2 dl = (s.xy - vUv) / 26. * .9; vec2 u = vUv + dl * h(vUv * 717.); float w = 1.; vec3 a = vec3(0.);
        for (int i = 0; i < 26; i++) { vec2 q = clamp(u, .002, .998); vec4 c = texture2D(t, q); vec2 e = (q - s.xy) * vec2(asp, 1.); a += c.a * smoothstep(.45, 1.1, c.a) * exp(-dot(e, e) * 9.) * w; w *= .955; u += dl; }
        gl_FragColor = vec4(min(a / 26., vec3(2.)) * s.z, 1.); }`, { t: { value: null }, s: { value: this.sun }, asp: { value: 1 } });
    this.final = pass(`varying vec2 vUv; uniform sampler2D t, tBloom, tShaft; uniform vec3 uTint; uniform float uSat, uWarm, uVignette, uFade, uExposure, uTime, uGlow;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
      vec3 aces(vec3 c) {
        c = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * c;
        c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);
        return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.);
      }
      void main() {
        vec3 c = texture2D(t, vUv).rgb;
        if (uGlow > .5) c += texture2D(tBloom, vUv).rgb * .34 + texture2D(tShaft, vUv).rgb * uTint;
        c *= uExposure;
        float l = dot(c, vec3(.2126, .7152, .0722));
        // Open the shade a little, as an eye would, and keep a clear sky from turning to paint.
        c *= 1. + .6 * exp(-l * 11.);
        c = mix(c, vec3(l), clamp((c.b - max(c.r, c.g)) * .9, 0., .26));
        c = mix(vec3(l), c, uSat);
        c *= mix(vec3(.95, .99, 1.06), vec3(1.05, 1., .94), smoothstep(0., .7, l));
        c = mix(c, c * vec3(1.08, 1., .88), uWarm);
        vec2 q = vUv - .5;
        c *= 1. - uVignette * smoothstep(.1, .75, dot(q, q) * 1.7);
        c = aces(c * 1.35);
        c = mix(c * 12.92, 1.055 * pow(max(c, .0031), vec3(1. / 2.4)) - .055, step(.0031308, c));
        c += (h(vUv * 971. + fract(uTime) * 7.) - .5) * .018;
        gl_FragColor = vec4(c * (1. - uFade), 1.);
      }`, { t: { value: null }, tBloom: { value: null }, tShaft: { value: null }, uTint: { value: new THREE.Color() }, uGlow: { value: 1 }, ...this.grade });
  }

  setSize(w: number, h: number) {
    this.rt.setSize(w, h);
    for (const t of [this.a, this.b, this.shafts]) t.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
  }
  private run(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.r.setRenderTarget(to);
    this.quad.render(this.r);
  }
  render(scene: THREE.Scene, camera: THREE.Camera, sunColor: THREE.Color) {
    const r = this.r;
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(scene, camera);
    const u = this.final.uniforms;
    u.uGlow.value = this.glow ? 1 : 0;
    if (this.glow) {
      this.bright.uniforms.t.value = this.rt.texture;
      this.bright.uniforms.px.value.set(1 / this.rt.width, 1 / this.rt.height);
      this.run(this.bright, this.a);
      if (this.sun.z > 0.01) {
        this.shaft.uniforms.t.value = this.a.texture;
        this.shaft.uniforms.asp.value = this.rt.width / this.rt.height;
        this.run(this.shaft, this.shafts);
      }
      for (const k of [1, 2.2]) {
        this.blur.uniforms.t.value = this.a.texture;
        this.blur.uniforms.d.value.set(k / this.a.width, 0);
        this.run(this.blur, this.b);
        this.blur.uniforms.t.value = this.b.texture;
        this.blur.uniforms.d.value.set(0, k / this.a.height);
        this.run(this.blur, this.a);
      }
      u.tBloom.value = this.a.texture;
      u.tShaft.value = this.shafts.texture;
      (u.uTint.value as THREE.Color).copy(sunColor).multiplyScalar(this.sun.z > 0.01 ? 0.5 : 0);
    }
    u.t.value = this.rt.texture;
    this.run(this.final, null);
  }
}
