// The grove itself: renderer, ground, walking, growing, the memory walk and
// the frame loop that ties sky, forest, water and wildlife together.

import * as THREE from 'three';
import type { Animal } from './animals';
import type { AudioEngine } from './audio';
import { BUILDS, BUILD_BY_KIND, Builds, isHut } from './builds';
import { Environment, U, natural, qs } from './env';
import { Forest, treeHeight, type Detail } from './forest';
import { Boat, JETTY } from './boat';
import { asSave, type Friend, type Grove } from './friends';
import { Wildlife } from './life';
import { MOOD_BY_ID, type MoodId } from './moods';
import { Pond } from './pond';
import { buzz } from './native';
import { Post } from './post';
import { GLADES, GLADE_GLSL, Realm, TREES_TO_CLAIM, gladeAt, gladeUniform, survey, type GladeState } from './realm';
import type { Deed } from './wishes';
import { Wonders, type WonderId } from './wonders';
import { GARDEN_RADIUS, GROW_SECONDS, maxTrees, sameDay, writeSave, type BuildKind, type Save, type TreeSave } from './state';
import { HILL, POND, WORLD, dry, heightAt, heightTexture, shore, terrainGeometry } from './terrain';
import { Air } from './weather';

const ASSETS = `${import.meta.env.BASE_URL}assets/`;

type Tier = 'low' | 'medium' | 'high';
interface TierSpec extends Detail { shadow: number; extent: number; samples: number; glow: boolean; mirror: number; dpr: number; air: number }
const TIERS: Record<Tier, TierSpec> = {
  low: { near: 14, maxNear: 5, canopy: 46, floor: 17, grass: 1700, tile: 25, tex: 1024, shadow: 1024, extent: 24, samples: 0, glow: false, mirror: 256, dpr: 1.25, air: 0.5 },
  medium: { near: 20, maxNear: 9, canopy: 110, floor: 25, grass: 4600, tile: 34, tex: 1536, shadow: 2048, extent: 30, samples: 2, glow: true, mirror: 512, dpr: 1.75, air: 1 },
  high: { near: 28, maxNear: 15, canopy: 220, floor: 36, grass: 9000, tile: 44, tex: 2048, shadow: 2048, extent: 34, samples: 4, glow: true, mirror: 1024, dpr: 2, air: 1.4 },
};
function autoTier(): Tier {
  const nav = navigator as Navigator & { deviceMemory?: number };
  if ((nav.deviceMemory ?? 8) <= 3 || (nav.hardwareConcurrency ?? 8) <= 4) return 'low';
  return window.matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
}

export interface WorldEvents {
  toast: (text: string) => void;
  change: () => void;
  caption: (tree: TreeSave | null) => void;
  met: (creature: string) => void;
  tour: (step: { i: number; n: number; tree: TreeSave } | null) => void;
  actions: (a: Action[]) => void;
  view: (v: View) => void;
  labels: (l: Label[]) => void;
  placing: (p: { kind: BuildKind; ok: boolean; why: string } | null) => void;
  deed: (d: Deed) => void;
  /** Something the interface runs: the breathing guide, or naming a friend among the animals. */
  ask: (what: 'breathe' | 'name', who?: Animal) => void;
  film: (s: { p: number; when: number } | null) => void;
  wonder: (id: WonderId) => void;
  /** The phone took the graphics away; the page has to start again. */
  lost: () => void;
}
export type View = 'eyes' | 'follow' | 'side' | 'sky' | 'top';
export type ActionId = 'claim' | 'sit' | 'stand' | 'night' | 'morning' | 'rest' | 'breathe' | 'apple' | 'name' | 'follow' | 'part' | 'board' | 'ashore' | 'wish';
export interface Action { id: ActionId; label: string }
export interface Label { id: string; x: number; y: number; text: string; sub: string; kind: 'held' | 'free' | 'ready' | 'friend' | 'kin'; alpha: number }
const WEAR = 256;
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,.9)');
  r.addColorStop(0.25, 'rgba(255,255,255,.3)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class World {
  readonly life = new Wildlife();
  env!: Environment;
  forest!: Forest;
  tier: Tier;
  /** False while the title card is up: the camera drifts and nothing grows. */
  active = false;
  persist = true;
  photo = false;
  zoom = 1;
  /** Slowly circle whatever the camera is looking at. */
  drift = false;
  readonly builds = new Builds();
  readonly realm = new Realm();
  glades: GladeState[] = [];
  /** The grove being visited, or null at home. */
  visiting: { grove: Grove; peer: string } | null = null;
  friends: Friend[] = [];
  readonly wonders = new Wonders();
  readonly boat = new Boat();
  pos = new THREE.Vector3();
  yaw = 0;
  pitch = 0.02;
  private renderer: THREE.WebGLRenderer;
  private post!: Post;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, 1, 0.08, 420);
  private canvas: HTMLCanvasElement;
  /** The forest on screen: your own, or the one you are visiting. */
  save: Save;
  readonly home: Save;
  private audio: AudioEngine;
  private ev: WorldEvents;
  private pond!: Pond;
  private air!: Air;
  private mask!: THREE.CanvasTexture;
  private maskCtx!: CanvasRenderingContext2D;
  private wear = new Uint8Array(WEAR * WEAR);
  private wearCv = document.createElement('canvas');
  private wearDirty = false;
  /** Trees and stones; `solid` adds the walls of huts, `roomy` their rough outline. */
  private trunks: [number, number, number][] = [];
  private solid: [number, number, number][] = [];
  private roomy: [number, number, number][] = [];
  // Camera: everything eases toward its target.
  private yawT = 0;
  private pitchT = 0.02;
  private dist = 0;
  private distT = 0;
  private whole = 0;
  private wholeT = 0;
  private spin = 0;
  private aerial = 0;
  private centre = new THREE.Vector3();
  private reach = 30;
  private look = new THREE.Vector3();
  private view: View = 'eyes';
  private seat: { fire: THREE.Vector3; x: number; z: number } | null = null;
  private placing: { kind: BuildKind; turn: number; x: number; z: number; ok: boolean } | null = null;
  private lastAction = '';
  private actionIn = 0;
  private labelled = false;
  private me!: THREE.Object3D;
  private lanterns = new Map<string, { root: THREE.Group; x: number; z: number; glow: number }>();
  private extent = 0;
  private apple: { mesh: THREE.Object3D; who: Animal } | null = null;
  private film: { list: TreeSave[]; full: number[]; t: number; dur: number; sync: number; hour: number } | null = null;
  private paces = 0;
  private moveX = 0;
  private moveY = 0;
  private keys = new Set<string>();
  private vel = new THREE.Vector2();
  private bob = 0;
  private stepPhase = 0;
  private time = 0;
  private last = 0;
  private syncIn = 0;
  private saveIn = 6;
  private captionIn = 0;
  private lastCaption: TreeSave | null = null;
  private lastStage = 0;
  private resScale = 1;
  private slow = 0;
  private frameAcc = 0;
  private frames = 0;
  private fade = 1;
  private v = new THREE.Vector3();
  private fwd = new THREE.Vector3();
  private pulse: THREE.Mesh;
  private pulseT = 9;
  private tour: { list: TreeSave[]; i: number; wait: number } | null = null;
  private fixedRes = qs.has('fixedres');
  private yawV = 0;
  private tick = false;

  constructor(canvas: HTMLCanvasElement, save: Save, audio: AudioEngine, ev: WorldEvents) {
    this.canvas = canvas;
    this.save = this.home = save;
    this.audio = audio;
    this.ev = ev;
    const q = qs.get('quality') as Tier | null;
    this.tier = q && TIERS[q] ? q : save.settings.quality === 'auto' ? autoTier() : save.settings.quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    // The scene is drawn into a linear HDR buffer; tone mapping and sRGB happen in post.ts.
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.pos.set(save.px, 0, save.pz);
    this.yaw = this.yawT = save.yaw;
    this.camera.layers.enable(1);
    this.pulse = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.62, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfff1c9, transparent: true, opacity: 0, depthWrite: false, fog: false }),
    );
    this.pulse.visible = false;
    this.scene.add(this.pulse);
  }
  private get spec() {
    return TIERS[this.tier];
  }

  // ----------------------------------------------------------------- load
  async load(progress: (p: number, label: string) => void) {
    const tl = new THREE.TextureLoader();
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    const S = this.spec;
    this.post = new Post(this.renderer, S.samples);
    this.post.glow = S.glow;
    this.env = new Environment(this.save.settings, this.tier === 'low');
    this.forest = new Forest(S);

    progress(0.04, 'Opening the sky');
    await this.env.load();
    this.scene.add(this.env.dome, this.env.sun, this.env.sun.target, this.env.hemi);
    this.env.sun.shadow.mapSize.set(S.shadow, S.shadow);
    this.env.sun.shadow.bias = -0.0005;
    this.env.sun.shadow.normalBias = 0.05;
    this.setShadowExtent();

    progress(0.14, 'Laying the ground');
    const tex = async (name: string, srgb: boolean) => {
      const t = await tl.loadAsync(`${ASSETS}ground/${name}.webp`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = Math.min(this.tier === 'high' ? 8 : 4, aniso);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const height = heightTexture();
    const [gd, gn, lit, litA, path] = await Promise.all([tex('meadow', true), tex('meadow_n', false), tex('litter', true), tex('litter_autumn', true), tex('path', true)]);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    this.maskCtx = cv.getContext('2d')!;
    this.wearCv.width = this.wearCv.height = WEAR;
    this.unpackWear();
    this.mask = new THREE.CanvasTexture(cv);
    this.mask.flipY = false;
    this.mask.generateMipmaps = false;
    this.mask.minFilter = THREE.LinearFilter;
    for (const t of [gd, gn]) t.repeat.set(WORLD / 3.4, WORLD / 3.4);
    const ground = natural(new THREE.MeshLambertMaterial({ map: gd, normalMap: gn, normalScale: new THREE.Vector2(1.2, 1.2) }), {
      key: 'ground', uniforms: { uLitter: { value: lit }, uLitterA: { value: litA }, uPathT: { value: path }, uMask: { value: this.mask }, uHeight: { value: height }, uGlades: gladeUniform },
      fragmentHead: `uniform sampler2D uLitter, uLitterA, uPathT, uMask, uHeight; float gGloss; ${GLADE_GLSL}`,
      color: `
        vec2 w = vWP.xz;
        vec4 mk = texture2D(uMask, w / ${WORLD.toFixed(1)} + .5);
        float sd = texture2D(uHeight, w / ${WORLD.toFixed(1)} + .5).g;
        // Two scales of each photograph hide the repeat.
        vec3 g2 = texture2D(map, vMapUv * .173 + .37).rgb;
        float macro = nNoise(w * .06) * .6 + nNoise(w * .21 + 9.) * .4;
        vec3 grassC = diffuseColor.rgb * (.42 + dot(g2, vec3(.75))) * mix(vec3(.3, .47, .2), vec3(.46, .56, .27), macro);
        grassC = mix(grassC, grassC * vec3(1.25, .95, .7), uAutumn * .6);
        vec3 l1 = texture2D(uLitter, w * .42).rgb * (.7 + 1.1 * texture2D(uLitter, w * .071).g * 4.);
        vec3 l2 = texture2D(uLitterA, w * .36).rgb * .8;
        vec3 litterC = mix(l1, l2, clamp(uAutumn * 1.1, 0., 1.));
        vec3 pathC = mix(texture2D(uPathT, w * .33).rgb, texture2D(uPathT, w * .09).rgb, .35) * vec3(1.05, .95, .82);
        float fine = dot(diffuseColor.rgb, vec3(1.2));
        float m = smoothstep(.22, .72, mk.r + (fine - .28) * .7 + (nNoise(w * 1.7) - .5) * .35);
        float p = smoothstep(.25, .75, mk.g + (nNoise(w * 2.3) - .5) * .5 * step(.02, mk.g));
        p = max(p, smoothstep(1.7, .25, sd + (nNoise(w * 1.1) - .5) * 1.4));
        diffuseColor.rgb = mix(mix(grassC, litterC, m), pathC, p);
        // Mud at the waterline, dark bed below it.
        diffuseColor.rgb *= mix(1., .45, smoothstep(.55, -.1, sd)) * mix(1., .4, smoothstep(0., -5., sd));
        gGloss = uWet * (.35 + .65 * p) + smoothstep(.5, 0., sd) * .4;`,
      light: `{ vec3 V = normalize(cameraPosition - vWP); vec3 N = normalize(vWN); float fr = pow(1. - max(dot(N, V), 0.), 4.);
        float pud = smoothstep(.52, .7, nNoise(vWP.xz * .55)) * gGloss;
        outgoingLight += (uFogColor * fr * .55 + uSunColor * pow(max(dot(reflect(-V, N), uSunDir), 0.), 60.) * .5) * (gGloss * .4 + pud);
        // From above, land you do not hold yet lies under a thin veil, with a line of light where yours ends.
        if (uAerial > .01) { vec2 e = gladeEdge(vWP.xz + (nNoise(vWP.xz * .25) - .5) * 1.6); float in_ = step(length(vWP.xz), 76.);
          outgoingLight = mix(outgoingLight, outgoingLight * vec3(.62, .68, .7) + uFogColor * .09, uAerial * in_ * (1. - e.x) * .8);
          outgoingLight += vec3(1., .74, .36) * uAerial * e.x * (smoothstep(.5, .1, abs(e.y - .6)) * .3 + exp(-e.y * .5) * .1) * (.5 + .5 * (1. - uNight)); } }`,
    });
    const terrain = new THREE.Mesh(terrainGeometry(), ground);
    terrain.receiveShadow = true;
    this.scene.add(terrain);
    this.pond = new Pond(S.mirror, height, this.boat.wake);
    this.air = new Air(S.air);
    this.scene.add(this.pond.mesh, this.air.group);

    await this.forest.load(height, this.mask, aniso, (p) => progress(0.2 + p * 0.6, 'Growing the forest'));
    this.forest.setSeason(this.env.weights());
    await this.builds.load(aniso);
    this.builds.onKnock = () => this.audio.knock();
    const stone = this.forest.stone();
    this.realm.build(stone.geometry, stone.material);
    this.me = this.lantern();
    this.boat.build(this.builds.wood('plank'), this.builds.wood('bark'), this.builds.prop('lantern'));
    this.boat.onStroke = () => this.audio.footstep('water', false);
    this.wonders.seen = (id) => this.home.sky.includes(id);
    this.wonders.onSeen = (id) => this.active && this.ev.wonder(id);
    this.life.animals.kin = this.save.kin;
    this.scene.add(this.boat.root, this.boat.jetty, this.wonders.group);
    this.scene.add(this.forest.group, this.life.group, this.builds.group, this.realm.group, this.me);
    this.freeStart();
    progress(0.84, 'Bringing the trees close');
    await this.forest.preload(this.save.trees, this.pos);
    this.life.animals.onFlutter = () => this.audio.flutter();
    this.refresh();

    this.bindInput();
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', () => {
      this.audio.suspend(document.hidden);
      if (document.hidden && this.persist) this.store();
    });
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (this.persist) this.store();
      this.ev.lost();
    });
    window.addEventListener('pagehide', () => this.persist && this.store());
    this.resize();
    progress(0.94, 'Almost there');
    this.env.update(0.001);
    this.place(0);
    try {
      await this.renderer.compileAsync(this.scene, this.camera);
    } catch {
      /* compile lazily */
    }
    this.forest.instant = false;
    progress(1, 'Ready');
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  private setShadowExtent(e = this.spec.extent) {
    if (e === this.extent) return;
    this.extent = e;
    const c = this.env.sun.shadow.camera;
    Object.assign(c, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 190 + e });
    this.env.sun.shadow.normalBias = 0.05 * Math.max(1, e / 40);
    c.updateProjectionMatrix();
  }
  /** Never start inside a trunk or a rock. */
  private freeStart() {
    this.builds.sync(this.save.builds);
    this.trunks = this.forest.obstacles(this.save.trees);
    for (const [x, z, r] of this.trunks) {
      const dx = this.pos.x - x, dz = this.pos.z - z, d = Math.hypot(dx, dz);
      if (d < r + 0.8) {
        this.pos.x = x + (dx / (d || 1)) * (r + 1.2);
        this.pos.z = z + (dz / (d || 1)) * (r + 1.2);
      }
    }
  }

  applySettings() {
    const s = this.save.settings;
    this.env.setSettings(s);
    this.forest.setSeason(this.env.weights());
    const t = s.quality === 'auto' ? autoTier() : s.quality;
    if (t !== this.tier) this.setTier(t);
    this.audio.setVolumes(this.save.sound ? 0.85 : 0, s.music ? 0.6 : 0);
    this.refresh();
    this.store();
  }
  private setTier(t: Tier) {
    this.tier = t;
    this.post.glow = this.spec.glow;
    this.forest.setDetail(this.spec);
    this.setShadowExtent();
    this.resScale = 1;
    this.resize();
  }

  // ------------------------------------------------------------ trodden paths
  private unpackWear() {
    this.wear.fill(0);
    try {
      const b = atob(this.save.paths);
      if (b.length === (WEAR * WEAR) / 2) for (let i = 0; i < b.length; i++) {
        const v = b.charCodeAt(i);
        this.wear[i * 2] = (v >> 4) * 17;
        this.wear[i * 2 + 1] = (v & 15) * 17;
      }
    } catch {
      /* no paths yet */
    }
  }
  private packWear(): string {
    const parts: string[] = [];
    let s = '';
    for (let i = 0; i < this.wear.length; i += 2) {
      s += String.fromCharCode((Math.round(this.wear[i] / 17) << 4) | Math.round(this.wear[i + 1] / 17));
      if (s.length > 4000) {
        parts.push(s);
        s = '';
      }
    }
    return btoa(parts.join('') + s);
  }
  private tread() {
    const cx = (this.pos.x / WORLD + 0.5) * WEAR, cz = (this.pos.z / WORLD + 0.5) * WEAR;
    for (let j = Math.floor(cz) - 1; j <= cz + 1; j++) for (let i = Math.floor(cx) - 1; i <= cx + 1; i++) {
      const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz);
      if (d < 1.1 && i >= 0 && j >= 0 && i < WEAR && j < WEAR) this.wear[j * WEAR + i] = Math.min(255, this.wear[j * WEAR + i] + Math.round((1.1 - d) * 22));
    }
    this.wearDirty = true;
  }

  // ------------------------------------------------------------- gardening
  get grown() {
    return this.save.trees.filter((t) => t.growth >= 0.6).length;
  }

  /** Paint the ground mask (red = leaf litter, green = bare earth) and refresh forest and wildlife. */
  refresh() {
    const g = this.maskCtx, M = 512 / WORLD;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, 512, 512);
    g.globalCompositeOperation = 'lighter';
    this.forest.clear = [...this.builds.footprints(), [JETTY.x, JETTY.z, 1.1], [this.boat.jetty.position.x, this.boat.jetty.position.z, 2.6]];
    for (const t of [...this.save.trees, ...this.forest.wild]) {
      const r = (1 + treeHeight(t) * 0.36) * M;
      const x = (t.x + WORLD / 2) * M, y = (t.z + WORLD / 2) * M;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,0,0,0.85)');
      grd.addColorStop(0.5, 'rgba(255,0,0,0.5)');
      grd.addColorStop(1, 'rgba(255,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Two old trails lead from the clearing to the water and up to the lookout.
    g.lineCap = 'round';
    const trail = (pts: [number, number][]) => {
      for (const [w, a] of [[1.7, 0.35], [0.9, 0.55]]) {
        g.strokeStyle = `rgba(0,255,0,${a})`;
        g.lineWidth = w * M;
        g.beginPath();
        pts.forEach(([x, z], i) => (i ? g.quadraticCurveTo((pts[i - 1][0] + WORLD / 2) * M, (pts[i - 1][1] + WORLD / 2) * M, ((x + pts[i - 1][0]) / 2 + WORLD / 2) * M, ((z + pts[i - 1][1]) / 2 + WORLD / 2) * M) : g.moveTo((x + WORLD / 2) * M, (z + WORLD / 2) * M)));
        g.stroke();
      }
    };
    trail([[3, 12], [1, 4], [-3, -5], [-8, -11], [-10, -19], [-15, -22], [POND.x + 12, POND.z + 9], [POND.x + 10, POND.z + 7]]);
    trail([[-1, 0], [7, -4], [15, -9], [21, -18], [27, -22], [33, -31], [HILL.x, HILL.z], [HILL.x + 1, HILL.z - 1]]);
    // Swept earth round huts and fires; nothing grows up through a floor.
    for (const [x, z, r] of this.forest.clear) {
      const X = (x + WORLD / 2) * M, Y = (z + WORLD / 2) * M, R = (r + 0.9) * M;
      const grd = g.createRadialGradient(X, Y, 0, X, Y, R);
      grd.addColorStop(0, 'rgba(0,255,0,1)');
      grd.addColorStop(r > 1 ? 0.72 : 0.2, r > 1 ? 'rgba(0,255,0,0.9)' : 'rgba(0,255,0,0.3)');
      grd.addColorStop(1, 'rgba(0,255,0,0)');
      g.fillStyle = grd;
      g.fillRect(X - R, Y - R, R * 2, R * 2);
    }
    const c = this.wearCv.getContext('2d')!, im = c.createImageData(WEAR, WEAR);
    for (let i = 0; i < this.wear.length; i++) {
      im.data[i * 4 + 1] = 255;
      im.data[i * 4 + 3] = this.wear[i];
    }
    c.putImageData(im, 0, 0);
    g.drawImage(this.wearCv, 0, 0, 512, 512);
    this.mask.needsUpdate = true;

    this.builds.sync(this.save.builds);
    this.trunks = this.forest.obstacles(this.save.trees);
    this.solid = [...this.trunks, ...this.builds.walls(), ...GLADES.map((q): [number, number, number] => [q.cx, q.cz, 0.5])];
    this.roomy = [...this.trunks, ...this.builds.footprints()];
    this.glades = survey(this.save.trees, this.save.glades);
    this.realm.sync(this.glades, this.save.trees);
    this.frameForest();
    this.forest.sync(this.save.trees, this.look);
    const n = this.save.trees.length || 1;
    this.env.sorrow = this.save.trees.filter((t) => t.mood === 'sorrow').length / Math.max(6, n);
    this.life.dusk = this.env.hour > 16.5 || this.env.hour < 8.5;
    this.life.setForest(this.save.trees, this.forest, this.env.day < 0.5);
    this.audio.setAwakened([...new Set(this.save.trees.filter((t) => t.growth >= 0.6).map((t) => t.mood))]);
  }

  /** True until the first tree of the day is planted. */
  get freshDay() {
    return !this.save.log.some(([t]) => sameDay(t, Date.now()));
  }

  /** Plant a tree a few paces ahead of where the walker is looking. */
  plant(mood: MoodId, note: string): boolean {
    if (this.visiting) return false;
    if (this.save.trees.length >= maxTrees(this.save)) {
      this.ev.toast('Your grove is full. Claim another glade, or let a tree go.');
      return false;
    }
    const wide = MOOD_BY_ID[mood].conifer ? 2.8 : 3.6;
    // Try straight ahead first, then fan out for a free spot.
    for (const [da, dist] of [[0, 5], [0.45, 5.5], [-0.45, 5.5], [0, 8], [0.9, 6], [-0.9, 6], [0.5, 9], [-0.5, 9], [1.6, 6], [-1.6, 6]]) {
      const a = this.yaw + da;
      const x = this.pos.x - Math.sin(a) * dist;
      const z = this.pos.z - Math.cos(a) * dist;
      if (Math.hypot(x, z) > GARDEN_RADIUS || shore(x, z) < 1.6) continue;
      if ([...this.save.trees, ...this.forest.wild].some((t) => Math.hypot(t.x - x, t.z - z) < wide)) continue;
      if (this.forest.clear.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + 1.6) || GLADES.some((q) => Math.hypot(q.cx - x, q.cz - z) < 2)) continue;
      const first = this.freshDay;
      const tree: TreeSave = { id: this.save.nextId++, mood, note: note.trim().slice(0, 120), planted: Date.now(), x, z, rot: Math.random() * 6.28, growth: first ? 0.12 : 0 };
      this.save.trees.push(tree);
      this.save.log.push([tree.planted, mood]);
      if (this.save.log.length > 4000) this.save.log.shift();
      this.refresh();
      this.pulse.position.set(x, heightAt(x, z) + 0.06, z);
      this.pulseT = 0;
      this.audio.plantFeeling();
      buzz('soft');
      this.save.tutorial = Math.max(this.save.tutorial, 2);
      this.ev.change();
      this.store();
      return true;
    }
    this.ev.toast('No room right here. Walk to a clearer spot and try again.');
    return false;
  }

  remove(id: number) {
    this.save.trees = this.save.trees.filter((t) => t.id !== id);
    this.refresh();
    this.ev.change();
    this.store();
  }

  store() {
    if (this.visiting) return;
    this.save.px = this.pos.x;
    this.save.pz = this.pos.z;
    this.save.yaw = this.yaw;
    if (this.wearDirty) {
      this.save.paths = this.packWear();
      this.wearDirty = false;
    }
    writeSave(this.save);
  }

  // ------------------------------------------------------------ memory walk
  startTour() {
    const list = [...this.save.trees].sort((a, b) => a.planted - b.planted);
    if (!list.length) return;
    this.leaveBoat();
    this.setView('eyes');
    this.stand();
    // A long history is sampled evenly, always ending with the newest tree.
    const n = Math.min(12, list.length);
    this.tour = { list: Array.from({ length: n }, (_, i) => list[n === 1 ? 0 : Math.round((i * (list.length - 1)) / (n - 1))]), i: 0, wait: 0 };
    this.ev.tour({ i: 0, n, tree: this.tour.list[0] });
  }
  stopTour() {
    if (!this.tour) return;
    this.tour = null;
    this.ev.tour(null);
  }
  private guide(dt: number): { x: number; z: number } | null {
    const T = this.tour;
    if (!T) return null;
    const t = T.list[T.i];
    const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
    const h = treeHeight(t);
    const stop = 3 + h * 0.5;
    const turn = (yaw: number, pitch: number, rate: number) => {
      const a = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
      this.yawV += (Math.max(-0.7, Math.min(0.7, a * 1.1)) - this.yawV) * Math.min(1, dt * 2.5);
      this.yaw = this.yawT += this.yawV * dt * rate;
      this.pitch = this.pitchT += (pitch - this.pitch) * Math.min(1, dt * 0.9);
    };
    if (d > stop + 0.3 && T.wait === 0) {
      let vx = dx / d, vz = dz / d;
      for (const [x, z, r] of this.roomy) {
        const ex = this.pos.x - x, ez = this.pos.z - z, q = Math.hypot(ex, ez), m = r + 1.6;
        if (q < m && q > 0.01 && Math.hypot(x - t.x, z - t.z) > 0.1) {
          vx += (ex / q) * (1 - q / m) * 2.2 + (ez / q) * (1 - q / m) * 0.8;
          vz += (ez / q) * (1 - q / m) * 2.2 - (ex / q) * (1 - q / m) * 0.8;
        }
      }
      const s = shore(this.pos.x, this.pos.z);
      if (s < 2.5) {
        // Follow the bank round instead of walking into the water.
        const rx = this.pos.x - POND.x, rz = this.pos.z - POND.z, l = Math.hypot(rx, rz) || 1;
        const side = Math.sign((rx * dz - rz * dx) || 1);
        vx += ((rx / l) * 1.4 - (rz / l) * side) * (2.5 - s);
        vz += ((rz / l) * 1.4 + (rx / l) * side) * (2.5 - s);
      }
      const l = Math.hypot(vx, vz) || 1;
      turn(Math.atan2(-vx, -vz), 0.02, 1);
      const sp = Math.min(2.1, 0.6 + (d - stop) * 0.6);
      return { x: (vx / l) * sp, z: (vz / l) * sp };
    }
    T.wait += dt;
    turn(Math.atan2(-dx, -dz), Math.min(0.45, Math.atan2(h * 0.55 - 1.6, d)), 1);
    if (T.wait > 6.5) {
      T.i++;
      T.wait = 0;
      if (T.i >= T.list.length) this.stopTour();
      else this.ev.tour({ i: T.i, n: T.list.length, tree: T.list[T.i] });
    }
    return { x: 0, z: 0 };
  }

  // ---------------------------------------------------------------- input
  setMove(x: number, y: number) {
    if (this.tour && Math.hypot(x, y) > 0.2) this.stopTour();
    if (Math.hypot(x, y) > 0.2) {
      if (this.seat) this.stand();
      // Walking brings a wide view back to where you stand.
      if (this.wholeT) {
        this.wholeT = 0;
        this.drift = false;
      }
    }
    this.moveX = x;
    this.moveY = y;
  }

  // --------------------------------------------------------------- camera
  /** The middle of your forest and how far it spreads, for the wide views. */
  private frameForest() {
    const T = this.save.trees;
    const c = new THREE.Vector3();
    if (T.length < 3) c.set(this.pos.x, 0, this.pos.z);
    else {
      for (const t of T) c.add(this.v.set(t.x, 0, t.z));
      c.divideScalar(T.length);
    }
    const d = T.map((t) => Math.hypot(t.x - c.x, t.z - c.z)).sort((a, b) => a - b);
    this.reach = Math.min(62, Math.max(20, (d[Math.floor(d.length * 0.9)] ?? 0) + 7));
    c.y = heightAt(c.x, c.z) + 3;
    this.centre.copy(c);
  }
  setView(v: View) {
    // Distance at which the whole forest fits the narrower side of the screen.
    const half = Math.atan(Math.tan((this.camera.fov * Math.PI) / 360) * Math.min(1, this.camera.aspect));
    const fit = Math.min(118, this.reach / Math.tan(half));
    const [d, p, w] = { eyes: [0, 0.02, 0], follow: [6.5, -0.24, 0], side: [Math.min(74, fit * 0.85), -0.3, 1], sky: [Math.min(96, fit), -0.68, 1], top: [fit, -1.5, 1] }[v];
    this.distT = d;
    this.pitchT = p;
    this.wholeT = w;
    this.drift = false;
    if (v !== 'eyes') this.stopTour();
    this.setZoom(1);
    this.name(v);
  }
  private name(v: View) {
    if (v === this.view) return;
    this.view = v;
    this.ev.view(v);
  }
  /** Pinch or wheel: one unbroken move from your own eyes up to the sky. */
  private pull(ratio: number) {
    if (this.photo && this.distT === 0) return this.setZoom(this.zoom / ratio);
    const was = this.distT;
    ratio **= 1.25;
    let d = (was + 1.6) * ratio - 1.6;
    if (was === 0 && ratio > 1) {
      this.pullOut *= ratio;
      if (this.pullOut < 1.12) return;
      d = 3.8;
      this.pitchT = Math.min(this.pitchT, -0.16);
    }
    this.pullOut = 1;
    if (d < (d < was ? 3.4 : 2.2)) d = 0;
    this.distT = Math.min(125, d);
    // Rising also tips the view down, so you never end up staring at a hillside.
    if (d > was && d > 14) this.pitchT = Math.min(this.pitchT, -0.2 - Math.min(0.35, d / 200));
    if (d === 0) this.wholeT = 0;
    this.name(d === 0 ? 'eyes' : d < 14 ? 'follow' : this.pitchT < -1.2 ? 'top' : this.pitchT > -0.42 ? 'side' : 'sky');
  }
  private pullOut = 1;
  private turnBy(dYaw: number, dPitch: number) {
    this.yawT += dYaw;
    this.pitchT = this.distT > 0 ? Math.min(-0.03, Math.max(-1.53, this.pitchT + dPitch)) : Math.min(1.3, Math.max(-1.3, this.pitchT + dPitch));
  }

  // -------------------------------------------------------- huts and glades
  startBuild(kind: BuildKind) {
    if (this.visiting) return;
    this.leaveBoat();
    this.stand();
    this.placing = { kind, turn: 0, x: 0, z: 0, ok: false };
    this.builds.setGhost(kind);
    const big = isHut(kind);
    this.distT = big ? 17 : kind === 'fire' ? 10 : 7;
    this.pitchT = big ? -0.66 : -0.5;
    this.wholeT = 0;
    this.drift = false;
    this.name('follow');
    this.moveGhost();
  }
  turnBuild() {
    if (this.placing) this.placing.turn += Math.PI / 4;
  }
  private moveGhost() {
    const P = this.placing;
    if (!P) return;
    const r = BUILD_BY_KIND[P.kind].r, a = this.yaw;
    P.x = this.pos.x - Math.sin(a) * (r + 1.4);
    P.z = this.pos.z - Math.cos(a) * (r + 1.4);
    const why = this.blocked(P.kind, P.x, P.z);
    this.builds.moveGhost(P.x, P.z, a + P.turn, !why);
    P.ok = !why;
    this.ev.placing({ kind: P.kind, ok: P.ok, why });
  }
  private blocked(kind: BuildKind, x: number, z: number): string {
    const r = BUILD_BY_KIND[kind].r, big = isHut(kind);
    if (Math.hypot(x, z) + r > GARDEN_RADIUS) return 'Too close to the edge of the land';
    if (shore(x, z) < r + 0.4) return 'Too close to the water';
    if (!this.save.glades.includes(gladeAt(x, z).id)) return `Claim ${gladeAt(x, z).name} first`;
    if (this.trunks.some(([a, b, q]) => q < 0.9 && Math.hypot(a - x, b - z) < r * 0.86 + q) && [...this.save.trees, ...this.forest.wild].some((t) => Math.hypot(t.x - x, t.z - z) < r * 0.86 + 0.4)) return 'A tree is in the way';
    if (GLADES.some((g) => Math.hypot(g.cx - x, g.cz - z) < r + 0.8)) return 'Leave room for the cairn';
    if (this.save.builds.some((b) => Math.hypot(b.x - x, b.z - z) < (r + BUILD_BY_KIND[b.kind].r) * 0.88)) return 'Something is already here';
    if (big) {
      let lo = 1e9, hi = -1e9;
      for (let i = 0; i < 8; i++) {
        const h = heightAt(x + Math.cos(i * 0.785) * 2.8, z + Math.sin(i * 0.785) * 2.8);
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
      }
      if (hi - lo > 1.25) return 'The ground is too steep';
    }
    return '';
  }
  finishBuild(keep: boolean) {
    const P = this.placing;
    if (!P || (keep && !P.ok)) return;
    this.placing = null;
    this.builds.setGhost(null);
    this.ev.placing(null);
    if (!keep) return this.setView('eyes');
    this.save.builds.push({ id: this.save.nextId++, kind: P.kind, x: P.x, z: P.z, rot: this.yaw + P.turn, made: Date.now() });
    buzz('soft');
    this.refresh();
    this.ev.change();
    this.store();
    if (isHut(P.kind)) this.drift = true;
  }
  takeDown(id: number) {
    this.save.builds = this.save.builds.filter((b) => b.id !== id);
    this.refresh();
    this.ev.change();
    this.store();
  }
  /** What the player may build now, and why not. */
  shop() {
    const n = this.save.glades.length;
    return BUILDS.map((b) => {
      const have = this.save.builds.filter((q) => q.kind === b.kind).length;
      return { ...b, have, locked: n < b.glades, full: have >= b.max };
    });
  }

  stand() {
    this.builds.breath = 1;
    if (!this.seat) return;
    this.seat = null;
    this.life.fireside = false;
    this.actionIn = 0;
  }
  act(id: ActionId) {
    if (id === 'claim') {
      const g = this.nearCairn();
      if (!g?.ready || this.visiting) return;
      this.save.glades.push(g.glade.id);
      this.audio.plantFeeling();
      buzz('good');
      this.refresh();
      this.ev.change();
      this.store();
      this.ev.toast(`${g.glade.name} is yours. Your forest has room for ten more trees.`);
      this.setView('sky');
      this.drift = true;
    } else if (id === 'sit') {
      const f = this.builds.nearest(['fire'], this.pos.x, this.pos.z, 4.5);
      if (!f) return;
      // The nearest of the three logs round the fire.
      let best = 0, bd = 1e9;
      for (const a of [0, 2.1, -2.1]) {
        const x = f.save.x + Math.sin(a + f.save.rot) * 2.15, z = f.save.z + Math.cos(a + f.save.rot) * 2.15, d = Math.hypot(x - this.pos.x, z - this.pos.z);
        if (d < bd) { bd = d; best = a + f.save.rot; }
      }
      const fire = new THREE.Vector3(f.save.x, heightAt(f.save.x, f.save.z), f.save.z);
      this.seat = { fire, x: f.save.x + Math.sin(best) * 2.2, z: f.save.z + Math.cos(best) * 2.2 };
      this.setView('eyes');
      this.yawT = this.yaw + Math.atan2(Math.sin(best - this.yaw), Math.cos(best - this.yaw));
      this.pitchT = 0;
      this.vel.set(0, 0);
      this.life.animals.calm = { at: fire, sit: true };
      this.life.fireside = true;
      this.ev.toast(this.env.day > 0.5 ? 'Stay as long as you like. The animals are used to you here.' : 'Keep still. The animals come to the light.');
      this.ev.deed('sit');
    } else if (id === 'stand') this.stand();
    else if (id === 'breathe') this.ev.ask('breathe');
    else if (id === 'wish') {
      this.wonders.wishFor = 0;
      this.audio.plantFeeling();
      buzz('soft');
      this.ev.toast('You make a wish, and keep it to yourself.');
    } else if (id === 'board') {
      this.stand();
      this.setView('eyes');
      this.boat.aboard = true;
      this.fade = 0.75;
      this.vel.set(0, 0);
      this.yaw = this.yawT = this.boat.yaw + Math.PI;
      this.pitchT = -0.04;
      this.audio.knock();
      this.ev.deed('row');
    } else if (id === 'ashore') this.leaveBoat();
    else if (id === 'apple') {
      const a = this.closest(9);
      if (a) this.offer(a);
    } else if (id === 'name') {
      const a = this.closest(7);
      if (a) this.ev.ask('name', a);
    } else if (id === 'follow') {
      const a = this.closest(7);
      for (const o of this.life.animals.herd) o.follow = o === a;
      if (a) this.ev.toast(`${a.kin?.name || 'It'} falls in beside you.`);
    } else if (id === 'part') for (const o of this.life.animals.herd) o.follow = false;
    else if (id === 'night') this.env.waitFor(21.3);
    else if (id === 'morning') this.env.waitFor(7);
    else if (id === 'rest') {
      this.fade = 1;
      this.env.waitFor(6.9, true);
      for (const t of this.save.trees) if (!this.visiting) t.growth = Math.min(1, t.growth + 0.12);
      this.refresh();
      this.ev.toast('Morning. The forest grew a little while you slept.');
      this.ev.deed('sleep');
    }
    this.actionIn = 0;
  }
  /** The nearest animal in front of you that is settled enough to notice you. */
  private closest(max: number): Animal | null {
    this.camera.getWorldDirection(this.fwd);
    let best: Animal | null = null, bd = max;
    for (const a of this.life.animals.herd) {
      const dx = a.pos.x - this.pos.x, dz = a.pos.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < bd && (dx * this.fwd.x + dz * this.fwd.z) / (d || 1) > 0.55) {
        best = a;
        bd = d;
      }
    }
    return best;
  }
  private offer(a: Animal) {
    this.dropApple();
    const d = Math.min(1.9, Math.hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z) * 0.6), k = Math.atan2(a.pos.x - this.pos.x, a.pos.z - this.pos.z);
    const x = this.pos.x + Math.sin(k) * d, z = this.pos.z + Math.cos(k) * d;
    const mesh = this.builds.prop('apple');
    mesh.scale.multiplyScalar(1.35);
    mesh.position.set(x, heightAt(x, z) + 0.01, z);
    mesh.rotation.y = Math.random() * 6;
    this.scene.add(mesh);
    this.apple = { mesh, who: a };
    a.onAte = () => {
      this.dropApple();
      const kin = a.kin;
      if (kin) {
        kin.fed = Date.now();
        kin.trust = Math.min(9, kin.trust + 1);
      }
      buzz('soft');
      this.audio.deliver(4);
      const who = kin?.name || { deer: 'The deer', stag: 'The stag', fox: 'The fox' }[a.kind];
      this.ev.toast(!kin ? `${who} enjoyed that.` : kin.trust === 2 && !kin.name ? `${who} knows you now. You could give it a name.` : kin.trust === 4 ? `${who} trusts you. You can walk together now.` : `${who} is a little less shy of you.`);
      this.ev.deed('feed');
      this.actionIn = 0;
      this.store();
    };
    a.offer(mesh.position);
    this.ev.toast('Stay still and let it come.');
  }
  private dropApple() {
    if (this.apple) this.scene.remove(this.apple.mesh);
    this.apple = null;
  }
  private leaveBoat() {
    if (!this.boat.aboard) return;
    this.boat.aboard = false;
    // Step out where you are if the bank is close, or by the jetty.
    const [x, z] = shore(this.boat.x, this.boat.z) > -3.2 ? dry(this.boat.x, this.boat.z, 0.9) : Boat.ashore();
    this.pos.x = x;
    this.pos.z = z;
    this.fade = 0.75;
    this.boat.home();
  }
  /** Send up a sky lantern, and the rest of the forest answers. */
  release() {
    this.wonders.release(this.pos.x, this.pos.z, this.yaw);
    this.setView('eyes');
    this.pitchT = 0.12;
    this.audio.plantFeeling();
    buzz('good');
  }

  // ------------------------------------------------------- the growth film
  /** Watch the whole forest grow again, tree by tree, over one day of light. */
  startFilm(): boolean {
    const list = [...this.save.trees].sort((a, b) => a.planted - b.planted);
    if (list.length < 3) return false;
    this.stopTour();
    this.stand();
    this.leaveBoat();
    this.film = { list: list.map((t) => ({ ...t, growth: 0 })), full: list.map((t) => t.growth), t: 0, dur: 9 + Math.min(15, list.length * 0.45), sync: 0, hour: this.env.hour };
    this.setView('sky');
    this.drift = true;
    this.forest.instant = true;
    return true;
  }
  stopFilm() {
    if (!this.film) return;
    this.env.setHour(this.film.hour);
    this.film = null;
    this.fade = 0.6;
    this.refresh();
    this.forest.instant = false;
    this.ev.film(null);
  }
  private roll(dt: number): TreeSave[] {
    const f = this.film!, n = f.list.length;
    f.t += dt;
    const each = f.dur * 0.24;
    let latest = f.list[0].planted, shown = 0;
    f.list.forEach((t, i) => {
      const k = Math.min(1, Math.max(0, (f.t - 0.6 - (i / n) * (f.dur - each)) / each));
      t.growth = f.full[i] * (1 - Math.pow(1 - k, 2.2));
      if (k > 0) {
        shown = i + 1;
        latest = t.planted;
      }
    });
    const on = f.list.slice(0, shown), p = Math.min(1, f.t / (f.dur + 0.6));
    this.env.setHour(6.7 + p * 10.6);
    for (const g of gladeUniform.value) g.z = 0; // no borders in the film
    f.sync -= dt;
    if (f.sync <= 0) {
      f.sync = 0.4;
      this.forest.sync(on, this.look);
    } else this.forest.resize();
    this.ev.film({ p, when: latest });
    if (f.t > f.dur + 3.2) this.stopFilm();
    return on;
  }

  /** What a picture taken now would show, best first. */
  subjects(): string[] {
    const cam = this.camera, half = Math.tan((cam.fov * Math.PI) / 360), out: [string, number][] = [], c = cam.position;
    const see = (id: string, at: THREE.Vector3, size: number, least: number, hide = true) => {
      const d = at.distanceTo(c), big = size / d / half;
      this.v.copy(at).project(cam);
      if (this.v.z > 1 || Math.abs(this.v.x) > 0.86 || Math.abs(this.v.y) > 0.86 || big < least) return;
      if (hide && this.trunks.some(([x, z, r]) => {
        const dx = at.x - c.x, dz = at.z - c.z, L = dx * dx + dz * dz || 1, k = ((x - c.x) * dx + (z - c.z) * dz) / L;
        return k > 0.03 && k < 0.95 && Math.hypot(c.x + dx * k - x, c.z + dz * k - z) < r * 0.8;
      })) return;
      out.push([id, big]);
    };
    const p = new THREE.Vector3(), indoors = this.dist < 1 && !!this.builds.inside(this.pos.x, this.pos.z);
    for (const a of this.life.animals.herd) {
      const h = { deer: 1.2, stag: 1.8, fox: 0.5 }[a.kind];
      see(a.kind, p.copy(a.pos).setY(a.pos.y + h * 0.6), h, 0.1);
    }
    for (const [id, at, size] of this.life.small()) see(id, at, size, id === 'flock' ? 0.05 : 0.03);
    out.sort((a, b) => b[1] - a[1]);
    if (!indoors) {
      for (const id of this.wonders.now) {
        this.wonders.toward(id, p).multiplyScalar(200).add(c);
        see(id, p, 400, 0, false);
      }
      if (this.life.glowing && this.dist < 14 && this.pitch < 0.5) out.push(['fireflies', 0]);
      const trees: [string, number][] = [];
      for (const t of this.save.trees) if (t.growth >= 1) {
        const h = treeHeight(t);
        p.set(t.x, heightAt(t.x, t.z) + h * 0.5, t.z);
        const d = p.distanceTo(c);
        if (d > 60 || h / d / half < 0.55) continue;
        this.v.copy(p).project(cam);
        if (this.v.z < 1 && Math.abs(this.v.x) < 0.7 && Math.abs(this.v.y) < 1.2) trees.push([t.mood, h / d - Math.abs(this.v.x) * 0.4]);
      }
      trees.sort((a, b) => b[1] - a[1]);
      if (trees[0]) out.push(trees[0]);
    }
    return [...new Set(out.map((q) => q[0]))];
  }

  /** Small things noticed a few times a second: today's wishes. */
  private notice() {
    if (this.visiting || !this.active || this.photo || this.film) return;
    const h = this.env.hour, out = !this.builds.inside(this.pos.x, this.pos.z), D = this.ev.deed;
    if ((h > 4.9 && h < 7.8) || (h > 16.8 && h < 20)) if (shore(this.pos.x, this.pos.z) < 3) D('water');
    if (Math.hypot(this.pos.x - HILL.x, this.pos.z - HILL.z) < 7) D('lookout');
    if (this.aerial > 0.8) D('above');
    if (out && this.env.day < 0.25) D('night');
    if (out && h > 5.6 && h < 7.4) D('sunrise');
    if (this.paces > 300) D('walk');
    if (!this.save.glades.includes(gladeAt(this.pos.x, this.pos.z).id)) D('far');
  }
  private nearCairn() {
    return this.glades.find((g) => Math.hypot(g.glade.cx - this.pos.x, g.glade.cz - this.pos.z) < 3.4);
  }
  private nextAction(): Action[] {
    if (!this.active || this.tour || this.placing || this.photo || this.film) return [];
    const wish: Action[] = this.wonders.wishFor > 0 && this.dist < 14 ? [{ id: 'wish', label: 'Make a wish' }] : [];
    if (this.boat.aboard) return [...wish, { id: 'ashore', label: 'Step ashore' }];
    if (this.seat) return this.env.waiting ? [{ id: 'stand', label: 'Stand up' }] : [this.env.day > 0.5 ? { id: 'night', label: 'Wait for night' } : { id: 'morning', label: 'Wait for morning' }, { id: 'breathe', label: 'Breathe' }, { id: 'stand', label: 'Stand up' }];
    if (wish.length) return wish;
    const g = this.visiting ? undefined : this.nearCairn();
    if (g?.ready) return [{ id: 'claim', label: `Claim ${g.glade.name}` }];
    if (this.builds.nearest(['fire'], this.pos.x, this.pos.z, 3.6)) return [{ id: 'sit', label: 'Sit by the fire' }];
    if (this.boat.near(this.pos.x, this.pos.z)) return [{ id: 'board', label: 'Take the boat out' }];
    if (!this.visiting && this.dist < 9 && !this.apple) {
      const a = this.closest(8.5);
      if (a?.kin && !a.leaving) {
        const near = Math.hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z) < 7, o: Action[] = [];
        if (near && a.kin.trust >= 2 && !a.kin.name) o.push({ id: 'name', label: 'Give it a name' });
        if (Date.now() - a.kin.fed > 120000 || !a.kin.fed) o.push({ id: 'apple', label: a.kin.name ? `Offer ${a.kin.name} an apple` : 'Offer an apple' });
        if (a.follow) o.push({ id: 'part', label: 'Part ways' });
        else if (near && a.kin.trust >= 4) o.push({ id: 'follow', label: 'Walk together' });
        if (o.length) return o.slice(0, 2);
      }
    }
    if (this.builds.inside(this.pos.x, this.pos.z) && (this.env.day < 0.5 || this.env.hour > 17)) return [{ id: 'rest', label: 'Sleep till morning' }];
    return [];
  }

  // -------------------------------------------------------------- visiting
  /** Walk in someone else's forest, or come home with null. */
  async visit(to: { grove: Grove; peer: string } | null) {
    this.fade = 1;
    this.stopTour();
    this.stopFilm();
    this.finishBuild(false);
    this.stand();
    this.leaveBoat();
    this.boat.home();
    this.dropApple();
    if (!this.visiting && to) this.store();
    const moved = to?.peer !== this.visiting?.peer || !to || !this.visiting;
    this.visiting = to;
    this.save = to ? asSave(to.grove, this.home) : this.home;
    if (moved) this.life.animals.clear();
    this.life.animals.kin = to ? [] : this.home.kin;
    this.unpackWear();
    this.wearDirty = false;
    if (moved) {
      this.pos.set(this.save.px, 0, this.save.pz);
      this.yaw = this.yawT = this.save.yaw;
      this.realm.reset();
      this.forest.instant = true;
      this.freeStart();
      await this.forest.preload(this.save.trees, this.pos);
    }
    this.refresh();
    this.forest.instant = false;
    this.place(0);
    this.setView('eyes');
    this.ev.change();
  }
  /** The visited friend changed something: show it without moving anyone. */
  renew(grove: Grove) {
    if (!this.visiting) return;
    this.visiting.grove = grove;
    this.save = asSave(grove, this.home);
    this.refresh();
    this.ev.change();
  }
  private lantern() {
    const g = new THREE.Group(), l = this.builds.prop('lantern');
    l.position.y = -0.2;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffb765, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
    halo.scale.setScalar(1.7);
    halo.layers.set(1);
    g.add(l, halo);
    g.visible = false;
    return g;
  }
  private updateLanterns(dt: number) {
    const bob = (p: THREE.Object3D, x: number, z: number, k: number) => {
      p.position.set(x, this.builds.floorAt(x, z) + 1.3 + Math.sin(this.time * 1.6 + k) * 0.05, z);
      p.rotation.y = Math.sin(this.time * 0.7 + k) * 0.5;
      (p.children[1] as THREE.Sprite).material.opacity = 0.25 + 0.6 * U.uNight.value;
    };
    // From outside, you are a lantern drifting along the path.
    this.me.visible = this.dist > 1.6 && !this.photo && !this.film && !this.boat.aboard;
    bob(this.me, this.pos.x, this.pos.z, 0);
    this.me.scale.setScalar(1 + Math.max(0, this.dist - 12) * 0.022);
    const seen = new Set<string>();
    for (const f of this.friends) {
      seen.add(f.peer);
      let l = this.lanterns.get(f.peer);
      if (!l) {
        l = { root: this.lantern(), x: f.x, z: f.z, glow: 0 };
        l.root.visible = true;
        this.scene.add(l.root);
        this.lanterns.set(f.peer, l);
      }
      const k = 1 - Math.exp(-dt * 6);
      l.x += (f.x - l.x) * k;
      l.z += (f.z - l.z) * k;
      l.glow = Math.max(0, l.glow - dt * 0.6);
      bob(l.root, l.x, l.z, f.peer.charCodeAt(0));
      l.root.children[1].scale.setScalar(1.7 + l.glow * 2.4);
      l.root.scale.setScalar(this.me.scale.x);
    }
    for (const [id, l] of this.lanterns) if (!seen.has(id)) {
      this.scene.remove(l.root);
      this.lanterns.delete(id);
    }
  }
  /** A friend waved: their lantern flares. */
  flare(peer: string) {
    const l = this.lanterns.get(peer);
    if (l) l.glow = 1;
    this.audio.deliver(2);
  }
  private updateLabels() {
    const out: Label[] = [], w = window.innerWidth, h = window.innerHeight;
    const at = (id: string, x: number, y: number, z: number, text: string, sub: string, kind: Label['kind'], alpha: number) => {
      this.v.set(x, y, z).project(this.camera);
      if (this.v.z > 1 || Math.abs(this.v.x) > 1.1 || Math.abs(this.v.y) > 1.05) return;
      const X = (this.v.x * 0.5 + 0.5) * w, Y = (0.5 - this.v.y * 0.5) * h;
      if (Y < 96 || (Y > h - 170 && X < 170)) return; // keep clear of the controls
      // A label stays whole at the edge of the screen, and leaves once its place has.
      const half = Math.min(w * 0.3, (kind === 'free' || kind === 'ready' ? 14 : 10) + Math.max(text.length * 3.9, sub.length * 3.3));
      if (X < 0 || X > w) return;
      out.push({ id, x: Math.min(w - half - 6, Math.max(half + 6, X)), y: Y, text, sub, kind, alpha });
    };
    if (!this.photo && !this.film && this.active) {
      if (this.dist < 14) for (const a of this.life.animals.herd) if (a.kin?.name) {
        const d = Math.hypot(a.pos.x - this.camera.position.x, a.pos.z - this.camera.position.z);
        if (d < 13) at('kin' + this.life.animals.kin.indexOf(a.kin), a.pos.x, a.pos.y + { deer: 1.62, stag: 2.4, fox: 0.85 }[a.kind], a.pos.z, a.kin.name, '', 'kin', Math.min(1, (13 - d) / 3));
      }
      const a = Math.min(1, Math.max(0, this.aerial * 2.5 - 1.2));
      if (a > 0.02 && !this.placing) for (const g of this.glades) {
        const sub = g.held ? '' : this.visiting ? 'unclaimed' : g.ready ? 'ready to claim' : `${g.grown} of ${TREES_TO_CLAIM} trees`;
        at(g.glade.id, g.glade.cx, heightAt(g.glade.cx, g.glade.cz) + 4, g.glade.cz, g.glade.name, sub, g.held ? 'held' : g.ready ? 'ready' : 'free', a);
      }
      for (const f of this.friends) {
        const l = this.lanterns.get(f.peer);
        if (l) at(f.peer, l.x, l.root.position.y + 0.45 * l.root.scale.x, l.z, f.name, '', 'friend', Math.min(1, Math.max(0.35, 1.6 - Math.hypot(l.x - this.camera.position.x, l.z - this.camera.position.z) / 60)));
      }
    }
    if (out.length || this.labelled) this.ev.labels(out);
    this.labelled = out.length > 0;
  }

  private bindInput() {
    const el = this.canvas;
    const pts = new Map<number, [number, number]>();
    let pinch = 0, twist = 0;
    let vx = 0, vy = 0, moved = 0;
    el.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      el.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      pinch = 0;
      this.spin = this.tip = 0;
    });
    el.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      p[0] = e.clientX;
      p[1] = e.clientY;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]), q = Math.atan2(b[1] - a[1], b[0] - a[0]);
        if (pinch) {
          this.pull(Math.min(1.35, Math.max(0.74, pinch / Math.max(d, 20))));
          // Twisting two fingers turns the view like a map.
          if (this.distT > 0) this.yawT += Math.atan2(Math.sin(q - twist), Math.cos(q - twist));
        }
        pinch = d;
        twist = q;
        return;
      }
      if (this.tour && Math.abs(dx) + Math.abs(dy) > 6) this.stopTour();
      const now = performance.now(), gap = Math.max(8, now - moved);
      moved = now;
      const q = { slow: 0.6, normal: 1, fast: 1.6 }[this.home.settings.look] / this.zoom;
      const sx = -dx * 0.0046 * q, sy = -dy * 0.0036 * q;
      vx = vx * 0.6 + ((sx / gap) * 1000) * 0.4;
      vy = vy * 0.6 + ((sy / gap) * 1000) * 0.4;
      this.drift = false;
      this.turnBy(sx, sy);
    });
    const up = (e: PointerEvent) => {
      if (pts.delete(e.pointerId) && !pts.size && performance.now() - moved < 60) {
        // Let go mid-swipe and the view glides on.
        this.spin = Math.max(-3, Math.min(3, vx));
        this.tip = Math.max(-1.5, Math.min(1.5, vy));
      }
      vx = vy = 0;
      pinch = 0;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => this.active && this.pull(e.deltaY < 0 ? 0.9 : 1.13), { passive: true });
    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      this.keys.add(e.code);
      if (/^(Key[WASD]|Arrow)/.test(e.code)) {
        this.stopTour();
        this.stand();
        this.wholeT = 0;
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }
  private tip = 0;
  setZoom(z: number) {
    this.zoom = Math.min(4, Math.max(0.75, z));
    this.setFov();
  }
  private setFov() {
    // Portrait screens get a taller field of view so the forest does not feel like a keyhole.
    const base = this.camera.aspect < 1 ? 72 : 58;
    this.camera.fov = (2 * Math.atan(Math.tan((base * Math.PI) / 360) / this.zoom) * 180) / Math.PI;
    this.camera.updateProjectionMatrix();
    const px = (this.renderer.domElement.height * 0.5) / Math.tan((this.camera.fov * Math.PI) / 360);
    this.life.setPixelScale(px);
    this.air.px.value = this.builds.px.value = px;
  }
  private resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, this.spec.dpr) * this.resScale;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.post.setSize(Math.round(w * pr), Math.round(h * pr));
    this.camera.aspect = w / h;
    this.setFov();
  };

  /** Draw calls and triangles of one frame, for tuning. */
  cost() {
    const i = this.renderer.info;
    i.autoReset = false;
    i.reset();
    this.draw();
    const r = { calls: i.render.calls, triangles: i.render.triangles, textures: i.memory.textures, geometries: i.memory.geometries };
    i.autoReset = true;
    return r;
  }

  /** Draw one clean frame and hand it back as a picture. */
  capture(): Promise<Blob | null> {
    this.draw();
    return new Promise((res) => this.canvas.toBlob(res, 'image/jpeg', 0.93));
  }

  // ----------------------------------------------------------------- loop
  private place(dt: number) {
    const cam = this.camera, P = this.pos;
    if (!this.active) this.yaw = this.yawT += dt * 0.035;
    if (this.drift) this.yawT += dt * 0.09;
    const ease = (r: number) => (dt === 0 ? 1 : 1 - Math.exp(-dt * r));
    this.turnBy(this.spin * dt, this.tip * dt);
    this.spin *= Math.exp(-dt * 3.2);
    this.tip *= Math.exp(-dt * 4);
    this.yaw += (this.yawT - this.yaw) * ease(20);
    this.pitch += (this.pitchT - this.pitch) * ease(this.dist > 0.1 || this.distT > 0 ? 5 : 20);
    // Indoors the camera would only see the roof, so step back into your own eyes.
    const want = this.distT < 12 && this.builds.inside(P.x, P.z) ? 0 : this.distT;
    this.dist += (want - this.dist) * ease(3.4);
    if (want === 0 && this.dist < 0.03) this.dist = 0;
    this.whole += (this.wholeT - this.whole) * ease(3);
    const wide = Math.min(1, Math.max(0, (this.dist - 13) / 28));
    this.aerial = wide * wide * (3 - 2 * wide);
    U.uAerial.value = this.aerial;
    U.uLens.value = this.dist < 1.5 ? 0 : Math.min(17, this.dist * (this.placing ? 1.05 : 0.85));

    const gy = this.boat.aboard ? POND.level + 0.12 : Math.max(this.builds.floorAt(P.x, P.z), this.boat.deckAt(P.x, P.z) ?? -9);
    P.y += (gy - P.y) * (dt === 0 ? 1 : Math.min(1, dt * 14));
    const still = this.home.settings.motion === 'calm';
    const near = still ? 0 : Math.max(0, 1 - this.dist / 1.5);
    const breathe = Math.sin(this.time * 0.9) * 0.006;
    this.eye += ((this.seat || this.boat.aboard ? 1.02 : 1.62) - this.eye) * ease(3);
    this.look.set(P.x, P.y + this.eye + (breathe + Math.sin(this.bob * 2) * 0.022) * near, P.z).lerp(this.centre, this.whole);
    const cp = Math.cos(this.pitch);
    cam.position.set(this.look.x + Math.sin(this.yaw) * cp * this.dist, this.look.y - Math.sin(this.pitch) * this.dist, this.look.z + Math.cos(this.yaw) * cp * this.dist);
    let pitch = this.pitch;
    if (this.dist > 0.2) {
      // Ride over rising ground and keep looking at the same spot.
      const floor = heightAt(cam.position.x, cam.position.z) + 0.5;
      if (cam.position.y < floor) {
        cam.position.y = floor;
        pitch = Math.atan2(this.look.y - floor, cp * this.dist);
      }
    }
    cam.rotation.set(pitch, this.yaw, Math.cos(this.bob) * 0.0035 * near, 'YXZ');
    cam.updateMatrixWorld();
  }
  private eye = 1.62;

  private walk(dt: number) {
    let x = this.moveX, y = this.moveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    const mag = Math.min(1, Math.hypot(x, y));
    // An unhurried stroll; pushing the stick to its edge breaks into a jog.
    // Seen from high up, the same push covers more ground.
    const speed = (mag > 0.96 ? 4 : 2.2 * mag) * (1 + Math.min(2.2, Math.max(0, this.dist - 12) / 26));
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), l = Math.hypot(x, y) || 1;
    let tx = ((-s * y + c * x) / l) * speed, tz = ((-c * y - s * x) / l) * speed;
    const g = this.guide(dt);
    if (g) {
      tx = g.x;
      tz = g.z;
    }
    if (this.boat.aboard) {
      const m = Math.max(speed / 4, 0) / (l || 1);
      this.boat.row(dt, (-s * y + c * x) * m, (-c * y - s * x) * m);
      this.pos.x = this.boat.x - Math.sin(this.boat.yaw) * 0.42;
      this.pos.z = this.boat.z - Math.cos(this.boat.yaw) * 0.42;
      this.vel.set(0, 0);
      return;
    }
    if (this.seat) {
      this.pos.x += (this.seat.x - this.pos.x) * Math.min(1, dt * 2.5);
      this.pos.z += (this.seat.z - this.pos.z) * Math.min(1, dt * 2.5);
      this.vel.set(0, 0);
      return;
    }
    const k = 1 - Math.exp(-6 * dt);
    this.vel.x += (tx - this.vel.x) * k;
    this.vel.y += (tz - this.vel.y) * k;
    let nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.y * dt;
    for (const [ox, oz, r] of this.solid) {
      const dx = nx - ox, dz = nz - oz, m = r + 0.28;
      if (Math.abs(dx) > m || Math.abs(dz) > m) continue;
      const d = Math.hypot(dx, dz);
      if (d < m && d > 1e-4) {
        nx = ox + (dx / d) * m;
        nz = oz + (dz / d) * m;
      }
    }
    // Paddle at the edge, no deeper.
    const sh = shore(nx, nz);
    const deck = this.boat.deckAt(nx, nz) !== null;
    if (!deck && sh < -0.5 && this.boat.deckAt(this.pos.x, this.pos.z) !== null) {
      // At the edge of the jetty: stop, do not fall in.
      nx = this.pos.x;
      nz = this.pos.z;
    } else if (!deck && sh < -0.5) {
      const ex = nx - POND.x, ez = nz - POND.z, d = Math.hypot(ex, ez) || 1;
      nx += (ex / d) * (-0.5 - sh);
      nz += (ez / d) * (-0.5 - sh);
    }
    // The haze thickens at the edge of the land and turns you gently back.
    const R = Math.hypot(nx, nz), limit = GARDEN_RADIUS + 12;
    if (R > limit) {
      nx *= limit / R;
      nz *= limit / R;
    }
    this.pos.x = nx;
    this.pos.z = nz;
    const v = this.vel.length();
    if (v > 0.25) {
      this.bob += dt * v * 1.75;
      const before = Math.floor(this.stepPhase);
      this.stepPhase += dt * v * 0.68;
      if (Math.floor(this.stepPhase) !== before) {
        this.paces++;
        this.audio.footstep(deck ? 'wood' : sh < 0.25 ? 'water' : this.builds.onFloor(nx, nz) ? 'wood' : sh < 1.4 ? 'sand' : this.trunks.some((o) => Math.hypot(o[0] - nx, o[1] - nz) < 3) ? 'leaves' : 'grass', v > 3);
        if (sh > 1 && !this.visiting) this.tread();
      }
      if (this.save.tutorial < 1 && this.stepPhase > 6) {
        this.save.tutorial = 1;
        this.ev.change();
      }
    }
  }

  private draw() {
    const e = this.env, sun = this.post.sun;
    this.v.copy(U.uSunDir.value).multiplyScalar(300).add(this.camera.position).project(this.camera);
    sun.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, 0);
    if (this.v.z < 1) sun.z = Math.max(0, 1.5 - Math.max(Math.abs(this.v.x), Math.abs(this.v.y))) * (1 - e.cloud) * (e.day > 0.5 ? 1 : 0.35);
    const G = this.post.grade;
    // Wide views at dawn, dusk and night are lifted a little so the whole forest reads.
    G.uExposure.value = e.exposure * (1 + this.aerial * (0.1 + 1.6 * Math.max(0, 0.45 - U.uSunDir.value.y) + (1 - e.day) * 0.6));
    G.uFade.value = this.fade;
    G.uTime.value = this.time;
    G.uSat.value = 1.1 - e.cloud * 0.1;
    G.uWarm.value = e.day * Math.max(0, 0.45 - U.uSunDir.value.y) * (1 - e.cloud);
    this.post.render(this.scene, this.camera, U.uSunColor.value);
  }

  private frame = (now: number) => {
    requestAnimationFrame(this.frame);
    const saver = this.home.settings.power === 'saver', raw = (now - this.last) / 1000;
    if (raw < (saver ? 1 / 33 : 1 / 95)) return; // 60, 90 or 30 a second; no faster than needed: it keeps the phone cool
    const dt = Math.min(0.05, raw);
    this.last = now;
    this.time += dt;
    U.uTime.value = this.time;
    this.fade += (0 - this.fade) * Math.min(1, dt * 1.6);

    // Hold a steady frame rate on slower phones: trade resolution first, then detail.
    if (raw < 0.5) this.frameAcc += raw;
    if (++this.frames >= 45) {
      const avg = this.frameAcc / this.frames;
      const prev = this.resScale;
      const goal = saver ? 30 : 60;
      if (avg > 1 / (goal * 0.67)) this.resScale = Math.max(0.6, this.resScale - 0.1);
      else if (avg < 1 / (goal * 0.93)) this.resScale = Math.min(1, this.resScale + 0.05);
      if (!this.fixedRes) {
        if (prev !== this.resScale) this.resize();
        this.slow = avg > 1 / (goal * 0.54) && this.resScale <= 0.61 ? this.slow + 1 : 0;
        if (this.slow >= 3 && this.save.settings.quality === 'auto' && this.tier !== 'low') {
          this.slow = 0;
          this.setTier(this.tier === 'high' ? 'medium' : 'low');
        }
      }
      this.frameAcc = this.frames = 0;
    }

    this.env.update(dt, this.photo || !!this.film);
    const cast = this.film ? this.roll(dt) : this.save.trees;
    if (this.active && !this.photo && !this.film) {
      this.walk(dt);
      let changed = false, growing = false;
      for (const t of this.visiting ? [] : this.save.trees) {
        if (t.growth >= 1) continue;
        growing = true;
        const before = t.growth;
        t.growth = Math.min(1, t.growth + dt / GROW_SECONDS);
        if (before < 0.6 && t.growth >= 0.6) {
          changed = true;
          this.audio.deliver(t.id % 6);
        }
      }
      this.syncIn -= dt;
      if (changed || this.syncIn <= 0) {
        this.syncIn = growing || this.wearDirty ? 2 : 8;
        this.refresh();
        if (changed) this.ev.change();
      }
    }
    this.place(dt);
    this.moveGhost();
    // Wide views need shadows over the whole forest; stepping the size keeps them from swimming.
    const wide = this.aerial > 0.02 ? Math.min(100, Math.ceil(Math.max(this.spec.extent, this.dist * 0.95) / 12) * 12) : this.spec.extent;
    this.setShadowExtent(wide);
    this.env.placeSun(this.look, wide);
    if (!this.film) this.forest.setFocus(this.look, cast, dt, this.aerial > 0.12);
    if (!this.seat) {
      const b = this.builds.nearest(['basket'], this.pos.x, this.pos.z, 32);
      this.life.animals.calm = b ? { at: b.root.position, sit: false } : null;
    }
    const alive = this.photo ? 0 : dt;
    for (const a of this.life.update(alive, this.time, this.pos, this.vel.length(), this.roomy)) if (!this.visiting) this.ev.met(a);
    this.boat.settle(alive);
    this.wonders.yaw = this.yaw;
    this.wonders.update(alive, { night: 1 - this.env.day, cloud: this.env.cloud, rain: this.env.rain, sun: U.uSunDir.value, low: this.tier === 'low' });
    if (this.apple && (!this.apple.who.hungry || this.apple.who.gone)) this.dropApple();
    this.builds.update(dt, this.dist > 14 ? this.look : this.pos);
    this.realm.update(dt);
    this.updateLanterns(dt);
    this.updateLabels();
    this.actionIn -= dt;
    if (this.actionIn <= 0) {
      this.actionIn = 0.25;
      this.notice();
      const a = this.nextAction(), key = a.map((q) => q.label).join();
      if (key !== this.lastAction) {
        this.lastAction = key;
        this.ev.actions(a);
      }
    }
    this.pond.setRain(this.env.rain);
    const w = this.env.weights();
    const near = [...this.save.trees, ...this.forest.wild].filter((t) => Math.hypot(t.x - this.pos.x, t.z - this.pos.z) < 26);
    this.air.update(this.builds.inside(this.pos.x, this.pos.z) && this.dist < 1 ? 0 : this.env.rain, this.env.day, this.env.cloud, w, Math.min(1, near.filter((t) => !MOOD_BY_ID[t.mood].conifer).length / 4), Math.min(1, near.filter((t) => t.mood === 'love').length / 2));

    const grown = this.grown;
    this.audio.update(dt, {
      day: this.env.day, hour: this.env.hour, trees: Math.min(1, near.length / 9), birds: grown >= 4 ? 1 : grown >= 1 ? 0.5 : 0.25, crickets: grown >= 2,
      water: Math.max(0, 1 - Math.max(0, shore(this.pos.x, this.pos.z)) / 16), rain: this.env.rain, wind: U.uWind.value, fire: this.builds.fireNear,
    });

    // Name the tree you are standing in front of.
    this.captionIn -= dt;
    if (this.captionIn <= 0 && this.active) {
      this.captionIn = 0.3;
      this.camera.getWorldDirection(this.fwd);
      let best: TreeSave | null = null, bs = 0.88;
      if (this.tour) best = this.tour.wait > 0 ? this.tour.list[this.tour.i] : null;
      else if (this.dist < 9 && !this.visiting && !this.seat && !this.placing && !this.boat.aboard) for (const t of this.save.trees) {
        this.v.set(t.x - this.pos.x, 0, t.z - this.pos.z);
        const d = this.v.length();
        if (d > 7.5 || d < 0.2) continue;
        const score = (this.v.x * this.fwd.x + this.v.z * this.fwd.z) / d - d * 0.006;
        if (score > bs) {
          bs = score;
          best = t;
        }
      }
      const stage = best ? Math.floor(best.growth * 5) : 0;
      if (best !== this.lastCaption || stage !== this.lastStage) {
        this.lastCaption = best;
        this.lastStage = stage;
        this.ev.caption(best);
      }
    }

    if (this.pulseT < 2.5) {
      this.pulseT += dt;
      const k = this.pulseT / 2.5;
      this.pulse.visible = true;
      this.pulse.scale.setScalar(0.4 + k * 3);
      (this.pulse.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.8;
    } else this.pulse.visible = false;

    // Phones redraw shadows on alternate frames; at a stroll nobody can tell.
    this.renderer.shadowMap.autoUpdate = this.tier === 'high';
    this.renderer.shadowMap.needsUpdate = (this.tick = !this.tick);
    this.draw();
    this.saveIn -= dt;
    if (this.saveIn <= 0) {
      this.saveIn = 8;
      if (this.active && this.persist) this.store();
    }
  };
}
