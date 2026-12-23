// What falls and drifts through the air: rain, snow, autumn leaves, spring
// petals and sunlit pollen. All of it is moved on the GPU in a box that
// follows the walker.

import * as THREE from 'three';
import { U } from './env';

const BOX = `vec3 wrap(vec3 p, vec3 c, vec3 b) { return c + mod(p - c + b * .5, b) - b * .5; }`;

export class Air {
  readonly group = new THREE.Group();
  readonly px = { value: 800 };
  private rainU = { ...U, uAmt: { value: 0 } };
  private flakeU = { ...U, uPx: this.px, uAmt: { value: 0 } };
  private moteU = { ...U, uPx: this.px, uAmt: { value: 1 } };
  private leafU = { ...U, uAmt: { value: 0 }, uTint: { value: new THREE.Color(1, 0.6, 0.15) }, uTint2: { value: new THREE.Color(0.8, 0.3, 0.08) } };

  constructor(k: number) {
    const rnd3 = (n: number, b: number[]) => Float32Array.from({ length: n * 3 }, (_, i) => Math.random() * b[i % 3]);
    const blend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;

    // Rain: camera-facing streaks.
    {
      const n = Math.round(1500 * k), g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3));
      g.setIndex([0, 1, 2, 1, 3, 2]);
      g.setAttribute('o', new THREE.InstancedBufferAttribute(rnd3(n, [18, 12, 18]), 3));
      g.instanceCount = n;
      this.add(new THREE.Mesh(g, new THREE.ShaderMaterial({
        ...blend, side: THREE.DoubleSide, uniforms: this.rainU,
        vertexShader: `attribute vec3 o; uniform float uTime, uAmt, uWind; varying float vA; ${BOX}
          void main() { float r = fract(o.x * 7.7); vec3 p = wrap(o + vec3(uTime * uWind * .9, -uTime * (9. + r * 3.), 0.), cameraPosition, vec3(18., 12., 18.));
            vec3 to = normalize(cameraPosition - p); vec3 side = normalize(cross(vec3(0., 1., 0.), to));
            float d = distance(p.xz, cameraPosition.xz);
            p += side * position.x * (.0016 + d * .0007) + vec3(-uWind * .035, .34, 0.) * position.y;
            vA = uAmt * smoothstep(9., 5., d) * smoothstep(.4, 1.4, d) * step(r, uAmt + .05); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
        fragmentShader: `uniform vec3 uSky, uSunColor; varying float vA; void main() { float a = vA * .22; gl_FragColor = vec4((uSky * 1.5 + uSunColor * .2) * a, a * .5); }`,
      })));
    }
    // Snow and pollen: round points.
    const points = (n: number, u: Record<string, THREE.IUniform>, move: string, frag: string) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(rnd3(n, [22, 11, 22]), 3));
      this.add(new THREE.Points(g, new THREE.ShaderMaterial({
        ...blend, uniforms: u,
        vertexShader: `uniform float uTime, uAmt, uPx, uWind, uNight; varying float vA; varying vec3 vP; ${BOX}
          void main() { vec3 o = position; float r = fract(o.x * 7.7), t = uTime; ${move}
            vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float d = length(mv.xyz); vA *= smoothstep(11., 6., d) * smoothstep(.25, .9, d); gl_PointSize = clamp(sz * uPx / max(-mv.z, .1), 0., 40.); vP = p; }`,
        fragmentShader: frag,
      })));
    };
    points(Math.round(1500 * k), this.flakeU,
      `vec3 p = wrap(o + vec3(t * uWind * .5 + sin(t * .7 + r * 20.) * .4, -t * (.75 + r * .5), cos(t * .6 + r * 30.) * .4), cameraPosition, vec3(22., 11., 22.)); float sz = .018 + r * .016; vA = uAmt * step(r, uAmt + .02);`,
      `uniform vec3 uSky, uSunColor; varying float vA; varying vec3 vP; void main() { float a = smoothstep(1., .3, length(gl_PointCoord - .5) * 2.) * vA * .9; gl_FragColor = vec4((uSky * 1.1 + uSunColor * .35) * a, a); }`);
    points(Math.round(260 * k), this.moteU,
      `vec3 p = wrap(o + vec3(t * .12 * uWind, sin(t * .25 + r * 30.) * .5, sin(t * .2 + r * 9.) * .5), cameraPosition, vec3(22., 11., 22.)); float sz = .012 + r * .01; vA = uAmt * (.4 + .6 * sin(t * .8 + r * 60.));`,
      `uniform vec3 uSunColor, uSunDir; varying float vA; varying vec3 vP; void main() { float s = pow(max(dot(normalize(vP - cameraPosition), uSunDir), 0.), 4.) * 1.6 + .08; float a = smoothstep(1., 0., length(gl_PointCoord - .5) * 2.) * max(vA, 0.); gl_FragColor = vec4(uSunColor * a * s, 0.); }`);
    // Leaves and petals tumble.
    {
      const n = Math.round(150 * k), g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0.45, 0.12, -0.2, 0.35, 0.1, 0.5, 0, 0, 1, -0.35, 0.1, 0.5, -0.45, 0.12, -0.2], 3));
      g.setIndex([0, 1, 5, 1, 2, 5, 2, 4, 5, 2, 3, 4]);
      g.setAttribute('o', new THREE.InstancedBufferAttribute(rnd3(n, [26, 10, 26]), 3));
      g.instanceCount = n;
      this.add(new THREE.Mesh(g, new THREE.ShaderMaterial({
        side: THREE.DoubleSide, uniforms: this.leafU,
        vertexShader: `attribute vec3 o; uniform float uTime, uAmt, uWind; varying float vR; varying vec3 vN; ${BOX}
          mat3 rx(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); } mat3 ry(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
          void main() { float r = fract(o.x * 7.7), t = uTime * (.8 + r * .5); vR = r;
            vec3 p = wrap(o + vec3(t * uWind * .7 + sin(t * 1.3 + r * 40.) * .7, -t * .8, cos(t * 1.1 + r * 20.) * .7), cameraPosition, vec3(26., 10., 26.));
            mat3 m = ry(t * 1.7 + r * 30.) * rx(sin(t * 2.1 + r * 9.) * 1.2 + r * 6.); vN = m * vec3(0., 1., 0.);
            float d = distance(p, cameraPosition);
            p += m * position * (.028 + .02 * r) * step(r, uAmt) * smoothstep(13., 10., d) * smoothstep(.4, 1., d); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
        fragmentShader: `uniform vec3 uTint, uTint2, uSky, uSunColor, uSunDir; varying float vR; varying vec3 vN; void main() { gl_FragColor = vec4(mix(uTint, uTint2, fract(vR * 17.)) * (uSky + uSunColor * (.35 + .65 * abs(dot(vN, uSunDir)))), 1.); }`,
      })));
    }
  }
  private add(o: THREE.Object3D) {
    o.frustumCulled = false;
    o.renderOrder = 6;
    o.layers.set(1);
    this.group.add(o);
  }

  update(rain: number, snow: number, day: number, cloud: number, season: [number, number, number, number], leaves: number, blossom: number) {
    const [r, f, m, l] = this.group.children;
    this.rainU.uAmt.value = rain;
    this.flakeU.uAmt.value = snow;
    this.moteU.uAmt.value = day * (1 - cloud) * (1 - season[3]);
    const petals = season[0] * blossom;
    const fall = season[2] * leaves;
    this.leafU.uAmt.value = Math.max(petals, fall);
    if (petals > fall) {
      this.leafU.uTint.value.setRGB(0.42, 0.26, 0.72);
      this.leafU.uTint2.value.setRGB(0.6, 0.42, 0.82);
    } else {
      this.leafU.uTint.value.setRGB(0.75, 0.36, 0.05);
      this.leafU.uTint2.value.setRGB(0.55, 0.16, 0.04);
    }
    r.visible = rain > 0.01;
    f.visible = snow > 0.01;
    m.visible = this.moteU.uAmt.value > 0.05;
    l.visible = this.leafU.uAmt.value > 0.02;
  }
}
