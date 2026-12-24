// The forest. Every tree exists twice: far away it is a photograph of the scan
// from the nearest of eight sides; within a couple of dozen metres it becomes
// real 3D – the scanned trunk with some two hundred photographed leaf clusters
// hung back where they grew. Ferns, flowers, rocks and grass are scanned too.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { FOG_GLSL, U, natural } from './env';
import { MOODS, MOOD_BY_ID, type MoodDef, type MoodId } from './moods';
import { bloom } from './memory';
import type { TreeSave } from './state';
import { PLACES, POSTS, SECRETS, offTrail } from './places';
import { HILL, LAKE, POND, POOL, SPRING, WORLD, heightAt, shore } from './terrain';

const ASSETS = `${import.meta.env.BASE_URL}assets/`;

export interface Detail {
  /** Trees nearer than this are drawn in full 3D. */
  near: number;
  maxNear: number;
  /** Trees given their full 3D canopy when seen from above. */
  canopy: number;
  grass: number;
  tile: number;
  /** How far out ferns and flowers are drawn. */
  floor: number;
  /** Largest side of tree textures. */
  tex: number;
}

const TREE_HEAD = /* glsl */ `
attribute vec4 iPosH;   // xyz = foot, w = height (m)
attribute vec3 iRot;    // yaw, random seed (whole part: how much it flowers, of 16), how far the 3D version has faded in
varying float vBloom;
uniform float uTime, uWind, uLens;
varying vec3 vWorld;
varying float vFade, vSeed;
// Looking over the forest, trees right in front of the lens melt away.
float lens(vec3 b) { b.y = clamp(cameraPosition.y, b.y, b.y + 8.); return uLens < .5 ? 1. : smoothstep(uLens * .75, uLens, distance(cameraPosition, b)); }
float swayAt(vec3 base, float seed, float y) {
  return (sin(uTime * .8 + seed * 20. + base.x * .1) * .010 + sin(uTime * 2.1 + seed * 7.) * .004) * uWind * y;
}`;
const TREE_LIGHT = /* glsl */ `
uniform vec3 uSky, uGround, uLeaf;
uniform vec4 uBloom;
uniform float uTime, uWind, uWet, uNight;
uniform vec4 uFire;
varying vec3 vWorld;
varying float vFade, vSeed;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
varying float vBloom;
vec3 shadeTree(vec3 al, vec3 n, float occ) {
  // The scans were photographed from the side; seen from above, crowns face the sky.
  n = normalize(mix(n, vec3(n.x * .5, 1., n.z * .5), .75 * uAerial));
  occ = mix(occ, .45 + .6 * occ, .8 * uAerial);
  // Leaves (much greener than blue) follow the season; bark does not.
  float leaf = smoothstep(.18, .5, (al.g - al.b) / max(al.g, .001));
  al *= mix(vec3(1.), uLeaf * (.86 + .28 * fract(vSeed * 13.7)), leaf);
  float lum = dot(al, vec3(.3, .6, .1));
  // One tree in flower on its own: blossom gathers on some sprays and leaves others green.
  float spray = smoothstep(-.35, .5, sin(vWorld.x * 5.3 + sin(vWorld.y * 3.1)) * sin(vWorld.y * 6.1 + vWorld.z * 3.7) + sin(vWorld.z * 4.7 + vWorld.x) * .5);
  al = mix(al, uBloom.rgb * lum * (.75 + .5 * fract(vSeed * 31.3)), max(uBloom.a, vBloom * (.25 + .75 * spray)) * leaf);
  al *= 1. - .3 * uWet;
  vec3 V = normalize(cameraPosition - vWorld);
  float nl = dot(n, uSunDir);
  float diff = max(nl * .7 + .3, 0.);
  float open = occ * occ;
  vec3 amb = mix(uGround, uSky, n.y * .5 + .5) * mix(.38, 1.3, occ);
  float through = pow(max(dot(-V, uSunDir), 0.), 4.) * leaf;
  vec3 fv = uFire.xyz - vWorld;
  amb += vec3(1., .42, .12) * uFire.w * (.35 + .65 * max(dot(n, normalize(fv)), 0.)) / (1. + dot(fv, fv) * .06);
  return al * (amb + uSunColor * diff * mix(.2, 1.3, open) + uSunColor * through * open * vec3(1.3, 1.5, .5));
}`;

/** A tree's own random number, with how much it is flowering in the whole part. */
const seedOf = (t: TreeSave) => ((((t.id * 0.6180339) % 1) + 1) % 1) * 0.999 + (t.mood === 'sorrow' && t.id > 0 ? Math.round(bloom(t) * 15) : 0);
const FAR_VERT = /* glsl */ `
${TREE_HEAD}
uniform float uAspect;
varying vec2 vUv0, vUv1;
varying float vBlend;
varying vec3 vRight, vToCam;
vec2 cell(float i, vec2 c) { return vec2((mod(i, 4.) + c.x) / 4., 1. - (floor(i / 4.) + 1. - c.y) / 2.); }
void main() {
  vec3 base = iPosH.xyz;
  float H = iPosH.w;
  vec3 to = cameraPosition - base;
  to.y = 0.;
  to = normalize(to + vec3(0., 0., 1e-5));
  vec3 right = vec3(to.z, 0., -to.x);
  float f = mod((atan(to.x, to.z) - iRot.x) / 6.2831853 * 8., 8.);
  float i0 = floor(f);
  vBlend = f - i0;
  vec2 c = vec2(position.x + .5, position.y);
  vUv0 = cell(i0, c);
  vUv1 = cell(mod(i0 + 1., 8.), c);
  vFade = (1. - iRot.z) * lens(base);
  vSeed = fract(iRot.y);
  vBloom = floor(iRot.y) / 16.;
  vWorld = base + right * (position.x * H * uAspect + swayAt(base, fract(iRot.y), position.y * position.y) * H) + vec3(0., position.y * H, 0.);
  vRight = right;
  vToCam = to;
  gl_Position = vFade <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}`;
const FAR_FRAG = /* glsl */ `
uniform sampler2D uAlbedo, uNormal;
${FOG_GLSL}
${TREE_LIGHT}
varying vec2 vUv0, vUv1;
varying float vBlend;
varying vec3 vRight, vToCam;
void main() {
  if (vFade < 1. && 1. - ign(gl_FragCoord.xy) > vFade) discard;
  vec2 stir = vec2(sin(uTime * 1.7 + vWorld.y * 3.1 + vWorld.x), cos(uTime * 1.3 + vWorld.y * 2.3)) * .0005 * uWind;
  float w = smoothstep(.2, .8, vBlend);
  vec4 al = mix(texture2D(uAlbedo, vUv0 + stir), texture2D(uAlbedo, vUv1 + stir), w);
  float a = smoothstep(.28, .6, al.a);
  if (a < .08) discard;
  vec3 nd = mix(texture2D(uNormal, vUv0), texture2D(uNormal, vUv1), w).rgb;
  vec2 nxy = nd.rg * 2. - 1.;
  vec3 n = normalize(vRight * nxy.x + vec3(0., nxy.y, 0.) + vToCam * sqrt(max(1. - dot(nxy, nxy), .04)));
  gl_FragColor = vec4(haze(shadeTree(al.rgb, n, nd.b), vWorld), a);
}`;
const FAR_DEPTH = /* glsl */ `uniform sampler2D uAlbedo; varying vec2 vUv0; varying float vFade; void main() { if (vFade < .5 || texture2D(uAlbedo, vUv0).a < .5) discard; gl_FragColor = vec4(1.); }`;

const LEAF_VERT = /* glsl */ `
${TREE_HEAD}
attribute vec4 aC;      // cluster centre + radius, scan metres
attribute vec2 aK;      // atlas cell, random
uniform float uScan, uKeep;
varying vec2 vU;
varying vec3 vR, vO;
varying float vClose;
void main() {
  float s = iPosH.w / uScan;
  float cy = cos(iRot.x), sy = sin(iRot.x);
  vec3 lc = vec3(aC.x * cy + aC.z * sy, aC.y, -aC.x * sy + aC.z * cy) * s;
  vec3 c = iPosH.xyz + lc;
  float hy = lc.y / iPosH.w;
  c.x += swayAt(iPosH.xyz, fract(iRot.y), hy * hy) * iPosH.w;
  // Each spray moves a little on its own.
  float ph = aK.y * 40. + fract(iRot.y) * 9.;
  c += vec3(sin(uTime * 1.6 + ph), sin(uTime * 1.1 + ph * 1.7) * .6, cos(uTime * 1.4 + ph)) * .035 * uWind * hy * aC.w * s;
  // World-fixed frame in which the cluster was photographed: lighting stays put as you walk round.
  float a = atan(aC.x, aC.z) + iRot.x;
  vO = vec3(sin(a), 0., cos(a));
  vR = vec3(vO.z, 0., -vO.x);
  vec3 to = cameraPosition - c;
  float d = length(to);
  to /= d;
  vec3 r = normalize(vec3(to.z, 0., -to.x) + vec3(1e-5, 0., 0.));
  vec3 u = cross(to, r);
  float tw = sin(uTime * 1.9 + ph) * .05 * uWind;
  vec2 q = mat2(cos(tw), -sin(tw), sin(tw), cos(tw)) * position.xy;
  float keep = step(fract(aK.y * 7.31 + iRot.y), uKeep);
  float R = aC.w * s * 1.04 * keep;
  vWorld = c + (r * q.x + u * q.y) * R + to * aC.w * s * .25;
  vU = vec2((mod(aK.x, 14.) + position.x * .5 + .5) / 14., 1. - (floor(aK.x / 14.) + .5 - position.y * .5) / 14.);
  vFade = iRot.z * lens(iPosH.xyz);
  vClose = smoothstep(1., 2.9, d);
  vSeed = fract(iRot.y + aK.y * .35);
  vBloom = floor(iRot.y) / 16.;
  gl_Position = vFade <= 0. || keep < .5 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}`;
const LEAF_FRAG = /* glsl */ `
uniform sampler2D uAlbedo, uNormal;
${FOG_GLSL}
${TREE_LIGHT}
varying vec2 vU;
varying vec3 vR, vO;
varying float vClose;
void main() {
  float di = ign(gl_FragCoord.xy);
  if (di > min(vFade, vClose)) discard;
  vec4 al = texture2D(uAlbedo, vU);
  float a = smoothstep(.26, .58, al.a);
  if (a < .1) discard;
  vec3 nd = texture2D(uNormal, vU).rgb;
  vec2 nxy = nd.rg * 2. - 1.;
  vec3 n = normalize(vR * nxy.x + vec3(0., nxy.y + .12, 0.) + vO * sqrt(max(1. - dot(nxy, nxy), .04)));
  gl_FragColor = vec4(haze(shadeTree(al.rgb, n, nd.b), vWorld), a);
}`;
const LEAF_DEPTH = /* glsl */ `uniform sampler2D uAlbedo; varying vec2 vU; void main() { if (texture2D(uAlbedo, vU).a < .45) discard; gl_FragColor = vec4(1.); }`;

interface TreeInfo { height: number; radius: number; clusters: number[][] }
interface Species {
  def: MoodDef;
  info: TreeInfo;
  far: THREE.Mesh;
  posH: THREE.InstancedBufferAttribute;
  rot: THREE.InstancedBufferAttribute;
  count: number;
  leafColor: THREE.Color;
  bloom: { value: THREE.Vector4 };
  keep: { value: number };
  near?: { leaves: THREE.Mesh; wood: THREE.InstancedMesh[]; posH: THREE.InstancedBufferAttribute; rot: THREE.InstancedBufferAttribute };
  loading?: Promise<void>;
}
interface Prop { kind: string; v: number; x: number; z: number; s: number; yaw: number; tilt: number; sink: number }

const CAP = 640;
const rnd = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Meshopt files hold quantised integers with the real scale on the node; bake that into plain floats. */
export function unpack(src: THREE.Mesh): THREE.BufferGeometry {
  const geo = src.geometry.clone();
  for (const name of ['position', 'normal', 'uv']) {
    const a = geo.attributes[name] as THREE.BufferAttribute | undefined;
    if (!a) continue;
    const n = a.itemSize;
    const f = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) f[i * n + c] = a.getComponent(i, c);
    geo.setAttribute(name, new THREE.BufferAttribute(f, n));
  }
  geo.applyMatrix4(src.matrixWorld);
  return geo;
}
const meshes = (root: THREE.Object3D) => {
  const out: THREE.Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => (o as THREE.Mesh).isMesh && out.push(o as THREE.Mesh));
  return out;
};
export function treeHeight(t: TreeSave): number {
  if (t.growth > 2) return MOOD_BY_ID[t.mood].height * t.growth; // the very old one
  const g = Math.min(1.25, t.growth);
  const k = g < 1 ? 1 - Math.pow(1 - g, 1.6) : g;
  // The first centimetres are seen up close: it starts from nothing.
  return MOOD_BY_ID[t.mood].height * (0.006 + 0.064 * THREE.MathUtils.smoothstep(g, 0, 0.1) + 0.93 * k) * (0.88 + ((((t.id * 37) % 100) + 100) % 100) / 100 * 0.24);
}

/**
 * GLTFLoader normally re-fetches embedded textures through blob: URLs, which
 * pages with a strict content policy refuse. Hiding createImageBitmap while it
 * sets up makes it use plain <img> loading, which is allowed everywhere.
 */
class PlainImageGLTFLoader extends GLTFLoader {
  /** Some hosts will not serve .glb; the "hosted" build ships each model as base64 in a .json file. */
  async loadAsync(url: string) {
    if (import.meta.env.MODE !== 'hosted') return super.loadAsync(url);
    const { glb } = (await fetch(url.replace(/\.glb$/, '.glb.json')).then((r) => r.json())) as { glb: string };
    const raw = atob(glb);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return this.parseAsync(bytes.buffer, '');
  }
  parse(...a: Parameters<GLTFLoader['parse']>) {
    const g = globalThis as unknown as { createImageBitmap?: unknown };
    const keep = g.createImageBitmap;
    g.createImageBitmap = undefined;
    try {
      super.parse(...a);
    } finally {
      g.createImageBitmap = keep;
    }
  }
}
export const loader = new PlainImageGLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export class Forest {
  readonly group = new THREE.Group();
  /** Trees nobody planted: a few in the clearing, a deep belt round the edge. */
  readonly wild: TreeSave[] = [];
  private species = new Map<MoodId, Species>();
  private kinds = new Map<string, THREE.InstancedMesh[][]>();
  private props: Prop[] = [];
  private detail: Detail;
  /** Trees that are (or are becoming) 3D, and how far they have faded in. */
  private solid = new Map<TreeSave, { fade: number; on: boolean; wood: boolean; slot: number; far: number }>();
  /** Ground kept free of plants and stones: [x, z, radius]. */
  clear: [number, number, number][] = [];
  private aerial = false;
  private aniso = 4;
  private focus = new THREE.Vector3(1e9, 0, 0);
  private grassMat: THREE.Material | null = null;
  private grass: THREE.InstancedMesh | null = null;
  private grassU = { uCenter: { value: new THREE.Vector3() }, uTile: { value: 40 }, uHeight: { value: null as THREE.Texture | null }, uMask: { value: null as THREE.Texture | null } };
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();

  constructor(detail: Detail) {
    this.detail = detail;
  }

  private async tex(file: string, srgb: boolean, limit = this.detail.tex): Promise<THREE.Texture> {
    const t: THREE.Texture<TexImageSource> = await new THREE.TextureLoader().loadAsync(`${ASSETS}${file}`);
    const im = t.image as HTMLImageElement;
    if (Math.max(im.width, im.height) > limit) {
      // Straight-alpha safe downscale: createImageBitmap keeps colour in clear texels, a canvas would not.
      const k = limit / Math.max(im.width, im.height);
      try {
        t.image = await createImageBitmap(im, { resizeWidth: Math.round(im.width * k), resizeHeight: Math.round(im.height * k), resizeQuality: 'medium', premultiplyAlpha: 'none', imageOrientation: 'flipY' });
        t.flipY = false;
      } catch {
        /* keep full size */
      }
    }
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, this.aniso);
    return t;
  }

  async load(heightTex: THREE.Texture, mask: THREE.Texture, aniso: number, progress: (p: number) => void) {
    this.aniso = aniso;
    this.grassU.uHeight.value = heightTex;
    this.grassU.uMask.value = mask;
    let done = 0;
    const PLANTS: [string, number, boolean, boolean][] = [
      // asset, capacity per piece, casts shadow, green
      ['fern_02', 130, false, true], ['shrub_02', 40, true, true], ['shrub_03', 60, true, true], ['shrub_04', 50, true, true], ['searsia_lucida', 26, true, true],
      ['flower_gazania', 110, false, false], ['dandelion_01', 110, false, false], ['celandine_01', 120, false, false], ['periwinkle_plant', 90, false, false],
      ['rock_moss_set_01', 30, true, false], ['rock_07', 26, true, false], ['tree_stump_01', 12, true, false], ['dead_tree_trunk', 10, true, false],
    ];
    const total = MOODS.length + PLANTS.length + 1;
    const tick = () => progress(++done / total);

    await Promise.all([
      ...MOODS.map(async (def) => {
        const [info, albedo, normal] = await Promise.all([
          fetch(`${ASSETS}trees/${def.id}.json`).then((r) => r.json() as Promise<TreeInfo>),
          this.tex(`trees/${def.id}_far.webp`, true, this.detail.tex * 1.25),
          this.tex(`trees/${def.id}_far_n.webp`, false),
        ]);
        const g = new THREE.InstancedBufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3));
        g.setIndex([0, 1, 2, 1, 3, 2]);
        const posH = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
        const rot = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
        g.setAttribute('iPosH', posH);
        g.setAttribute('iRot', rot);
        g.instanceCount = 0;
        const leafColor = new THREE.Color(1, 1, 1);
        const bloom = { value: def.id === 'sorrow' ? new THREE.Vector4(4.6, 4.5, 3.7, 0) : new THREE.Vector4(3.1, 1.75, 5.4, 0) };
        const uniforms = { ...U, uLeaf: { value: leafColor }, uBloom: bloom, uAlbedo: { value: albedo }, uNormal: { value: normal }, uAspect: { value: (info.radius * 2) / info.height } };
        const far = this.card(g, uniforms, FAR_VERT, FAR_FRAG, FAR_DEPTH);
        this.species.set(def.id, { def, info, far, posH, rot, count: 0, leafColor, bloom, keep: { value: 1 } });
        tick();
      }),
      ...PLANTS.map(async ([asset, cap, cast, green]) => {
        const gltf = await loader.loadAsync(`${ASSETS}models/${asset}.glb`);
        const pieces: THREE.InstancedMesh[][] = [];
        const mats = new Map<THREE.Material, THREE.Material>();
        gltf.scene.updateMatrixWorld(true);
        for (const node of gltf.scene.children) {
          pieces.push(meshes(node).map((src) => {
            const old = src.material as THREE.MeshStandardMaterial;
            if (!mats.has(old)) {
              const soft = old.alphaTest > 0;
              const m = new THREE.MeshLambertMaterial({ map: old.map, normalMap: old.normalMap, alphaTest: soft ? 0.42 : 0, side: soft ? THREE.DoubleSide : THREE.FrontSide, alphaToCoverage: soft });
              if (/trunk|stump/.test(asset)) m.color.setScalar(0.62); // these two scans are far paler than their surroundings
              if (m.map) m.map.anisotropy = Math.min(4, aniso);
              mats.set(old, natural(m, { key: `p${soft ? 1 : 0}${green ? 1 : 0}${old.normalMap ? 1 : 0}`, sway: soft ? 0.05 : 0, season: green, translucent: soft ? 1 : 0 }));
            }
            const im = new THREE.InstancedMesh(unpack(src), mats.get(old)!, cap);
            im.count = 0;
            im.castShadow = cast;
            im.receiveShadow = true;
            im.frustumCulled = false;
            if (!cast) im.layers.set(1); // too small to matter in the pond's reflection
            this.group.add(im);
            return im;
          }));
        }
        this.kinds.set(asset, pieces);
        tick();
      }),
      this.tex('ground/grass_tufts.webp', true, 2048).then((t) => {
        this.buildGrass(t);
        tick();
      }),
    ]);
    this.buildScenery();
  }

  private card(g: THREE.InstancedBufferGeometry, uniforms: Record<string, THREE.IUniform>, vert: string, frag: string, depth: string) {
    const mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, alphaToCoverage: true, side: THREE.DoubleSide });
    // Shadow passes default to back faces; a card has none, so ask for both.
    mat.shadowSide = THREE.DoubleSide;
    const mesh = new THREE.Mesh(g, mat);
    mesh.customDepthMaterial = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: depth, uniforms, side: THREE.DoubleSide });
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  /** Fetch the close-up version of a species the first time one stands near you. */
  private loadNear(sp: Species): Promise<void> {
    return (sp.loading ??= (async () => {
      const id = sp.def.id;
      const [albedo, normal, gltf] = await Promise.all([this.tex(`trees/${id}_near.webp`, true), this.tex(`trees/${id}_near_n.webp`, false), loader.loadAsync(`${ASSETS}trees/${id}_wood.glb`)]);
      const n = this.detail.maxNear + 4;
      const posH = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      const rot = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      const g = new THREE.InstancedBufferGeometry();
      const p: number[] = [], c: number[] = [], k: number[] = [], ix: number[] = [];
      const r = rnd(id.length * 991 + 5);
      sp.info.clusters.forEach((cl, i) => {
        const h = r();
        for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          p.push(x, y, 0);
          c.push(...cl);
          k.push(i, h);
        }
        ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
      });
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 4));
      g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 2));
      g.setIndex(ix);
      g.setAttribute('iPosH', posH);
      g.setAttribute('iRot', rot);
      g.instanceCount = 0;
      const uniforms = { ...U, uLeaf: { value: sp.leafColor }, uBloom: sp.bloom, uAlbedo: { value: albedo }, uNormal: { value: normal }, uScan: { value: sp.info.height }, uKeep: sp.keep };
      const leaves = this.card(g, uniforms, LEAF_VERT, LEAF_FRAG, LEAF_DEPTH);
      const wood = meshes(gltf.scene).map((src) => {
        const old = src.material as THREE.MeshStandardMaterial;
        const m = natural(new THREE.MeshLambertMaterial({ map: old.map, normalMap: old.normalMap, normalScale: new THREE.Vector2(1.3, 1.3) }), {
          key: 'wood',
          vertexHead: 'attribute vec3 iRot; varying float vF; uniform float uLens;',
          world: 'vec3 lb = iM[3].xyz; lb.y = clamp(cameraPosition.y, lb.y, lb.y + 8.); vF = iRot.z * (uLens < .5 ? 1. : smoothstep(uLens * .75, uLens, distance(cameraPosition, lb)));',
          fragmentHead: 'varying float vF;',
          color: `if (vF < 1. && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > vF) discard;
                  diffuseColor.rgb *= mix(vec3(1.), vec3(.72, .92, .55), smoothstep(.45, .9, nNoise(vWP.xz * 2. + vWP.y * 1.3)) * .7 * smoothstep(3., 0., vWP.y - .3));`,
        });
        if (old.map) old.map.anisotropy = Math.min(4, this.aniso);
        const geo = unpack(src);
        geo.scale(1 / sp.info.height, 1 / sp.info.height, 1 / sp.info.height);
        geo.setAttribute('iRot', rot);
        const im = new THREE.InstancedMesh(geo, m, n);
        im.count = 0;
        im.castShadow = im.receiveShadow = true;
        im.frustumCulled = false;
        this.group.add(im);
        return im;
      });
      sp.near = { leaves, wood, posH, rot };
      this.focus.x = 1e9; // place it on the next sync
    })().catch((e) => {
      console.warn('close-up tree unavailable', sp.def.id, e);
      sp.loading = undefined;
    }));
  }
  /** Loads the close-up trees around a point before play starts. */
  async preload(trees: TreeSave[], p: THREE.Vector3) {
    const ids = new Set([...trees, ...this.wild].filter((t) => Math.hypot(t.x - p.x, t.z - p.z) < this.detail.near).map((t) => t.mood));
    await Promise.all([...ids].map((id) => this.loadNear(this.species.get(id)!)));
  }

  setSeason(w: [number, number, number]) {
    for (const sp of this.species.values()) {
      const l = sp.def.leaf;
      sp.leafColor.setRGB(0, 0, 0);
      for (let i = 0; i < 3; i++) {
        sp.leafColor.r += l[i][0] * w[i];
        sp.leafColor.g += l[i][1] * w[i];
        sp.leafColor.b += l[i][2] * w[i];
      }
      // Jacarandas flower violet in spring.
      sp.bloom.value.w = sp.def.id === 'love' ? w[0] * 0.92 : 0;
      sp.keep.value = 1 - w[2] * sp.def.sheds;
    }
  }

  // ---------------------------------------------------------------- grass
  private buildGrass(map: THREE.Texture) {
    const g = new THREE.BufferGeometry();
    const p: number[] = [], uv: number[] = [], ix: number[] = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      const c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5;
      const b = p.length / 3;
      p.push(-c, 0, -s, c, 0, s, -c, 0.5, -s, c, 0.5, s);
      uv.push(0, 0, 1, 0, 0, 1, 1, 1);
      ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.3, side: THREE.DoubleSide, alphaToCoverage: true });
    // Card backs must not flip the up-facing normal.
    m.side = THREE.DoubleSide;
    this.grassMat = natural(m, {
      key: 'grass', season: true, translucent: 1.3, uniforms: this.grassU,
      vertexHead: 'uniform vec3 uCenter; uniform float uTile; uniform sampler2D uHeight, uMask; varying float vH; varying float vTone;',
      begin: '',
      world: `
        vec3 ip = instanceMatrix[3].xyz;
        float HALF = uTile * .5;
        vec2 rel = mod(ip.xz - uCenter.xz + HALF, uTile) - HALF;
        vec2 wxz = uCenter.xz + rel;
        vec2 huv = wxz / ${WORLD.toFixed(1)} + .5;
        vec4 hd = texture2D(uHeight, huv);
        vec4 mk = texture2D(uMask, huv);
        float dd = length(rel);
        float patchy = .5 + .5 * sin(wxz.x * .21 + 1.3 * sin(wxz.y * .17)) * sin(wxz.y * .19 + 2.);
        float k = (1. - smoothstep(HALF * .8, HALF * .99, dd)) * smoothstep(.35, 1.3, dd);
        k *= smoothstep(.1, 1.1, hd.g) * (1. - .92 * smoothstep(.15, .7, mk.g)) * (1. - .6 * smoothstep(.3, .95, mk.r));
        // Nothing takes root on bare rock.
        const float E = 1. / ${WORLD.toFixed(1)};
        k *= 1. - smoothstep(.55, 1.1, length(vec2(texture2D(uHeight, huv + vec2(E, 0.)).r, texture2D(uHeight, huv + vec2(0., E)).r) - hd.r));
        float reeds = (1. - smoothstep(1.2, 3.6, hd.g)) * step(.35, ip.y * .25 + .1);
        vec3 lp = mat3(instanceMatrix) * position;
        lp.xz *= k * (1. - .3 * reeds);
        lp.y *= k * (.62 + .75 * patchy) * (1. + 1.7 * reeds);
        float top = uv.y;
        float gust = sin(uTime * 1.1 + wxz.x * .35 + wxz.y * .22) + .5 * sin(uTime * 2.7 + wxz.x * 1.3 - wxz.y * .9);
        lp.xz += vec2(.8, .5) * (gust * .055 + .03) * top * uWind * k;
        wPos = vec3(wxz.x, hd.r - .02, wxz.y) + lp;
        vWN = vec3(0., 1., 0.);
        vH = top;
        vTone = patchy;
        vMapUv = vec2(mod(ip.y, 2.) + uv.x, 1. - floor(ip.y * .5) + uv.y) * .5;`,
      fragmentHead: 'varying float vH; varying float vTone;',
      color: `diffuseColor.rgb *= mix(.5, 1.25, vH) * mix(vec3(.85, 1.05, .7), vec3(1.12, 1.16, .74), vTone);`,
    });
    const inner = this.grassMat.onBeforeCompile;
    this.grassMat.onBeforeCompile = (s, r) => {
      inner.call(this.grassMat!, s, r);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
      // Instances are placed in world space, so their normal is simply "up".
      s.vertexShader = s.vertexShader.replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);');
    };
    this.setGrass(g);
  }
  private setGrass(g: THREE.BufferGeometry) {
    const { grass: n, tile } = this.detail;
    this.grassU.uTile.value = tile;
    const im = new THREE.InstancedMesh(g, this.grassMat!, n);
    const r = rnd(99);
    for (let i = 0; i < n; i++) {
      const sc = 0.75 + r() * 0.6;
      this.q.setFromEuler(this.e.set(0, r() * 6.28, 0));
      // y carries the tuft variant; the shader seats the tuft on the ground.
      this.m4.compose(this.v.set(r() * tile, i % 4, r() * tile), this.q, this.s.set(sc, sc, sc));
      im.setMatrixAt(i, this.m4);
    }
    im.receiveShadow = true;
    im.frustumCulled = false;
    im.layers.set(1); // left out of the pond's reflection
    this.grass = im;
    this.group.add(im);
  }
  setDetail(d: Detail) {
    const rebuild = d.grass !== this.detail.grass || d.tile !== this.detail.tile;
    this.detail = { ...d, maxNear: Math.min(d.maxNear, this.detail.maxNear), tex: this.detail.tex };
    if (rebuild && this.grass) {
      const g = this.grass.geometry;
      this.group.remove(this.grass);
      this.grass.dispose();
      this.setGrass(g);
    }
    this.focus.x = 1e9;
  }

  // ------------------------------------------------------------ placement
  private buildScenery() {
    const r = rnd(2024);
    const add = (kind: string, x: number, z: number, s: number, tilt = 0, sink = 0, wet = 0.6) => {
      if (shore(x, z) < wet) return;
      this.props.push({ kind, v: Math.floor(r() * 8), x, z, s, yaw: r() * 6.28, tilt, sink });
    };
    const ring = (n: number, lo: number, hi: number, f: (x: number, z: number) => void) => {
      for (let i = 0; i < n; i++) {
        const a = r() * 6.28, d = lo + Math.sqrt(r()) * (hi - lo);
        f(Math.cos(a) * d, Math.sin(a) * d);
      }
    };
    ring(70, 5, 96, (x, z) => add(r() < 0.35 ? 'rock_07' : 'rock_moss_set_01', x, z, 0.5 + r() * 1.3, (r() - 0.5) * 0.3, 0.14));
    ring(9, 12, 80, (x, z) => add('tree_stump_01', x, z, 0.9 + r() * 0.5, 0, 0.03));
    ring(9, 14, 80, (x, z) => add('dead_tree_trunk', x, z, 0.9 + r() * 0.5, 0, 0.05));
    ring(46, 10, 90, (x, z) => add(['shrub_02', 'shrub_03', 'shrub_04', 'searsia_lucida'][Math.floor(r() * 4)], x, z, 0.7 + r() * 0.8));
    // Drifts of wild flowers.
    ring(26, 6, 84, (x, z) => {
      const kind = ['celandine_01', 'dandelion_01', 'flower_gazania', 'periwinkle_plant'][Math.floor(r() * 4)];
      for (let i = 0; i < 9; i++) add(kind, x + (r() + r() - 1) * 3.2, z + (r() + r() - 1) * 3.2, 0.7 + r() * 0.8);
    });
    // Stones and ferns along the water, boulders on the lookout.
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * 6.28 + r() * 0.2, d = POND.r * (0.95 + r() * 0.4);
      add(i % 3 ? 'rock_moss_set_01' : 'fern_02', POND.x + Math.cos(a) * d, POND.z + Math.sin(a) * d, 0.5 + r() * 0.9, (r() - 0.5) * 0.4, 0.2, -0.8);
    }
    for (let i = 0; i < 5; i++) add('rock_07', HILL.x + (r() - 0.5) * 9, HILL.z + (r() - 0.5) * 9, 0.7 + r() * 1.1, 0, 0.15);

    const ids: MoodId[] = ['joy', 'calm', 'hope', 'courage', 'courage', 'hope', 'sorrow', 'love'];
    const plant = (x: number, z: number, g: number) => {
      if (shore(x, z) < 3.5 || Math.hypot(x - HILL.x, z - HILL.z) < 9) return;
      if (this.wild.some((t) => Math.hypot(t.x - x, t.z - z) < 4.2)) return;
      this.wild.push({ id: -this.wild.length - 1, mood: ids[Math.floor(r() * ids.length)], note: '', planted: 0, x, z, rot: r() * 6.28, growth: g });
    };
    for (let i = 0; i < 20; i++) {
      const a = r() * 6.28, d = 20 + r() * 50;
      plant(Math.cos(a) * d, Math.sin(a) * d, 0.55 + r() * 0.5);
    }
    // Two old trees beside the start, so the first view already has a forest to walk toward.
    plant(-9, -9, 1.1);
    plant(12, -13, 1);
    // Then the wide forest beyond. Each stretch has its own favourite tree, and now and then a glade opens.
    const taken = (x: number, z: number, more: number) => PLACES.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + more) || SECRETS.some((s) => Math.hypot(s.x - x, s.z - z) < 3.6) || POSTS.some((s) => Math.hypot(s.x - x, s.z - z) < 2.6);
    for (let i = 0; i < 1750; i++) {
      const a = r() * 6.28, d = Math.sqrt(80 * 80 + r() * (236 * 236 - 80 * 80)), x = Math.cos(a) * d, z = Math.sin(a) * d, s = r();
      if (taken(x, z, 1.5) || offTrail(x, z) < 3 || (Math.sin(x * 0.043 + 2) * Math.sin(z * 0.051 + 0.7) > 0.72 && s < 0.85)) continue;
      const own = ids[Math.floor((Math.sin(x * 0.017 + 1.3) + Math.sin(z * 0.021 + x * 0.006)) * 2 + 4) % ids.length], n = this.wild.length;
      plant(x, z, 0.7 + s * 0.6);
      if (this.wild.length > n && r() < 0.6) this.wild[n].mood = own;
    }
    ring(1750, 88, 214, (x, z) => {
      const k = r(), way = offTrail(x, z), big = k < 0.42;
      if (taken(x, z, big ? 0 : -4) || way < (big ? 2.4 : 1.3)) return;
      if (k < 0.2) add(k < 0.06 ? 'rock_07' : 'rock_moss_set_01', x, z, 0.5 + r() * 1.5, (r() - 0.5) * 0.3, 0.14);
      else if (k < 0.23) add('tree_stump_01', x, z, 0.9 + r() * 0.5, 0, 0.03);
      else if (k < 0.27) add('dead_tree_trunk', x, z, 0.9 + r() * 0.5, 0, 0.05);
      else if (big) add(['shrub_02', 'shrub_03', 'shrub_04', 'searsia_lucida'][Math.floor(r() * 4)], x, z, 0.7 + r() * 0.8);
      else if (k < 0.5) for (let i = 0; i < 9; i++) add(['celandine_01', 'dandelion_01', 'flower_gazania', 'periwinkle_plant'][Math.floor(k * 100) % 4], x + (r() + r() - 1) * 3.2, z + (r() + r() - 1) * 3.2, 0.7 + r() * 0.8);
      else if (k < 0.6) for (let i = 0; i < 5; i++) add('fern_02', x + (r() - 0.5) * 3, z + (r() - 0.5) * 3, 0.8 + r() * 0.8);
    });
    // Stones and reeds round the other waters, and moss where the falls keep things wet.
    for (const [w, n] of [[LAKE, 64], [POOL, 26], [SPRING, 26]] as const) for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + r() * 0.2, d = w.r * (0.97 + r() * 0.28);
      const x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d;
      if (w === LAKE && Math.hypot(x - PLACES.find((p) => p.id === 'lake')!.x + 8, z + 6) < 5) continue;
      add(i % 3 ? 'rock_moss_set_01' : 'fern_02', x, z, (w === LAKE ? 0.6 : 0.4) + r() * 0.8, (r() - 0.5) * 0.4, 0.2, -0.8);
    }
  }
  private seat = new Map<TreeSave, [number, number, number]>();
  /** Height of the ground at a tree, worked out once. */
  private base(t: TreeSave): number {
    let s = this.seat.get(t);
    if (!s || s[0] !== t.x || s[1] !== t.z) this.seat.set(t, (s = [t.x, t.z, heightAt(t.x, t.z)]));
    return s[2];
  }

  private put(p: Prop, scale: number) {
    const pieces = this.kinds.get(p.kind);
    if (!pieces) return;
    const set = pieces[p.v % pieces.length];
    this.q.setFromEuler(this.e.set(p.tilt, p.yaw, p.tilt * 0.6));
    this.m4.compose(this.v.set(p.x, heightAt(p.x, p.z) - p.sink * scale, p.z), this.q, this.s.set(scale, scale, scale));
    for (const im of set) if (im.count < im.instanceMatrix.count) im.setMatrixAt(im.count++, this.m4);
  }

  /** What the floor grows round each planted tree as it matures. */
  private undergrowth(t: TreeSave, out: (p: Prop, s: number) => void) {
    const life = Math.min(1, Math.max(0, (t.growth - 0.25) / 0.6));
    if (life <= 0) return;
    const def = MOOD_BY_ID[t.mood];
    const r = rnd(t.id * 7919 + 13);
    const reach = 1.4 + def.height * 0.24;
    const ring = (n: number, kind: string, min: number, max: number, lo: number, hi: number) => {
      for (let i = 0; i < n; i++) {
        const a = r() * 6.28, d = min + r() * (max - min);
        const s = (lo + r() * (hi - lo)) * Math.min(1, Math.max(0, life * 1.6 - (i / n) * 0.6));
        const p = { kind, v: Math.floor(r() * 8), x: t.x + Math.cos(a) * d, z: t.z + Math.sin(a) * d, s: 1, yaw: r() * 6.28, tilt: 0, sink: 0 };
        if (s > 0.02 && shore(p.x, p.z) > 0.6) out(p, s);
      }
    };
    ring(def.conifer ? 7 : 4, 'fern_02', 0.7, reach, 0.8, 1.6);
    ring(1, ['shrub_03', 'shrub_02', 'shrub_04', 'searsia_lucida'][Math.floor(r() * 4)], reach * 0.7, reach * 1.3, 0.7, 1.3);
    if (def.flowering) ring(9, 'flower_gazania', reach * 0.4, reach * 1.6, 0.9, 1.6);
    else ring(5, r() < 0.5 ? 'celandine_01' : 'dandelion_01', reach * 0.4, reach * 1.6, 0.9, 1.6);
    if (def.id === 'sorrow' || def.id === 'calm') ring(5, 'periwinkle_plant', 0.8, reach * 1.2, 0.9, 1.5);
  }

  /** While true, trees appear in 3D at once instead of dissolving in (used before play starts). */
  instant = true;
  /** Call every frame; only does work when you have moved, or while a tree is changing over. */
  setFocus(p: THREE.Vector3, trees: TreeSave[], dt: number, aerial = false) {
    if (aerial !== this.aerial) {
      this.aerial = aerial;
      this.focus.x = 1e9;
    }
    let done = false;
    for (const [t, st] of this.solid) {
      const to = st.on ? 1 : 0;
      if (st.fade === to) continue;
      st.fade = Math.min(1, Math.max(0, st.fade + (to ? dt : -dt) / 0.7));
      const sp = this.species.get(t.mood)!;
      sp.near!.rot.setZ(st.slot, st.fade);
      sp.near!.rot.needsUpdate = true;
      if (st.far >= 0) sp.rot.setZ(st.far, st.wood ? st.fade : 0);
      sp.rot.needsUpdate = true;
      if (st.fade === 0) {
        this.solid.delete(t);
        done = true;
      }
    }
    if (done) this.focus.x = 1e9;
    this.grassU.uCenter.value.copy(p);
    if (Math.hypot(p.x - this.focus.x, p.z - this.focus.z) > 3) this.sync(trees, p);
  }

  /** Rebuild instances: every tree as a photograph, near ones in 3D, and the floor around you. */
  sync(trees: TreeSave[], p: THREE.Vector3) {
    this.focus.copy(p);
    const all = [...trees, ...this.wild];
    const R = this.detail.near;
    const close = all
      .map((t) => ({ t, d: Math.hypot(t.x - p.x, t.z - p.z) }))
      .filter((c) => c.d < (this.aerial ? 100 : R + 8))
      .sort((a, b) => a.d - b.d);
    for (const st of this.solid.values()) st.on = false;
    let budget = this.detail.maxNear, canopy = this.aerial ? this.detail.canopy : 0;
    for (const { t, d } of close) {
      const sp = this.species.get(t.mood)!;
      if (!sp.near) {
        void this.loadNear(sp);
        continue;
      }
      const st = this.solid.get(t);
      // A little slack stops a tree flickering between the two when you hover at the edge.
      const wood = budget > 0 && d <= R + (st ? 3 : 0);
      if (wood) budget--;
      else if (canopy > 0) canopy--; // leaves in 3D round the photographed trunk
      else continue;
      if (st) {
        st.on = true;
        if (wood !== st.wood && st.fade < 1 && wood) st.fade = 0;
        st.wood = wood;
      } else this.solid.set(t, { fade: this.instant ? 1 : 0, on: true, wood, slot: -1, far: -1 });
    }
    const alive = new Set(all);
    for (const t of this.solid.keys()) if (!alive.has(t)) this.solid.delete(t);
    const used = new Map<MoodId, number>();
    const woods = new Map<MoodId, number>();
    for (const [t, st] of [...this.solid].sort((a, b) => Number(b[1].wood) - Number(a[1].wood))) {
      const sp = this.species.get(t.mood)!;
      const i = used.get(t.mood) ?? 0;
      if (i >= sp.near!.posH.count) {
        this.solid.delete(t);
        continue;
      }
      const h = treeHeight(t);
      const y = this.base(t) - 0.025 * h;
      sp.near!.posH.setXYZW(i, t.x, y, t.z, h);
      sp.near!.rot.setXYZ(i, t.rot, seedOf(t), st.fade);
      this.q.setFromEuler(this.e.set(0, t.rot, 0));
      this.m4.compose(this.v.set(t.x, y, t.z), this.q, this.s.set(h, h, h));
      if (st.wood) {
        for (const w of sp.near!.wood) if (i < w.instanceMatrix.count) w.setMatrixAt(i, this.m4);
        woods.set(t.mood, i + 1);
      }
      st.slot = i;
      used.set(t.mood, i + 1);
    }
    this.order.length = 0;
    for (const sp of this.species.values()) {
      sp.count = 0;
      if (!sp.near) continue;
      const n = used.get(sp.def.id) ?? 0;
      (sp.near.leaves.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
      sp.near.leaves.visible = n > 0;
      sp.near.posH.needsUpdate = sp.near.rot.needsUpdate = true;
      for (const w of sp.near.wood) {
        w.count = Math.min(woods.get(sp.def.id) ?? 0, w.instanceMatrix.count);
        w.visible = w.count > 0;
        w.instanceMatrix.needsUpdate = true;
      }
    }
    for (const t of all) {
      const sp = this.species.get(t.mood)!;
      if (sp.count >= CAP) continue;
      const h = treeHeight(t), st = this.solid.get(t);
      sp.posH.setXYZW(sp.count, t.x, this.base(t) - 0.025 * h, t.z, h);
      sp.rot.setXYZ(sp.count, t.rot, seedOf(t), st?.wood ? st.fade : 0);
      if (st) st.far = sp.count;
      if (t.id > 0) this.order.push([t, sp, sp.count]);
      sp.count++;
    }
    for (const sp of this.species.values()) {
      (sp.far.geometry as THREE.InstancedBufferGeometry).instanceCount = sp.count;
      sp.posH.needsUpdate = sp.rot.needsUpdate = true;
    }

    for (const ps of this.kinds.values()) for (const set of ps) for (const im of set) im.count = 0;
    const BIG = this.aerial ? 80 : 46, SMALL = this.detail.floor * (this.aerial ? 1.5 : 1);
    const drop = (q: Prop, s: number) => {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      const D = /fern|flower|dandel|celand|periw/.test(q.kind) ? SMALL : BIG;
      if (d > D || this.clear.some(([x, z, r]) => Math.abs(q.x - x) < r && Math.hypot(q.x - x, q.z - z) < r)) return;
      const k = s * Math.min(1, (D - d) / 5);
      if (k > 0.03) this.put(q, k);
    };
    for (const { t, d } of all.map((t) => ({ t, d: Math.hypot(t.x - p.x, t.z - p.z) }))) if (d < BIG && (t.id > 0 || (t.id % 2 && Math.hypot(t.x, t.z) > 84))) this.undergrowth(t, drop);
    for (const q of this.props) drop(q, q.s);
    for (const ps of this.kinds.values()) for (const set of ps) for (const im of set) {
      im.visible = im.count > 0;
      im.instanceMatrix.needsUpdate = true;
    }
  }

  private order: [TreeSave, Species, number][] = [];
  /** Move planted trees to their present height without rebuilding anything (used by the growth film). */
  resize() {
    for (const [t, sp, i] of this.order) {
      const h = treeHeight(t), y = this.base(t) - 0.025 * h;
      sp.posH.setXYZW(i, t.x, y, t.z, h);
      sp.posH.needsUpdate = true;
      const st = this.solid.get(t);
      if (!st || !sp.near || st.slot < 0) continue;
      sp.near.posH.setXYZW(st.slot, t.x, y, t.z, h);
      sp.near.posH.needsUpdate = true;
      if (st.wood) {
        this.q.setFromEuler(this.e.set(0, t.rot, 0));
        this.m4.compose(this.v.set(t.x, y, t.z), this.q, this.s.set(h, h, h));
        for (const w of sp.near.wood) if (st.slot < w.instanceMatrix.count) {
          w.setMatrixAt(st.slot, this.m4);
          w.instanceMatrix.needsUpdate = true;
        }
      }
    }
  }

  /** Solid things the walker and the animals go round: [x, z, radius]. */
  obstacles(trees: TreeSave[], p?: THREE.Vector3): [number, number, number][] {
    const by = (x: number, z: number) => x * x + z * z < 1e4 || (p !== undefined && Math.hypot(x - p.x, z - p.z) < 70);
    const o: [number, number, number][] = [];
    for (const t of [...trees, ...this.wild]) if (by(t.x, t.z)) {
      const h = treeHeight(t);
      o.push([t.x, t.z, Math.min(0.18, h * 0.09) + h * 0.032]);
    }
    for (const q of this.props) if (by(q.x, q.z) && /rock_07|stump/.test(q.kind) && !this.clear.some(([x, z, r]) => Math.hypot(q.x - x, q.z - z) < r)) o.push([q.x, q.z, q.s * 0.55]);
    return o;
  }

  /** One flower on its own, to hold in a hand. */
  sample(kind: string): THREE.Object3D {
    const g = new THREE.Group(), set = this.kinds.get(kind)?.[0] ?? [];
    for (const im of set) {
      const one = new THREE.InstancedMesh(im.geometry, im.material, 1);
      one.setMatrixAt(0, new THREE.Matrix4());
      one.frustumCulled = false;
      g.add(one);
    }
    return g;
  }
  /** The nearest flower growing within reach. */
  flowerNear(trees: TreeSave[], x: number, z: number, max: number): { x: number; z: number; kind: string } | null {
    let best: { x: number; z: number; kind: string } | null = null;
    const look = (q: Prop) => {
      const d = Math.hypot(q.x - x, q.z - z);
      if (d < max && /flower|dandel|celand|periw/.test(q.kind) && !this.clear.some(([a, b, r]) => Math.hypot(q.x - a, q.z - b) < r)) {
        max = d;
        best = { x: q.x, z: q.z, kind: q.kind };
      }
    };
    for (const q of this.props) look(q);
    for (const t of trees) if (Math.hypot(t.x - x, t.z - z) < 8) this.undergrowth(t, (q, s) => s > 0.4 && look(q));
    return best;
  }

  /** A scanned stone, for building cairns. */
  stone(): { geometry: THREE.BufferGeometry; material: THREE.Material } {
    const im = this.kinds.get('rock_07')![0][0];
    return { geometry: im.geometry, material: im.material as THREE.Material };
  }

  /** Flower heads for butterflies and bees to visit. */
  flowerSpots(trees: TreeSave[], out: THREE.Vector3[]) {
    out.length = 0;
    for (const t of trees) {
      if (t.growth < 0.45) continue;
      this.undergrowth(t, (q, s) => {
        if (/flower|dandel|celand/.test(q.kind) && s > 0.4 && out.length < 90) out.push(new THREE.Vector3(q.x, heightAt(q.x, q.z) + 0.24 * s, q.z));
      });
    }
  }
}
