// The grove itself: renderer, ground, walking, growing, the memory walk and
// the frame loop that ties sky, forest, water and wildlife together.

import * as THREE from 'three';
import type { Animal } from './animals';
import type { AudioEngine } from './audio';
import { BUILDS, BUILD_BY_KIND, Builds, isHut, type Live } from './builds';
import type { Past } from './before';
import type { PersonId } from './cast';
import { LINES, type Gift, type GiftKind, type Left } from './kind';
import { next as nextOf } from './lives';
import { airOf, ending, feel, folded, pairAt, story, type Pair, type Stop } from './memory';
import { Circle } from './circle';
import { Company, LOGS } from './company';
import { FILL } from './people';
import { Environment, U, natural, qs } from './env';
import { FIND, Finds, type FindDef } from './finds';
import { cap, closed, opensAt, rise } from './levels';
import { Forest, treeHeight, type Detail } from './forest';
import { Boat, JETTY } from './boat';
import { asSave, type Friend, type Grove } from './friends';
import { Wildlife } from './life';
import { MOOD_BY_ID, type MoodId } from './moods';
import { Pond } from './pond';
import { Doings, stage } from './doings';
import { Wardrobe } from './wear';
import type { Wear } from './wearing';
import { buzz } from './native';
import { Post } from './post';
import { GLADES, GLADE_GLSL, Realm, TREES_TO_CLAIM, gladeAt, gladeUniform, survey, type GladeState } from './realm';
import { dayKey, type Deed } from './wishes';
import { Wonders, type WonderId } from './wonders';
import { GARDEN_RADIUS, maxTrees, sameDay, writeSave, type BuildKind, type BuildSave, type FindId, type Save, type TreeSave } from './state';
import { EDGE, PLACES, TRAILS, gate, type Place, type Secret } from './places';
import { HILL, HOME, POND, WORLD, dry, heightAt, heightTexture, shore, terrainTiles, waterAt } from './terrain';
import { Evening } from './evening';
import { STANDS, grow } from './growing';
import { Ritual } from './ritual';
import { Beyond, GRANDMOTHER, STANDING, YARDS } from './beyond';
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
  toast: (text: string, now?: boolean) => void;
  change: () => void;
  caption: (tree: TreeSave | null) => void;
  met: (creature: string) => void;
  tour: (s: ({ i: number; n: number } & Stop) | null) => void;
  actions: (a: Action[]) => void;
  view: (v: View) => void;
  labels: (l: Label[]) => void;
  placing: (p: { kind: BuildKind; ok: boolean; why: string } | null) => void;
  deed: (d: Deed) => void;
  /** Something the interface runs: the breathing guide, or naming a friend among the animals. */
  ask: (what: 'breathe' | 'name' | 'circle', who?: Animal) => void;
  film: (s: { p: number; when: number } | null) => void;
  wonder: (id: WonderId) => void;
  found: (f: FindDef) => void;
  /** A new level has been reached. */
  rise: () => void;
  /** Somewhere new, out beyond the forest. */
  arrive: (p: Place) => void;
  secret: (s: Secret) => void;
  /** Something one of the nine left behind; null is the book behind the small door. */
  page: (p: Past | null, how: 'new' | 'again' | 'after' | 'door') => void;
  /** Somebody wants to read what they told a tree. */
  unfold: (t: TreeSave) => void;
  /** Two feelings have made somewhere new. */
  blend: (p: Pair) => void;
  /** A stranger's gift, up close. */
  gift: (g: Gift) => void;
  /** Which way the compass points: radians clockwise from straight ahead. */
  needle: (n: { angle: number; text: string } | null) => void;
  /** The phone took the graphics away; the page has to start again. */
  lost: () => void;
}
export type View = 'eyes' | 'follow' | 'side' | 'sky' | 'top';
export type ActionId = 'unfold' | 'slip' | 'claim' | 'sit' | 'stand' | 'night' | 'morning' | 'rest' | 'breathe' | 'apple' | 'name' | 'follow' | 'part' | 'board' | 'ashore' | 'wish' | 'pick' | 'chest' | 'rock' | 'bench' | 'stool' | 'listen' | 'quiet' | 'skip'
  | 'talk' | 'say0' | 'say1' | 'hello' | 'along' | 'apart' | 'help' | 'gather' | 'give' | 'toast' | 'eat' | 'log' | 'warm' | 'mug' | 'more' | 'less' | 'water' | 'touch' | 'smell' | 'stroke' | 'sneak' | 'upright' | 'ground' | 'lie' | 'sofa' | 'floor' | 'tent' | 'mat' | 'circle' | 'evePlant' | 'eveNight' | 'eveStay' | `b:${string}`;
export interface Action { id: ActionId; label: string; /** Why it cannot be done yet. */ shut?: string }
export interface Label { id: string; x: number; y: number; text: string; sub: string; kind: 'held' | 'free' | 'ready' | 'friend' | 'kin' | 'say'; alpha: number; /** How far an animal has noticed you, 0 to 1. */ fill?: number }
export interface Seat { kind: 'swing' | 'log' | 'bench' | 'stool' | 'rocker' | 'bed' | 'sofa' | 'ground' | 'lie'; x: number; z: number; /** Which way the sitter faces. */ face: number; /** Height of the seat above the floor. */ top: number; fire?: THREE.Vector3; log?: number; /** Where you stand up again, if not here. */ out?: [number, number] }
/** An unhurried walk, and the little more it becomes if you keep going. */
const WALK = 0.98, STEADY = 1.28, CREEP = 0.5;
/** How far behind you the camera walks. */
const BEHIND = 3.3;
const WEAR = 256, MASK = 1024;
export function glowTexture() {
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
  visiting: { grove: Grove; peer: string; /** Whose it is, for leaving something; and whether they are a stranger to you. */ uid?: string; stranger?: boolean } | null = null;
  friends: Friend[] = [];
  readonly wonders = new Wonders();
  readonly boat = new Boat();
  readonly company = new Company();
  readonly finds = new Finds();
  readonly wardrobe = new Wardrobe(this.company.people, (n) => this.builds.prop(n));
  /** Choosing who to be: the camera faces you. */
  choosing = false;
  carrying = false;
  seeking = false;
  pos = new THREE.Vector3();
  yaw = 0;
  pitch = 0.02;
  private renderer: THREE.WebGLRenderer;
  private post!: Post;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(62, 1, 0.08, 420);
  private canvas: HTMLCanvasElement;
  /** The forest on screen: your own, or the one you are visiting. */
  save: Save;
  readonly home: Save;
  audio: AudioEngine;
  ev: WorldEvents;
  private pond!: Pond;
  private air!: Air;
  private mask!: THREE.CanvasTexture;
  private maskCtx!: CanvasRenderingContext2D;
  private wear = new Uint8Array(WEAR * WEAR);
  private wearCv = document.createElement('canvas');
  private wearDirty = false;
  /** Trees and stones; `solid` adds the walls of huts, `roomy` their rough outline. */
  trunks: [number, number, number][] = [];
  private solid: [number, number, number][] = [];
  private roomy: [number, number, number][] = [];
  // Camera: everything eases toward its target.
  yawT = 0;
  pitchT = 0.02;
  dist = 0;
  distT = 0;
  private whole = 0;
  wholeT = 0;
  private spin = 0;
  private aerial = 0;
  private centre = new THREE.Vector3();
  private reach = 30;
  private look = new THREE.Vector3();
  view: View = 'eyes';
  seat: Seat | null = null;
  private clip = 9;
  private asleep = 0;
  private radio: { x: number; z: number; o: THREE.Object3D } | null = null;
  private indoors = false;
  private strumming = false;
  crouch = 0;
  private glintIn = 2;
  private needleIn = 0;
  private riseIn = 2;
  private chooseHour = 0;
  private leaned = 0;
  private placing: { kind: BuildKind; turn: number; x: number; z: number; ok: boolean } | null = null;
  private lastAction = '';
  actionIn = 0;
  private labelled = false;
  private me!: THREE.Object3D;
  private lanterns = new Map<string, { root: THREE.Group; x: number; z: number; glow: number }>();
  private extent = 0;
  doings!: Doings;
  /** Hours away before this visit; whoever you meet first may mention it. */
  gone = 0;
  private feelIn = 0;
  private pairFor = 0;
  private pair: Pair | null = null;
  private slips = new Map<string, THREE.Object3D>();
  private left = new Map<string, BuildSave>();
  beyond!: Beyond;
  ritual!: Ritual;
  readonly evening = new Evening(this);
  readonly circle = new Circle(this);
  /** What the shared room calls you. */
  myPeer = '';
  /** Creeping along, low and soft. */
  sneaking = false;
  private onFoot = 0;
  private rested = 0;
  private film: { list: TreeSave[]; full: number[]; t: number; dur: number; sync: number; hour: number } | null = null;
  private paces = 0;
  private moveX = 0;
  private moveY = 0;
  private keys = new Set<string>();
  vel = new THREE.Vector2();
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
  fade = 1;
  private v = new THREE.Vector3();
  private fwd = new THREE.Vector3();
  private pulse: THREE.Mesh;
  private pulseT = 9;
  private tour: { list: Stop[]; i: number; wait: number; undo: () => void } | null = null;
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
    this.company.people.limit = this.tier === 'high' ? 2048 : 1024;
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
    this.forest.wild.push(GRANDMOTHER);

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
    cv.width = cv.height = MASK;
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
        // Grit you can see when you kneel down to it.
        float low = 1. - smoothstep(1.2, 4., distance(cameraPosition, vWP));
        if (low > 0.) pathC *= mix(1., .5 + .45 * nNoise(w * 55.) + .4 * nNoise(w * 150.) + .3 * nNoise(w * 380.), low);
        float fine = dot(diffuseColor.rgb, vec3(1.2));
        float m = smoothstep(.22, .72, mk.r + (fine - .28) * .7 + (nNoise(w * 1.7) - .5) * .35);
        float p = smoothstep(.25, .75, mk.g + (nNoise(w * 2.3) - .5) * .5 * step(.02, mk.g));
        p = max(p, smoothstep(1.7, .25, sd + (nNoise(w * 1.1) - .5) * 1.4));
        diffuseColor.rgb = mix(mix(grassC, litterC, m), pathC, p);
        // Where the land stands up it is rock, laid in beds, with moss on every ledge.
        float cl = smoothstep(.93, .74, vWN.y + (nNoise(w * 1.4 + vWP.y) - .5) * .16);
        if (cl > .001) {
          vec3 tw = abs(vWN); tw.y *= .4; tw /= tw.x + tw.y + tw.z;
          float bed = vWP.y * 1.5 + nNoise(w * .3) * 2.4 + nNoise(w * 1.1 + vWP.y) * .7, seam = smoothstep(.5, .2, abs(fract(bed) - .5)) * smoothstep(.2, .6, nNoise(vec2(w.x + w.y, vWP.y * 3.) * .4) + .2);
          vec3 rk = texture2D(uPathT, vec2(vWP.z, vWP.y) * .21).rgb * tw.x + texture2D(uPathT, w * .21).rgb * tw.y + texture2D(uPathT, vec2(vWP.x, vWP.y) * .21).rgb * tw.z;
          float lum = dot(rk, vec3(.45)), big = nNoise(vec2(w.x + w.y, vWP.y * 1.7) * .45), vein = nNoise(vec2((w.x + w.y) * 1.9, vWP.y * .6));
          vec3 rockC = mix(vec3(.62, .6, .56), vec3(.42, .43, .43), big) * lum * (.72 + .42 * seam) * (.7 + .6 * vein);
          rockC = mix(rockC, vec3(.05, .062, .024) * (.5 + lum * 1.1), .8 * smoothstep(.62, .95, nNoise(vec2((w.x - w.y) * .55, vWP.y * .8)) + (1. - seam) * .1 + vWN.y * .22));
          diffuseColor.rgb = mix(diffuseColor.rgb, rockC, cl);
        }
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
    for (const g of terrainTiles()) {
      const tile = new THREE.Mesh(g, ground);
      tile.receiveShadow = true;
      this.scene.add(tile);
    }
    this.pond = new Pond(S.mirror, height, this.boat.wake);
    this.air = new Air(S.air);
    this.scene.add(this.pond.group, this.air.group);

    await this.forest.load(height, this.mask, aniso, (p) => progress(0.2 + p * 0.6, 'Growing the forest'));
    this.forest.setSeason(this.env.weights());
    await this.builds.load(aniso);
    this.builds.onKnock = () => this.audio.knock();
    const stone = this.forest.stone();
    this.realm.build(stone.geometry, stone.material);
    this.me = this.lantern();
    this.finds.build((n) => this.builds.prop(n), glowTexture(), [...this.forest.obstacles([])]);
    this.wardrobe.use(this.builds.cloths);
    this.company.wardrobe = this.wardrobe;
    this.doings = new Doings(this, glowTexture());
    this.beyond = new Beyond(this, glowTexture());
    this.ritual = new Ritual(this, path, glowTexture());
    this.scene.add(this.ritual.group, this.circle.group);
    this.beyond.start();
    this.company.extra = () => this.beyond.fireside(this.seat?.kind === 'log' ? this.builds.nearest(['fire'], this.pos.x, this.pos.z, 4.5) : null);
    this.company.held = (f) => this.beyond.logs(f);
    this.company.wants = (id) => !this.evening.on && !!nextOf(this.home, id);
    this.scene.add(this.doings.group, this.beyond.group);
    this.life.animals.onMet = (a) => this.reached(a);
    this.company.instrument = () => this.instrument();
    this.company.onArrive = (n) => this.ev.toast(`${n.join(' and ')} join you by the fire.`);
    this.boat.build(this.builds.wood('plank'), this.builds.wood('bark'), this.builds.prop('lantern'));
    this.boat.onStroke = () => this.audio.footstep('water', false);
    this.wonders.seen = (id) => this.home.sky.includes(id);
    this.wonders.onSeen = (id) => this.active && this.ev.wonder(id);
    this.life.animals.kin = this.save.kin;
    this.scene.add(this.boat.root, this.boat.jetty, this.wonders.group);
    this.scene.add(this.forest.group, this.life.group, this.builds.group, this.realm.group, this.finds.group, this.company.group, this.me);
    this.freeStart();
    progress(0.84, 'Bringing the trees close');
    if (this.save.who) await this.become(this.save.who);
    if (this.save.settings.ground === 'behind' && this.company.me) {
      this.dist = this.distT = BEHIND;
      this.pitch = this.pitchT = -0.1;
      this.view = 'follow';
    }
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
    this.builds.sync([...this.save.builds, ...STANDING]);
    this.trunks = this.forest.obstacles(this.save.trees, this.pos);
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

  // ------------------------------------------------------------- who you are
  async become(id: PersonId) {
    try {
      await this.company.become(id, this.home.wear);
      this.company.me!.onStep = () => this.footfall();
    } catch {
      this.ev.toast('This person could not be fetched. Check your connection and try again.');
    }
  }
  /** Change what you have on. */
  dress(w: Wear) {
    this.home.wear = w;
    if (this.company.me) void this.wardrobe.dress(this.company.me, w);
  }
  /** How you are sitting, for friends to see. */
  posture(): [number, number, number] {
    const S = this.seat, k = this.boat.aboard ? 1 : !S ? 0 : S.kind === 'ground' ? 2 : S.kind === 'lie' || S.kind === 'bed' ? (this.asleep ? 4 : 3) : 1;
    return [k, k ? Math.round((S?.top ?? 0.24) * 100) / 100 : 0, k ? Math.round((S?.face ?? this.boat.yaw) * 100) / 100 : 0];
  }
  /** Drift round to the side, so your hands and what is in them can be seen. */
  aside(to: THREE.Vector3 | { x: number; z: number }, dist = 2.7, pitch = -0.1, lean = 0.42, behind = 0.5) {
    if (this.distT <= 0 || this.distT > 9 || !this.active) return;
    const h = Math.atan2(to.x - this.pos.x, to.z - this.pos.z), turn = (k: number) => Math.atan2(Math.sin(h + k - this.yaw), Math.cos(h + k - this.yaw)), a = turn(Math.PI / 2 + behind), b = turn(-Math.PI / 2 - behind);
    this.yawT = this.yaw + (Math.abs(a) < Math.abs(b) ? a : b);
    this.distT = dist;
    this.pitchT = pitch;
    this.beside.set(Math.sin(h) * lean, Math.cos(h) * lean);
  }
  /** How far the view leans from you towards what you are doing. */
  private beside = new THREE.Vector2();
  private lean = new THREE.Vector2();
  private low = 0;
  /** The animal the buttons are talking about. */
  meant: Animal | null = null;
  private duo: { side: number; free: boolean; was: number } | null = null;
  /** Keep you and whoever you are with both in the picture, however far apart. */
  private together(ease: (r: number) => number) {
    const q = this.doings.partner;
    if (!q || this.seat || this.photo || (!this.duo && (this.distT <= 0 || this.distT > 9))) {
      if (this.duo) {
        this.distT = this.duo.was;
        this.pitchT = -0.1;
        this.beside.set(0, 0);
        this.duo = null;
      }
      return;
    }
    const dx = q.x - this.pos.x, dz = q.z - this.pos.z, L = Math.hypot(dx, dz) || 1, h = Math.atan2(dx, dz);
    // Side on when close; over your shoulder while it is still coming.
    const back = 0.32 + 0.8 * Math.min(1, Math.max(0, (L - 1.3) / 3.5)), wide = Math.tan((this.camera.fov * Math.PI) / 360) * Math.min(1.1, this.camera.aspect);
    const need = Math.min(8.5, Math.max(2.5, ((L * Math.cos(back)) / 2 + 0.45 + q.long * 0.8) / wide + (L / 2) * Math.sin(back)));
    const lean = (L + q.long * 0.7) / 2;
    if (!this.duo) {
      // Whichever side has more room, or else the nearer turn.
      const room = (s: number) => {
        const y = h + s * (Math.PI / 2 + back);
        this.look.set(this.pos.x + (dx / L) * lean, this.pos.y + 1.2, this.pos.z + (dz / L) * lean);
        const turn = Math.abs(Math.atan2(Math.sin(y - this.yaw), Math.cos(y - this.yaw)));
        return Math.min(need, this.clear(Math.sin(y), 0.1, Math.cos(y), need, null)) - turn * 0.35;
      };
      this.duo = { side: room(1) > room(-1) ? 1 : -1, free: false, was: this.distT };
    }
    if (!this.duo.free) {
      const y = h + this.duo.side * (Math.PI / 2 + back), d = Math.atan2(Math.sin(y - this.yawT), Math.cos(y - this.yawT));
      this.yawT += d * ease(2.6);
      this.distT = need;
      this.pitchT = -0.13;
    }
    this.beside.set((dx / L) * lean, (dz / L) * lean);
  }
  /** Nothing solid within this much of a point. */
  open(x: number, z: number, room: number) {
    return !this.solid.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + room);
  }
  /** You crept right up to an animal, and it let you. */
  private reached(a: Animal) {
    const kin = a.kin, who = kin?.name || { deer: 'The deer', stag: 'The stag', fox: 'The fox' }[a.kind];
    if (kin) kin.trust = Math.min(9, kin.trust + (kin.trust < 3 ? 1 : 0));
    buzz('good');
    this.audio.deliver(3);
    this.ev.toast(`${who} let you come this close. ${kin && kin.trust >= 2 ? 'It would eat from your hand.' : 'Offer it something.'}`);
    this.ev.deed('sneak');
    this.actionIn = 0;
    this.store();
  }
  private instrument() {
    const g = new THREE.Group(), o = this.builds.prop('ukulele');
    o.scale.multiplyScalar(1.15);
    o.position.y = -0.21;
    g.add(o);
    return g;
  }
  /** Step in front of the camera to choose, or back into the forest. */
  choose(on: boolean) {
    if (on === this.choosing) return;
    if (on) {
      this.leaveBoat();
      this.beyond.leave();
      this.stand();
      this.stopTour();
      this.finishBuild(false);
      this.chooseHour = this.env.hour;
      this.env.setHour(16.2);
      this.wholeT = this.whole = 0;
      this.drift = false;
      this.dist = this.distT = 1.45;
      this.pitch = this.pitchT = -0.03;
      // Face the light, with open forest behind.
      this.env.update(0.001);
      this.yaw = this.yawT = Math.atan2(U.uSunDir.value.x, U.uSunDir.value.z) + 0.75;
    } else {
      this.env.setHour(this.chooseHour);
      this.yaw = this.yawT = this.yaw + Math.PI;
      this.home.settings.ground = 'behind';
    }
    this.choosing = on;
    this.fade = 0.9;
    if (!on) this.ground();
  }
  /** Back to walking: just behind yourself, or through your own eyes. */
  ground() {
    this.setView(this.home.settings.ground === 'eyes' || !this.company.me ? 'eyes' : 'follow');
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
    const cx = (this.pos.x / HOME + 0.5) * WEAR, cz = (this.pos.z / HOME + 0.5) * WEAR;
    for (let j = Math.floor(cz) - 1; j <= cz + 1; j++) for (let i = Math.floor(cx) - 1; i <= cx + 1; i++) {
      const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz);
      if (d < 1.1 && i >= 0 && j >= 0 && i < WEAR && j < WEAR) this.wear[j * WEAR + i] = Math.min(255, this.wear[j * WEAR + i] + Math.round((1.1 - d) * 22));
    }
    this.wearDirty = true;
  }

  // ------------------------------------------------------------- gardening
  get grown() {
    return this.save.trees.filter((t) => t.growth >= STANDS).length;
  }

  /** Fallen leaves under trees. */
  private litter(g: CanvasRenderingContext2D, trees: TreeSave[]) {
    const M = MASK / WORLD;
    for (const t of trees) {
      const r = (1 + treeHeight(t) * 0.36) * M;
      const x = (t.x + WORLD / 2) * M, y = (t.z + WORLD / 2) * M;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,0,0,0.85)');
      grd.addColorStop(0.5, 'rgba(255,0,0,0.5)');
      grd.addColorStop(1, 'rgba(255,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  private backdrop: HTMLCanvasElement | null = null;
  /** The part of the ground that never changes: wild trees, old trails, and the yards out there. */
  private paintLand() {
    const cv = document.createElement('canvas'), M = MASK / WORLD, C = WORLD / 2;
    cv.width = cv.height = MASK;
    const g = cv.getContext('2d')!;
    g.fillStyle = '#000';
    g.fillRect(0, 0, MASK, MASK);
    g.globalCompositeOperation = 'lighter';
    this.litter(g, this.forest.wild);
    g.lineCap = g.lineJoin = 'round';
    const trail = (pts: [number, number][], wide = 1) => {
      for (const [w, a] of [[1.7 * wide, 0.35], [0.9 * wide, 0.55]]) {
        g.strokeStyle = `rgba(0,255,0,${a})`;
        g.lineWidth = w * M;
        g.beginPath();
        pts.forEach(([x, z], i) => (i ? g.quadraticCurveTo((pts[i - 1][0] + C) * M, (pts[i - 1][1] + C) * M, ((x + pts[i - 1][0]) / 2 + C) * M, ((z + pts[i - 1][1]) / 2 + C) * M) : g.moveTo((x + C) * M, (z + C) * M)));
        g.lineTo((pts[pts.length - 1][0] + C) * M, (pts[pts.length - 1][1] + C) * M);
        g.stroke();
      }
    };
    // Two old trails lead from the clearing to the water and up to the lookout.
    trail([[3, 12], [1, 4], [-3, -5], [-8, -11], [-10, -19], [-15, -22], [POND.x + 12, POND.z + 9], [POND.x + 10, POND.z + 7]]);
    trail([[-1, 0], [7, -4], [15, -9], [21, -18], [27, -22], [33, -31], [HILL.x, HILL.z], [HILL.x + 1, HILL.z - 1]]);
    for (const t of TRAILS) trail(t.pts, 1.25);
    // Yards are worn in the middle.
    for (const [x, z, r, a] of YARDS) {
      const X = (x + C) * M, Y = (z + C) * M, R = r * M, grd = g.createRadialGradient(X, Y, 0, X, Y, R);
      grd.addColorStop(0, `rgba(0,255,0,${a})`);
      grd.addColorStop(0.55, `rgba(0,255,0,${a * 0.75})`);
      grd.addColorStop(1, 'rgba(0,255,0,0)');
      g.fillStyle = grd;
      g.fillRect(X - R, Y - R, R * 2, R * 2);
    }
    return cv;
  }

  /** What can be bumped into round here. */
  restock() {
    this.trunks = this.forest.obstacles(this.save.trees, this.pos);
    this.stone = this.beyond.walls();
    this.solid = [...this.trunks, ...this.stone, ...this.builds.walls(), ...GLADES.map((q): [number, number, number] => [q.cx, q.cz, 0.5]), ...(this.visiting ? [] : this.finds.spots().filter((q) => q[2] > 0.4))];
    this.roomy = [...this.trunks, ...this.stone, ...this.builds.footprints()];
  }
  private stone: [number, number, number][] = [];
  /** Paint the ground mask (red = leaf litter, green = bare earth) and refresh forest and wildlife. */
  refresh() {
    const g = this.maskCtx, M = MASK / WORLD;
    g.globalCompositeOperation = 'source-over';
    g.drawImage((this.backdrop ??= this.paintLand()), 0, 0);
    g.globalCompositeOperation = 'lighter';
    this.finds.sync(this.save.glades, this.visiting ? [] : this.save.finds);
    this.finds.group.visible = !this.visiting;
    this.builds.sync([...this.save.builds, ...STANDING, ...this.given()]);
    this.forest.clear = [...this.builds.footprints(), ...(this.visiting ? [] : this.finds.spots()), [JETTY.x, JETTY.z, 1.1], [this.boat.jetty.position.x, this.boat.jetty.position.z, 2.6]];
    this.litter(g, this.save.trees);
    // Turned earth round anything newly planted; the grass closes over it as it grows.
    const bare = this.save.trees.filter((t) => t.growth < 0.25).map((t): [number, number, number] => [t.x, t.z, 0.75 * (1 - t.growth * 2.4)]);
    if (this.ritual?.on) bare.push([this.ritual.at.x, this.ritual.at.z, 0.8]);
    for (const [x, z, r] of bare) {
      const X = (x + WORLD / 2) * M, Y = (z + WORLD / 2) * M, R = Math.max(2, r * 1.05 * M), grd = g.createRadialGradient(X, Y, 0, X, Y, R);
      grd.addColorStop(0, 'rgba(0,255,0,1)');
      grd.addColorStop(0.6, 'rgba(0,255,0,.9)');
      grd.addColorStop(1, 'rgba(0,255,0,0)');
      g.fillStyle = grd;
      g.fillRect(X - R, Y - R, R * 2, R * 2);
    }
    this.forest.clear.push(...this.beyond.footprints());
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
    g.drawImage(this.wearCv, ((WORLD - HOME) / 2) * M, ((WORLD - HOME) / 2) * M, HOME * M, HOME * M);
    this.mask.needsUpdate = true;

    this.restock();
    this.glades = survey(this.save.trees, this.save.glades);
    this.realm.sync(this.glades, this.save.trees);
    this.frameForest();
    this.forest.sync(this.ritual?.hides ? this.save.trees.filter((t) => t !== this.ritual.hides) : this.save.trees, this.look);
    const n = this.save.trees.length || 1;
    this.noticeSlips();
    this.env.sorrow = this.save.trees.filter((t) => t.mood === 'sorrow').length / Math.max(6, n);
    this.life.dusk = this.env.hour > 16.5 || this.env.hour < 8.5;
    this.life.setForest(this.save.trees, this.forest, this.env.day < 0.5);
    this.audio.setAwakened([...new Set(this.save.trees.filter((t) => t.growth >= STANDS).map((t) => t.mood))]);
  }

  /** True until the first tree of the day is planted. */
  get freshDay() {
    return !this.save.log.some(([t]) => sameDay(t, Date.now()));
  }

  /** Room to plant near here: straight ahead first, then fanning out. Says why not, if not. */
  private clearing(tries: [number, number][], wide = 3.6): [number, number] | null {
    if (this.visiting) return null;
    if (this.save.trees.length >= maxTrees(this.save)) {
      this.ev.toast('Your grove is full. Claim another glade, or let a tree go.');
      return null;
    }
    for (const [da, dist] of tries) {
      const a = this.yaw + da;
      const x = this.pos.x - Math.sin(a) * dist;
      const z = this.pos.z - Math.cos(a) * dist;
      if (Math.hypot(x, z) > GARDEN_RADIUS || shore(x, z) < 1.6) continue;
      if ([...this.save.trees, ...this.forest.wild].some((t) => Math.hypot(t.x - x, t.z - z) < wide)) continue;
      if (this.forest.clear.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + 1.6) || GLADES.some((q) => Math.hypot(q.cx - x, q.cz - z) < 2)) continue;
      if (this.finds.list.some((f) => f.root.visible && Math.hypot(f.x - x, f.z - z) < 1.8)) continue;
      return [x, z];
    }
    this.ev.toast(Math.hypot(this.pos.x, this.pos.z) > GARDEN_RADIUS ? 'Out here the land plants itself. Your own forest is waiting back home.' : 'No room right here. Walk to a clearer spot and try again.');
    return null;
  }
  /** Kneel and plant something with your own hands. */
  kneel(): boolean {
    if (this.ritual.on || this.asleep) return false;
    this.leaveBoat();
    this.stand();
    const fan = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.2, -2.2, 3.1], at = this.clearing([1.4, 2.2, 3.2, 4.4, 6].flatMap((d) => fan.map((a): [number, number] => [a, d])));
    if (!at) return false;
    this.stopTour();
    this.ground();
    this.moveX = this.moveY = 0;
    this.spin = this.tip = 0;
    this.doings.lines.length = 0;
    this.ritual.begin(at[0], at[1], this.pos);
    this.refresh();
    this.actionIn = 0;
    return true;
  }
  /** Walk up to the spot, and get down on your knees. */
  private approach(dt: number) {
    const R = this.ritual, dx = this.pos.x - R.at.x, dz = this.pos.z - R.at.z, d = Math.hypot(dx, dz) || 1, go = d - (R.stage === 'water' ? 0.88 : 0.52);
    if (Math.abs(go) > 0.05) {
      const v = Math.max(-0.6, Math.min(1.1, go * 2.4));
      this.vel.set((-dx / d) * v, (-dz / d) * v);
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.y * dt;
      this.pace(dt, shore(this.pos.x, this.pos.z));
    } else this.vel.set(0, 0);
    if (go < 0.35) {
      this.vel.set(0, 0);
      this.crouch = R.stage === 'water' || (R.stage === 'rise' && R.near < 0.8) ? 0 : 1;
    }
    if (this.company.me) this.company.me.heading = Math.atan2(-dx, -dz);
    // When you stand up again the camera is beside you both, not behind your back.
    const to = Math.atan2(R.eyeSide.x, R.eyeSide.z);
    this.yaw = this.yawT = this.yaw + Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)) * Math.min(1, dt * 3);
  }
  /** Put a tree in the ground here. */
  sow(x: number, z: number, mood: MoodId, note: string): TreeSave {
    const seed = this.save.seeds > 0;
    if (seed) this.save.seeds--;
    const tree: TreeSave = { id: this.save.nextId++, mood, note: note.trim().slice(0, 120), planted: Date.now(), x, z, rot: Math.random() * 6.28, growth: seed ? 0.2 : 0 };
    this.save.trees.push(tree);
    this.save.log.push([tree.planted, mood]);
    if (this.save.log.length > 4000) this.save.log.shift();
    this.save.tutorial = Math.max(this.save.tutorial, 2);
    this.refresh();
    this.ev.change();
    this.store();
    return tree;
  }
  /** Plant a few paces ahead, without the kneeling. */
  plant(mood: MoodId, note: string): boolean {
    const at = this.clearing([[0, 5], [0.45, 5.5], [-0.45, 5.5], [0, 8], [0.9, 6], [-0.9, 6], [0.5, 9], [-0.5, 9], [1.6, 6], [-1.6, 6]], MOOD_BY_ID[mood].conifer ? 2.8 : 3.6);
    if (!at) return false;
    this.sow(at[0], at[1], mood, note);
    this.pulse.position.set(at[0], heightAt(at[0], at[1]) + 0.06, at[1]);
    this.pulseT = 0;
    this.audio.plantFeeling();
    buzz('soft');
    return true;
  }
  /** Turn to look at a spot. */
  turnTo(x: number, z: number) {
    this.yaw = this.yawT = Math.atan2(this.pos.x - x, this.pos.z - z);
    this.face(x, z);
  }
  face(x: number, z: number) {
    if (this.company.me) this.company.me.heading = Math.atan2(x - this.pos.x, z - this.pos.z);
  }
  /** Stand this far from something, wherever there is room, looking at it. */
  standBy(q: { x: number; z: number }, d: number) {
    for (let i = 0; i < 24; i++) {
      const a = 0.4 + (i % 2 ? 1 : -1) * i * 0.13, x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d, bx = q.x + Math.sin(a) * (d + 2.6), bz = q.z + Math.cos(a) * (d + 2.6);
      if (i < 23 && (shore(x, z) < 1 || !this.open(x, z, 0.5) || !this.open(bx, bz, 0.4))) continue;
      this.pos.set(x, heightAt(x, z), z);
      break;
    }
    this.vel.set(0, 0);
    this.turnTo(q.x, q.z);
  }

  remove(id: number) {
    this.save.trees = this.save.trees.filter((t) => t.id !== id);
    this.refresh();
    this.ev.change();
    this.store();
  }

  store() {
    // On a visit you still find things and make friends out beyond: that is yours, and kept.
    if (this.visiting) return writeSave(this.home, this.home.lastSeen);
    this.save.px = this.circle.home?.[0] ?? this.pos.x;
    this.save.pz = this.circle.home?.[1] ?? this.pos.z;
    this.save.yaw = this.yaw;
    if (this.wearDirty) {
      this.save.paths = this.packWear();
      this.wearDirty = false;
    }
    writeSave(this.save);
  }

  // ------------------------------------------------------------ memory walk
  startTour() {
    const list = story(this.save.trees);
    if (!list.length) return;
    this.leaveBoat();
    this.beyond.leave();
    if (Math.hypot(this.pos.x, this.pos.z) > 80) this.moveTo(0, 8, 0.3);
    this.ground();
    this.stand();
    // The whole story takes one day: first light at the first tree, evening at the last.
    this.tour = { list, i: 0, wait: 0, undo: this.env.mark() };
    this.fade = 1;
    this.env.waitFor(list[0].hour, true);
    this.env.fair();
    this.leg();
  }
  /** On to the next stop: its hour of the day, and its time of the year. */
  private leg() {
    const T = this.tour!, s = T.list[T.i], left = s.hour - this.env.hour;
    if (T.i && left > 0.05 && left < 12) this.env.waitFor(s.hour);
    this.env.pace = 0.12;
    this.env.recall(s.tree.planted);
    this.forest.setSeason(this.env.weights());
    this.ev.tour({ i: T.i, n: T.list.length, ...s });
  }
  stopTour() {
    if (!this.tour) return;
    const { undo, i, list } = this.tour;
    this.tour = null;
    this.fade = 0.9;
    undo();
    this.env.pace = 1;
    this.env.recall(null);
    this.forest.setSeason(this.env.weights());
    if (i >= list.length) this.ev.toast(ending(this.save.trees), true);
    this.ev.tour(null);
  }
  private guide(dt: number): { x: number; z: number } | null {
    const T = this.tour;
    if (!T) return null;
    const t = T.list[T.i].tree;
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
        const w = waterAt(this.pos.x, this.pos.z), rx = this.pos.x - w.x, rz = this.pos.z - w.z, l = Math.hypot(rx, rz) || 1;
        const side = Math.sign((rx * dz - rz * dx) || 1);
        vx += ((rx / l) * 1.4 - (rz / l) * side) * (2.5 - s);
        vz += ((rz / l) * 1.4 + (rx / l) * side) * (2.5 - s);
      }
      const l = Math.hypot(vx, vz) || 1;
      turn(Math.atan2(-vx, -vz), 0.02, 1);
      const sp = Math.min(1.25, 0.5 + (d - stop) * 0.5);
      return { x: (vx / l) * sp, z: (vz / l) * sp };
    }
    T.wait += dt;
    turn(Math.atan2(-dx, -dz), Math.min(0.45, Math.atan2(h * 0.55 - 1.6, d)), 1);
    if (T.wait > (t.note && !folded(t) ? 7 + t.note.length * 0.04 : 5.5)) {
      T.i++;
      T.wait = 0;
      if (T.i >= T.list.length) this.stopTour();
      else this.leg();
    }
    return { x: 0, z: 0 };
  }

  // ---------------------------------------------------------------- input
  setMove(x: number, y: number) {
    if (this.tour && Math.hypot(x, y) > 0.2) this.stopTour();
    if (Math.hypot(x, y) > 0.2) {
      if (this.seat && !this.asleep) this.stand();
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
    if (this.circle.on) return;
    // Out beyond your own land, the wide views are of wherever you are.
    const T = !this.film && Math.hypot(this.pos.x, this.pos.z) > 92 ? [] : this.save.trees;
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
    // Up on the watchtower you are high enough already.
    if (this.beyond.up && v !== 'eyes') v = 'follow';
    this.frameForest();
    // Distance at which the whole forest fits the narrower side of the screen.
    const half = Math.atan(Math.tan((this.camera.fov * Math.PI) / 360) * Math.min(1, this.camera.aspect));
    const fit = Math.min(118, this.reach / Math.tan(half));
    const [d, p, w] = { eyes: [0, 0.02, 0], follow: [BEHIND, -0.1, 0], side: [Math.min(74, fit * 0.85), -0.3, 1], sky: [Math.min(96, fit), -0.68, 1], top: [fit, -1.5, 1] }[v];
    this.distT = d;
    this.pitchT = p;
    this.wholeT = w;
    this.drift = false;
    if (w) this.stopTour();
    this.setZoom(1);
    this.name(v);
  }
  private name(v: View) {
    if (v === this.view) return;
    this.view = v;
    if (v === 'eyes' || v === 'follow') this.settle = v;
    this.ev.view(v);
  }
  /** Remember how the player likes to walk. */
  private set settle(v: 'eyes' | 'follow') {
    if (this.active && !this.placing && !this.choosing && !this.seat) this.home.settings.ground = v === 'eyes' ? 'eyes' : 'behind';
  }
  /** Pinch or wheel: one unbroken move from your own eyes up to the sky. */
  private pull(ratio: number) {
    if (this.photo && this.distT === 0) return this.setZoom(this.zoom / ratio);
    if (this.choosing) {
      this.distT = Math.min(4, Math.max(1.1, this.distT * ratio));
      return;
    }
    const was = this.distT;
    ratio **= 1.25;
    let d = (was + 1.6) * ratio - 1.6;
    if (was === 0 && ratio > 1) {
      this.pullOut *= ratio;
      if (this.pullOut < 1.12) return;
      d = BEHIND;
      this.pitchT = Math.min(this.pitchT, -0.1);
    }
    this.pullOut = 1;
    if (d < (d < was ? 2 : 1.4)) d = 0;
    this.distT = Math.min(this.beyond.up ? 1.75 : 125, d);
    // Rising also tips the view down, so you never end up staring at a hillside.
    if (d > was && d > 14) this.pitchT = Math.min(this.pitchT, -0.2 - Math.min(0.35, d / 200));
    if (d === 0) this.wholeT = 0;
    this.name(d === 0 ? 'eyes' : d < 14 ? 'follow' : this.pitchT < -1.2 ? 'top' : this.pitchT > -0.42 ? 'side' : 'sky');
  }
  private pullOut = 1;
  /** Trees close enough to hear. */
  private shade: TreeSave[] = [];
  private turnBy(dYaw: number, dPitch: number) {
    if (this.duo && Math.abs(dYaw) + Math.abs(dPitch) > 0.002) this.duo.free = true;
    this.yawT += dYaw;
    this.pitchT = this.distT > 0 ? Math.min(this.distT < 6 ? 0.55 : -0.03, Math.max(-1.53, this.pitchT + dPitch)) : Math.min(1.3, Math.max(-1.3, this.pitchT + dPitch));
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
    if (this.finds.list.some((f) => f.root.visible && Math.hypot(f.x - x, f.z - z) < r + 0.6)) return 'Something is lying in the grass here';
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
    this.ground();
    if (!keep) return;
    this.save.builds.push({ id: this.save.nextId++, kind: P.kind, x: P.x, z: P.z, rot: this.yaw + P.turn, made: Date.now() });
    buzz('soft');
    this.refresh();
    this.ev.change();
    this.store();
  }
  takeDown(id: number) {
    this.save.builds = this.save.builds.filter((b) => b.id !== id);
    this.refresh();
    this.ev.change();
    this.store();
  }
  /** What the player may build now, and why not. */
  shop() {
    return BUILDS.map((b) => {
      const have = this.save.builds.filter((q) => q.kind === b.kind).length;
      const max = Math.min(b.max, cap(b.kind, this.save.level));
      return { ...b, have, max, opens: opensAt(b.kind), locked: max === 0, full: have >= max };
    });
  }

  stand() {
    this.builds.breath = 1;
    if (this.strumming) this.strum(false);
    this.doings?.stop();
    this.sneaking = false;
    this.rested = 0;
    if (!this.seat) return;
    if (this.seat.out) [this.pos.x, this.pos.z] = this.seat.out;
    else if (this.seat.kind === 'bed') {
      const hut = this.builds.inside(this.seat.x, this.seat.z);
      if (hut) [this.pos.x, this.pos.z] = this.builds.spot(hut, 0.1, hut.save.kind === 'cabin' ? -0.7 : -0.2);
    }
    this.seat = null;
    this.asleep = 0;
    this.life.fireside = false;
    this.actionIn = 0;
    if (this.active) this.audio.rustle();
  }
  /** Sit (or lie) somewhere, with the camera to one side so you can see what you see. */
  rest(seat: Seat, side = 0.75) {
    if (this.dist > 14) this.ground();
    this.doings.stop();
    this.sneaking = false;
    this.seat = seat;
    this.vel.set(0, 0);
    const to = seat.face + Math.PI + (this.distT > 0 ? side : 0);
    this.yawT = this.yaw + Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw));
    this.pitchT = this.distT > 0 ? -0.12 : 0;
    this.audio.rustle();
  }
  /** Use something from your keepsakes. */
  use(id: FindId) {
    if (this.visiting && id !== 'spyglass' && id !== 'ukulele' && id !== 'lamp') return this.ev.toast('That one is for your own forest.');
    if (id === 'lamp') {
      this.carrying = !this.carrying;
      if (this.carrying) this.strum(false);
      this.audio.knock();
    } else if (id === 'compass') {
      this.seeking = !this.seeking;
      if (!this.seeking) this.ev.needle(null);
    } else if (id === 'tea') {
      if (Date.now() - this.save.tea < 600000) return this.ev.toast('The pot is still warm. Another in a little while.');
      this.save.tea = Date.now();
      this.stand();
      this.leaveBoat();
      const a = this.company.me?.heading ?? this.yaw + Math.PI, x = this.pos.x + Math.sin(a) * 0.75, z = this.pos.z + Math.cos(a) * 0.75, o = this.builds.prop('teaset');
      o.scale.multiplyScalar(0.62);
      o.position.set(x, this.builds.floorAt(x, z), z);
      o.rotation.y = a;
      this.scene.add(o);
      this.crouch = 7;
      this.audio.pour();
      for (const t of this.save.trees) t.growth = grow(t.growth, 3 * 3600);
      this.refresh();
      this.ev.toast('You stop for tea. The young trees lean in a little.');
      window.setTimeout(() => this.scene.remove(o), 9000);
    } else if (id === 'radio') {
      if (this.radio) this.unplug();
      else {
        this.leaveBoat();
        const a = (this.company.me?.heading ?? this.yaw + Math.PI) + 0.7, x = this.pos.x + Math.sin(a) * 0.8, z = this.pos.z + Math.cos(a) * 0.8, o = this.builds.prop('boombox');
        o.scale.multiplyScalar(0.62);
        o.position.set(x, this.builds.floorAt(x, z), z);
        o.rotation.y = a + Math.PI;
        this.scene.add(o);
        this.radio = { x, z, o };
        this.audio.knock();
      }
    } else if (id === 'ukulele') this.strum(!this.strumming);
    this.store();
    this.actionIn = 0;
  }
  private unplug() {
    if (this.radio) this.scene.remove(this.radio.o);
    this.radio = null;
  }
  private strum(on: boolean) {
    if (on === this.strumming) return;
    this.strumming = on;
    if (on) {
      this.carrying = false;
      this.audio.solo();
    }
    this.company.me?.hold('uke', on ? this.instrument() : null);
    this.actionIn = 0;
  }
  /** Sit on the ground, or lie back on it, wherever this is. */
  private recline(lie: boolean, x = this.pos.x, z = this.pos.z, face = this.company.me?.heading ?? this.yaw + Math.PI) {
    const hut = this.builds.inside(x, z);
    this.rest({ kind: lie ? 'lie' : 'ground', x, z, face, top: lie ? 0.05 : 0.03, out: this.seat?.out ?? [this.pos.x, this.pos.z] }, lie ? Math.PI + 0.5 : hut ? 2.5 : 0.75);
    this.pitchT = this.distT > 0 ? (lie ? -0.62 : hut ? -0.3 : -0.16) : lie ? 0.9 : 0;
    if (this.distT > 0) this.distT = Math.max(this.distT, 2.9);
    if (lie && !hut) this.ev.deed('stars');
  }
  act(id: ActionId) {
    if (id.startsWith('b:')) {
      this.beyond.act(id.slice(2));
      this.actionIn = 0;
      return;
    }
    if (this.doings.act(id)) {
      this.actionIn = 0;
      return;
    }
    if (id === 'slip') {
      const g = this.save.gifts.find((q) => (q.kind === 'line' || !q.seen) && Math.hypot(q.x - this.pos.x, q.z - this.pos.z) < 2.4);
      if (!g) return;
      this.turnTo(g.x, g.z);
      this.crouch = 2.4;
      this.audio.rustle();
      g.seen = true;
      this.ev.gift(g);
      this.store();
    } else if (id === 'claim') {
      const g = this.nearCairn();
      if (!g?.ready || this.visiting) return;
      this.save.glades.push(g.glade.id);
      this.audio.plantFeeling();
      buzz('good');
      this.refresh();
      this.ev.change();
      this.store();
      this.ev.toast(`${g.glade.name} is yours. Something has been lying here a long time. Look for a glint in the grass.`);
      // Kneel at the cairn while its flag goes up, seen from where you stand.
      this.crouch = 3.2;
      this.ground();
      const to = Math.atan2(this.pos.x - g.glade.cx, this.pos.z - g.glade.cz) + (this.distT > 0 ? 0.55 : 0);
      if (this.company.me) this.company.me.heading = Math.atan2(g.glade.cx - this.pos.x, g.glade.cz - this.pos.z);
      this.yawT = this.yaw + Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw));
      this.pitchT = this.distT > 0 ? 0.02 : 0.12;
    } else if (id === 'pick') {
      const f = this.finds.hidden(this.pos.x, this.pos.z, 2.4);
      if (!f) return;
      this.crouch = 2;
      if (this.company.me) this.company.me.heading = Math.atan2(f.x - this.pos.x, f.z - this.pos.z);
      this.save.finds.push(f.def.id);
      this.audio.found();
      buzz('good');
      this.refresh();
      this.store();
      this.ev.found(f.def);
    } else if (id === 'chest') {
      if (this.save.chest === dayKey()) return;
      this.save.chest = dayKey();
      this.save.seeds = Math.min(20, this.save.seeds + 3);
      this.save.lanterns = Math.min(30, this.save.lanterns + 1);
      this.crouch = 2;
      this.audio.knock();
      this.audio.found();
      this.store();
      this.ev.toast('Three old seeds and a sky lantern. Your next three trees will start half grown.');
    } else if (id === 'rock') {
      const f = this.finds.standing('rocker', this.pos.x, this.pos.z, 2.6);
      if (f) this.rest({ kind: 'rocker', x: f.x - 0.02, z: f.z, face: -Math.PI / 2, top: 0.42 });
    } else if (id === 'bench') {
      const b = this.builds.nearest(['bench'], this.pos.x, this.pos.z, 2.4);
      if (b) this.rest({ kind: 'bench', x: b.save.x, z: b.save.z, face: b.save.rot, top: 0.48 });
    } else if (id === 'stool' || id === 'sofa') {
      const h = this.builds.inside(this.pos.x, this.pos.z);
      if (!h) return;
      const cab = h.save.kind === 'cabin', [x, z] = cab ? this.builds.spot(h, 1.76, 0.3) : this.builds.spot(h, 0.2, -1), out = this.builds.spot(h, cab ? 0.95 : 0.2, cab ? 0.3 : -0.2);
      this.rest({ kind: cab ? 'sofa' : 'stool', x, z, face: h.save.rot + (cab ? -Math.PI / 2 : 0), top: cab ? 0.45 : 0.5, out }, cab ? 2.75 : 2.35);
    } else if (id === 'floor' || id === 'lie' || id === 'ground' || id === 'mat') {
      const h = this.builds.inside(this.pos.x, this.pos.z), m = this.builds.nearest(['mat'], this.pos.x, this.pos.z, 2.2), lie = id === 'lie';
      if (h) {
        const cab = h.save.kind === 'cabin', [x, z] = this.builds.spot(h, cab ? -0.72 : 0.05, cab ? 0.72 : 0.45);
        // Head on the cushion by the wall.
        this.recline(lie, x, z, h.save.rot + (lie ? Math.PI : cab ? 0.5 : 0));
      } else if (m) {
        const [x, z] = this.builds.spot(m, lie ? 0 : 0.1, lie ? -0.3 : 0.05);
        this.recline(lie, x, z, m.save.rot + (lie ? Math.PI : 0));
      } else this.recline(lie);
    } else if (id === 'tent') {
      const t = this.builds.nearest(['tent'], this.pos.x, this.pos.z, 3.6);
      if (!t) return;
      const [x, z] = this.builds.spot(t, 0, 0.12);
      this.fade = 0.6;
      this.pos.x = x;
      this.pos.z = z;
      this.rest({ kind: 'lie', x, z, face: t.save.rot - Math.PI / 2, top: 0.09, out: this.builds.spot(t, 0, 2.1) }, -Math.PI / 2 - 0.24);
      // Look in through the open front.
      if (this.distT > 0) this.distT = 2.7;
      this.pitchT = this.distT > 0 ? -0.36 : 0.7;
      this.ev.deed('stars');
    } else if (id === 'sneak' || id === 'upright') {
      this.sneaking = id === 'sneak';
      if (this.sneaking) {
        this.strum(false);
        this.ground();
        if (!this.home.met.includes('sneak')) {
          this.home.met.push('sneak');
          this.ev.toast('Come from behind while it grazes. When it looks up, stop and wait.');
        }
      }
    } else if (id === 'listen') {
      if (this.builds.inside(this.pos.x, this.pos.z)) this.indoors = true;
      else this.plugged = true;
      this.audio.knock();
    } else if (id === 'quiet') {
      this.plugged = false;
      this.indoors = false;
      this.unplug();
      this.strum(false);
      this.audio.knock();
    } else if (id === 'skip') this.audio.skip();
    else if (id === 'evePlant' || id === 'eveNight' || id === 'eveStay') this.evening.act(id);
    else if (id === 'circle') this.ev.ask('circle');
    else if (id === 'sit') {
      const f = this.builds.nearest(['fire'], this.pos.x, this.pos.z, 4.5);
      if (!f) return;
      // The nearest free log of the three round the fire.
      let best = 0, bd = 1e9;
      const taken = this.company.taken(f);
      LOGS.forEach((a, i) => {
        const x = f.save.x + Math.sin(a + f.save.rot) * 2.15, z = f.save.z + Math.cos(a + f.save.rot) * 2.15, d = Math.hypot(x - this.pos.x, z - this.pos.z) + (taken.includes(i) ? 99 : 0);
        if (d < bd) { bd = d; best = i; }
      });
      const k = LOGS[best] + f.save.rot, fire = new THREE.Vector3(f.save.x, heightAt(f.save.x, f.save.z), f.save.z);
      this.rest({ kind: 'log', x: f.save.x + Math.sin(k) * 2.2, z: f.save.z + Math.cos(k) * 2.2, face: k + Math.PI, top: 0.41, fire, log: best });
      this.life.animals.calm = { at: fire, sit: true };
      this.life.fireside = true;
      if (!this.evening.on) this.ev.toast(this.env.day > 0.5 ? 'Stay as long as you like. The animals are used to you here.' : 'Keep still. The animals come to the light.');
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
      this.ground();
      this.boat.aboard = true;
      this.fade = 0.75;
      this.vel.set(0, 0);
      this.yaw = this.yawT = this.boat.yaw + Math.PI;
      this.pitchT = -0.04;
      this.audio.knock();
      this.ev.deed('row');
    } else if (id === 'ashore') this.leaveBoat();
    else if (id === 'name') {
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
      if (this.asleep) return;
      if (this.seat?.kind === 'lie') {
        // Right where you lie, under the canvas or the stars.
        this.strum(false);
        this.doings.stop();
        this.asleep = 0.01;
        this.actionIn = 0;
        return;
      }
      const h = this.builds.inside(this.pos.x, this.pos.z);
      if (!h) return;
      const cab = h.save.kind === 'cabin', [x, z] = cab ? this.builds.spot(h, -1.05, -1.82) : this.builds.spot(h, 0, -1.45);
      this.fade = 0.8;
      this.strum(false);
      this.pos.x = x;
      this.pos.z = z;
      this.rest({ kind: 'bed', x, z, face: h.save.rot, top: 0.6 }, Math.PI + 0.35);
      this.pitchT = this.distT > 0 ? -0.72 : 0.5;
      this.asleep = 0.01;
    }
    this.actionIn = 0;
  }
  /** The night goes by: breath slows, the window turns, and then it is morning. */
  /** You have slept, and it is morning. */
  onWake: () => void = () => {};
  private dream(dt: number) {
    if (!this.asleep || (this.seat?.kind !== 'bed' && this.seat?.kind !== 'lie')) return;
    const was = this.asleep;
    this.asleep += dt;
    if (Math.floor(was / 2.6) !== Math.floor(this.asleep / 2.6)) this.audio.snooze(false);
    if (Math.floor(was / 2.6 + 0.5) !== Math.floor(this.asleep / 2.6 + 0.5)) this.audio.snooze(true);
    if (this.asleep > 8.5) this.fade = Math.min(1, this.fade + dt * 1.6 * this.fade + dt * 1.1);
    if (this.asleep < 10.5) return;
    this.fade = 1;
    this.env.waitFor(6.9, true);
    this.indoors = false;
    this.stand();
    this.pitchT = this.distT > 0 ? -0.1 : 0;
    this.company.me?.act('stretch');
    this.refresh();
    this.ev.toast('Morning. The first light is already in the trees.');
    this.onWake();
    this.ev.deed('sleep');
  }
  /** The nearest animal in front of you that is settled enough to notice you. */
  closest(max: number): Animal | null {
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
    this.ground();
    this.pitchT = this.distT > 0 ? 0.2 : 0.12;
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
    this.beyond.leave();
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

  /** Time spent here counts; so does what you do with it. */
  private settleIn(dt: number) {
    this.save.lived += dt;
    this.riseIn -= dt;
    if (this.riseIn <= 0) {
      this.riseIn = 1;
      if (!this.photo && !this.placing && rise(this.save, this.grown)) {
        this.save.lanterns = Math.min(30, this.save.lanterns + 1);
        this.audio.found();
        buzz('good');
        this.ev.rise();
        this.ev.change();
        this.store();
      }
    }
    const f = this.finds.hidden(this.pos.x, this.pos.z, 13);
    if (f && (this.glintIn -= dt) <= 0) {
      const near = 1 - Math.hypot(f.x - this.pos.x, f.z - this.pos.z) / 13;
      this.audio.glint(near);
      this.glintIn = 1.1 + (1 - near) * 2.6;
    }
  }
  private follow(dt: number) {
    const led = this.seeking || !!this.doings.errand || !!this.beyond.lead() || !!this.evening.lead() || !!this.unseen;
    if (led && (this.needleIn -= dt) <= 0) {
      this.needleIn = 0.1;
      this.lead();
    } else if (!led && this.led) this.ev.needle(null);
    this.led = led;
  }
  /** Small things noticed a few times a second: today's wishes. */
  private notice() {
    if (this.visiting || !this.active || this.photo || this.film || this.choosing) return;
    const h = this.env.hour, out = !this.builds.inside(this.pos.x, this.pos.z), D = this.ev.deed;
    if ((h > 4.9 && h < 7.8) || (h > 16.8 && h < 20)) if (shore(this.pos.x, this.pos.z) < 3) D('water');
    if (Math.hypot(this.pos.x - HILL.x, this.pos.z - HILL.z) < 7) D('lookout');
    if (this.aerial > 0.8) D('above');
    if (out && this.env.day < 0.25) D('night');
    if (out && h > 5.6 && h < 7.4) D('sunrise');
    if (this.paces > 300) D('walk');
    if (!this.save.glades.includes(gladeAt(this.pos.x, this.pos.z).id)) D('far');
  }
  private led = false;
  private nearCairn() {
    return this.glades.find((g) => Math.hypot(g.glade.cx - this.pos.x, g.glade.cz - this.pos.z) < 3.4);
  }
  /** What can be done here: open things first, then the next one to look forward to. */
  private nextAction(): Action[] {
    const all = this.offers().map((a) => ({ ...a, shut: closed(a.id, this.save) }));
    const soon = all.filter((a) => a.shut);
    return soon.length ? [...all.filter((a) => !a.shut), soon[0]] : all;
  }
  private offers(): Action[] {
    this.meant = null;
    if (this.active && !this.choosing && !this.photo && !this.visiting && !this.asleep) {
      const e = this.ritual.on ? [] : this.evening.offers();
      if (e) return e;
    }
    if (!this.active || this.tour || this.placing || this.photo || this.film || this.choosing || this.asleep || this.circle.on) return [];
    const wish: Action[] = this.wonders.wishFor > 0 && this.dist < 14 ? [{ id: 'wish', label: 'Make a wish' }] : [];
    if (this.boat.aboard) return [...wish, { id: 'ashore', label: 'Step ashore' }];
    const tunes: Action[] = this.audio.playing && !this.strumming ? [{ id: 'skip', label: 'Another tune' }] : [], up: Action = { id: 'stand', label: 'Stand up' };
    if (this.seat && this.env.waiting) return [up];
    if (this.seat?.kind === 'log') return this.doings.byFire(tunes);
    if (this.doings.talk) return this.doings.withPerson();
    const dark = this.env.day < 0.5 || this.env.hour > 17, hut = this.builds.inside(this.pos.x, this.pos.z), music: Action[] = hut ? [this.indoors ? { id: 'quiet', label: 'Turn it off' } : { id: 'listen', label: 'Play music' }] : [];
    if (this.seat?.kind === 'lie') return [dark ? { id: 'rest', label: 'Sleep till morning' } : { id: 'night', label: 'Wait for the stars' }, ...music, up];
    if (this.seat?.kind === 'ground') return [{ id: 'lie', label: 'Lie back' }, { id: 'mug', label: 'Hot drink' }, ...music, up];
    if (this.seat && hut) return [...(this.indoors ? tunes : []), { id: 'mug', label: 'Hot drink' }, ...music, up];
    if (this.seat) return [up, { id: 'mug', label: 'Hot drink' }, ...tunes];
    if (this.beyond.engaged) return this.beyond.offers();
    if (this.strumming) return [{ id: 'quiet', label: 'Stop playing' }];
    if (wish.length) return wish;
    const g = this.visiting ? undefined : this.nearCairn();
    if (g?.ready) return [{ id: 'claim', label: `Claim ${g.glade.name}` }];
    if (!this.visiting && this.finds.hidden(this.pos.x, this.pos.z, 2.2)) return [{ id: 'pick', label: 'See what this is' }];
    if (this.sneaking) {
      const a = this.closest(3.4);
      if (a?.kin && !this.doings.busyFeeding) this.meant = a;
      return [...(a?.kin && !this.doings.busyFeeding ? [{ id: 'apple' as const, label: 'Offer an apple' }] : []), { id: 'upright', label: 'Walk normally' }];
    }
    const met = this.dist < 14 ? [...this.doings.toGather(), ...this.doings.withPerson()] : [];
    if (met.length) return met.slice(0, 3);
    const out = this.dist < 14 && this.doings.idle ? this.beyond.offers() : [];
    if (out.length) return out;
    if (this.builds.nearest(['fire'], this.pos.x, this.pos.z, 3.6)) return [{ id: 'sit', label: 'Sit by the fire' }, { id: 'circle', label: this.visiting && this.friends.some((f) => f.ring) ? 'Join the circle' : 'Breathe together' }];
    if (this.boat.near(this.pos.x, this.pos.z)) return [{ id: 'board', label: 'Take the boat out' }];
    if (!this.visiting && this.dist < 9 && !this.doings.busyFeeding) {
      const a = this.closest(16);
      if (a?.kin && !a.leaving) {
        const d = Math.hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z), near = d < 7, o: Action[] = [];
        if (near && a.kin.trust >= 2 && !a.kin.name) o.push({ id: 'name', label: 'Give it a name' });
        if (d < 8.5 && (Date.now() - a.kin.fed > 120000 || !a.kin.fed)) o.push({ id: 'apple', label: a.kin.name ? `Offer ${a.kin.name} an apple` : `Offer the ${a.kind} an apple` });
        if (d < 3 && a.kin.trust >= 3) o.push({ id: 'stroke', label: 'Stroke it' });
        if (a.follow) o.push({ id: 'part', label: 'Part ways' });
        else if (near && a.kin.trust >= 4) o.push({ id: 'follow', label: 'Walk together' });
        if (a.kin.trust < 4 && !a.follow && this.company.me) o.push({ id: 'sneak', label: 'Creep closer' });
        if (o.length) {
          this.meant = a;
          return o.slice(0, 3);
        }
      }
    }
    if (hut) return [{ id: 'sofa', label: hut.save.kind === 'cabin' ? 'Sit on the sofa' : 'Sit on the bed' }, { id: 'floor', label: 'Sit on the floor' }, dark ? { id: 'rest', label: 'Sleep till morning' } : { id: 'lie', label: 'Lie on the floor' }, ...music];
    if (this.builds.nearest(['tent'], this.pos.x, this.pos.z, 2.9)) return [{ id: 'tent', label: 'Lie down in the tent' }];
    if (this.builds.nearest(['mat'], this.pos.x, this.pos.z, 1.8)) return [{ id: 'mat', label: 'Sit on the blanket' }, { id: 'lie', label: 'Lie back' }];
    if (!this.visiting && this.finds.standing('chest', this.pos.x, this.pos.z, 2) && this.save.chest !== dayKey()) return [{ id: 'chest', label: 'Look inside' }];
    if (!this.visiting && this.finds.standing('rocker', this.pos.x, this.pos.z, 2)) return [{ id: 'rock', label: 'Sit and rock' }];
    const slip = this.save.gifts.find((q) => (q.kind === 'line' || !q.seen) && Math.hypot(q.x - this.pos.x, q.z - this.pos.z) < 2);
    if (slip) return [{ id: 'slip', label: slip.kind === 'line' ? 'Read the slip of paper' : `See who left the ${slip.kind}` }];
    if (this.radio && Math.hypot(this.radio.x - this.pos.x, this.radio.z - this.pos.z) < 2.2) return [...tunes, { id: 'quiet', label: 'Pack up the radio' }];
    if (this.builds.nearest(['bench'], this.pos.x, this.pos.z, 1.7)) return [{ id: 'bench', label: 'Sit down' }];
    if (this.dist > 14 || !this.doings.idle) return [];
    const plants = this.visiting ? [] : this.doings.withPlants();
    if (plants.length) return plants;
    // Stand still for a moment, and you may as well sit.
    if (this.rested < 2.6 || !this.company.me || shore(this.pos.x, this.pos.z) < 0.6 || this.deckAt(this.pos.x, this.pos.z) !== null) return [];
    const phones: Action[] = this.home.wear.head !== 'phones' ? [] : this.plugged ? [...tunes, { id: 'quiet', label: 'Stop the music' }] : [{ id: 'listen', label: 'Put some music on' }];
    return [{ id: 'ground', label: 'Sit down here' }, { id: 'lie', label: 'Lie back' }, ...phones].slice(0, 4) as Action[];
  }

  // --------------------------------------------------------- how it feels here
  /** The feelings planted round you colour the light, thicken or clear the mist, and choose the birds and the music. */
  private sense(dt: number) {
    if ((this.feelIn -= dt) <= 0) {
      this.feelIn = 0.5;
      const f = feel(this.save.trees, this.pos.x, this.pos.z), p = pairAt(f);
      this.mood = airOf(f);
      this.audio.setPlace(f);
      this.pairFor = p && p === this.pair ? this.pairFor + 0.5 : 0;
      this.pair = p;
      const quiet = this.active && !this.visiting && !this.tour && !this.film && !this.photo && !this.choosing && !this.evening.on && !this.evening.showing && !this.ritual.on && this.dist < 14 && !this.seat && this.doings.idle;
      if (p && quiet && this.pairFor > 5 && !this.home.met.includes(`pair-${p.of.join('-')}`)) {
        this.home.met.push(`pair-${p.of.join('-')}`);
        this.ev.blend(p);
      }
    }
    const a = this.env.air, k = Math.min(1, dt * 0.45), m = this.mood;
    for (let i = 0; i < 3; i++) a.light[i] += (m.light[i] - a.light[i]) * k;
    a.mist += (m.mist - a.mist) * k;
    a.wind += (m.wind - a.wind) * k;
  }
  private mood = airOf(feel([], 0, 0));

  // -------------------------------------------------------- what strangers leave
  /** The lanterns and benches among the gifts, as things that can stand. */
  private given(): BuildSave[] {
    return this.save.gifts.filter((g) => g.kind !== 'line').map((g, i) => {
      let b = this.left.get(g.id);
      if (!b || b.x !== g.x) this.left.set(g.id, (b = { id: -5000 - this.left.size - i, kind: g.kind as BuildKind, x: g.x, z: g.z, rot: (g.at % 628) / 100, made: 0 }));
      return b;
    });
  }
  private get unseen(): Gift | null {
    return this.visiting ? null : (this.home.gifts.find((g) => !g.seen) ?? null);
  }
  /** A flat stone, with a slip of paper under it. */
  private noticeSlips() {
    const now = this.save.gifts.filter((g) => g.kind === 'line');
    for (const [id, o] of this.slips) if (!now.some((g) => g.id === id)) {
      this.scene.remove(o);
      this.slips.delete(id);
    }
    for (const g of now) {
      let o = this.slips.get(g.id);
      if (!o) {
        o = new THREE.Group();
        const slab = new THREE.SphereGeometry(1, 22, 14), p = slab.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.09 * Math.sin(x * 4 + z * 3) + 0.05 * Math.sin(z * 9 - x * 5);
          p.setXYZ(i, x * 0.15 * k, Math.sign(y) * Math.abs(y) ** 0.6 * 0.034 + 0.03, z * 0.105 * k);
        }
        slab.computeVertexNormals();
        const rock = new THREE.Mesh(slab, natural(new THREE.MeshLambertMaterial({ color: 0x8b877c }), { key: 'slab', color: 'diffuseColor.rgb *= .6 + .7 * nNoise(vWP.xz * 38.) * nNoise(vWP.xz * 9. + 3.) + .2 * nNoise(vWP.xz * 120.);' }));
        const leaf = new THREE.PlaneGeometry(0.3, 0.2, 10, 1).rotateX(-Math.PI / 2), q = leaf.attributes.position;
        for (let i = 0; i < q.count; i++) q.setY(i, 0.012 + Math.max(0, Math.abs(q.getX(i)) - 0.09) ** 1.3 * 0.55);
        leaf.computeVertexNormals();
        const paper = new THREE.Mesh(leaf, natural(new THREE.MeshLambertMaterial({ color: 0xe9dfc6, side: THREE.DoubleSide }), { key: 'mug' }));
        paper.rotation.y = 0.35;
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffd98a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0.55 }));
        halo.position.y = 0.16;
        halo.scale.setScalar(0.6);
        halo.layers.set(1);
        rock.castShadow = paper.receiveShadow = true;
        o.add(paper, rock, halo);
        o.position.set(g.x, heightAt(g.x, g.z) + 0.03, g.z);
        o.rotation.y = (g.at % 628) / 100;
        this.scene.add(o);
        this.slips.set(g.id, o);
      }
      o.children[2].visible = !g.seen;
    }
  }
  /** Leave something in the forest you are visiting. Null if there is no room just here. */
  leave(kind: GiftKind, line: number): Left | null {
    const to = this.visiting;
    if (!to) return null;
    for (const d of [1.7, 2.4, 3.2]) for (const k of [0, 0.4, -0.4, 0.9, -0.9, 1.6, -1.6]) {
      const x = Math.round((this.pos.x - Math.sin(this.yaw + k) * d) * 10) / 10, z = Math.round((this.pos.z - Math.cos(this.yaw + k) * d) * 10) / 10;
      if (Math.hypot(x, z) > GARDEN_RADIUS || shore(x, z) < 1.2 || !this.open(x, z, kind === 'bench' ? 1 : 0.6) || this.save.gifts.some((g) => Math.hypot(g.x - x, g.z - z) < 1.6)) continue;
      const at = Date.now();
      this.save.gifts.push({ id: `mine:${at}`, kind, line, x, z, at, seen: true });
      this.turnTo(x, z);
      this.crouch = 3;
      this.audio.plantFeeling();
      buzz('good');
      this.refresh();
      return { to: to.uid ?? '', kind, line, x, z, at, thanked: false };
    }
    this.ev.toast('There is no room just here. Walk to a clearer spot.', true);
    return null;
  }
  /** Something has come for you. It goes where it was left, or as near as your trees allow. */
  receive(g: Omit<Gift, 'seen'>) {
    const s = this.home;
    let { x, z } = g;
    for (let i = 0; i < 60; i++) {
      const X = g.x + Math.cos(i * 2.4) * Math.sqrt(i) * 0.7, Z = g.z + Math.sin(i * 2.4) * Math.sqrt(i) * 0.7;
      if (Math.hypot(X, Z) > GARDEN_RADIUS || shore(X, Z) < 1.2 || s.trees.some((t) => Math.hypot(t.x - X, t.z - Z) < 1.7) || s.gifts.some((q) => Math.hypot(q.x - X, q.z - Z) < 1.4) || !this.open(X, Z, 0.7)) continue;
      x = X;
      z = Z;
      break;
    }
    s.gifts.push({ ...g, line: Math.min(LINES.length - 1, g.line), x, z, seen: false });
    s.had.push(g.id);
    if (!this.visiting) this.refresh();
    this.store();
  }
  /** Take away something that was left here. */
  clearGift(id: string) {
    const s = this.home, i = s.gifts.findIndex((g) => g.id === id);
    if (i < 0) return;
    if (!s.had.includes(id)) s.had.push(id);
    s.gifts.splice(i, 1);
    this.refresh();
    this.store();
  }

  // -------------------------------------------------------------- visiting
  /** Walk in someone else's forest, or come home with null. */
  async visit(to: World['visiting']) {
    this.fade = 1;
    this.stopTour();
    this.stopFilm();
    this.finishBuild(false);
    this.stand();
    this.leaveBoat();
    this.beyond.leave();
    this.boat.home();
    this.doings.clear();
    this.unplug();
    this.company.part();
    this.indoors = false;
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
    this.ground();
    this.place(0);
    this.ev.change();
  }
  /** The visited friend changed something: show it without moving anyone. */
  renew(grove: Grove) {
    if (!this.visiting) return;
    this.visiting.grove = grove;
    this.save = { ...asSave(grove, this.home), gifts: this.save.gifts };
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
    // From high up, you are a lantern drifting along the path.
    this.me.visible = this.dist > (this.company.me ? 15 : 1.6) && !this.photo && !this.film && !this.boat.aboard;
    bob(this.me, this.pos.x, this.pos.z, 0);
    this.me.scale.setScalar(1 + Math.max(0, this.dist - 12) * 0.022);
    const seen = new Set<string>(), whole = this.company.visitors(dt, this.friends, this.around(), this.circle);
    for (const f of this.circle.on ? [] : this.friends) {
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
      const p = whole.has(f.peer);
      l.root.children[0].visible = !p || this.dist > 15;
      l.root.children[1].visible = l.root.children[0].visible || l.glow > 0.02;
      if (p) l.root.position.y += 0.75;
      l.root.children[1].scale.setScalar(1.7 + l.glow * 2.4);
      l.root.scale.setScalar(this.me.scale.x);
    }
    for (const [id, l] of this.lanterns) if (!seen.has(id)) {
      this.scene.remove(l.root);
      this.lanterns.delete(id);
    }
  }
  /** Planks underfoot: your jetty, or whatever stands out beyond. */
  private deckAt(x: number, z: number, mine = false) {
    return this.boat.deckAt(x, z) ?? this.beyond.deckAt(x, z, mine);
  }
  get clock() {
    return this.time;
  }
  get moving() {
    return this.vel.length() > 0.35;
  }
  /** Be somewhere else, after a blink. */
  moveTo(x: number, z: number, yaw: number) {
    this.fade = 0.95;
    this.pos.set(x, 0, z);
    this.vel.set(0, 0);
    this.yaw = this.yawT = yaw;
    this.pos.y = Math.max(heightAt(x, z), this.deckAt(x, z, true) ?? -9);
    if (this.company.me) this.company.me.heading = yaw + Math.PI;
  }
  /** Walk the whole way in one breath: to a place you know, or home. */
  async travel(to: Place | null) {
    this.stopTour();
    this.stand();
    this.leaveBoat();
    this.beyond.leave();
    const [x, z] = to ? gate(to) : [0, 6];
    await this.goTo(x, z, to ? Math.atan2(x - to.x, z - to.z) : 0.55);
  }
  /** Be somewhere else, with the forest there already grown. */
  async goTo(x: number, z: number, yaw: number) {
    this.stand();
    this.leaveBoat();
    this.beyond.leave();
    this.moveTo(x, z, yaw);
    this.fade = 1;
    this.forest.instant = true;
    this.refresh();
    await this.forest.preload(this.save.trees, this.pos);
    this.refresh();
    this.forest.instant = false;
    this.ground();
    this.store();
  }
  /** Draw back so the whole circle is in the picture. */
  gather(at: { x: number; z: number }, yaw: number) {
    const tall = this.camera.aspect < 1;
    this.centre.set(at.x, heightAt(at.x, at.z) + (tall ? 0.1 : 0.7), at.z);
    this.wholeT = this.whole = 1;
    this.dist = this.distT = tall ? 10.2 : 7.8;
    this.pitch = this.pitchT = tall ? -0.21 : -0.17;
    this.yaw = this.yawT = yaw;
    this.drift = false;
    this.fade = 1;
  }
  disperse() {
    this.wholeT = 0;
    this.distT = BEHIND;
    this.pitchT = -0.1;
  }
  around() {
    return { floor: (x: number, z: number) => Math.max(this.builds.floorAt(x, z), this.deckAt(x, z) ?? -9), blocks: this.solid, me: this.pos, cam: this.camera.position, night: 1 - this.env.day };
  }
  /** You, in the world: where you stand or sit, what you look at, what you hold. */
  private embody(dt: number) {
    const p = this.company.me, S = this.seat, still = this.home.settings.motion === 'calm';
    this.builds.carry = null;
    if (!p) return;
    const v = this.vel.length(), aboard = this.boat.aboard, seen = Math.min(this.dist, this.clip);
    p.root.visible = (seen > 0.75 || this.ritual.near > 0.5) && this.dist < 60 && !this.film;
    let y = this.pos.y, x = this.pos.x, z = this.pos.z;
    this.crouch = v > 0.4 ? 0 : Math.max(0, this.crouch - dt);
    p.pose = aboard ? 'sit' : S ? (S.kind === 'bed' || S.kind === 'lie' ? 'sleep' : S.kind === 'ground' ? 'floor' : 'sit') : this.crouch > 0.5 ? 'crouch' : 'stand';
    p.flow = null;
    p.lean = S?.kind === 'sofa' ? 1 : S?.kind === 'bench' ? 0.45 : 0;
    p.dozing = this.asleep > 0 || S?.kind === 'bed';
    p.low = this.sneaking ? 1 : 0;
    p.unseen = this.ritual.near > 0.35;
    p.stoop = this.ritual.on && this.crouch > 0.5 ? 1 : 0;
    const D = this.doings;
    let face = p.heading;
    if (this.choosing) face = this.chosen;
    else if (aboard) {
      face = this.boat.yaw;
      y = this.boat.root.position.y + 0.055;
      p.top = 0.235;
    } else if (S) {
      face = S.face;
      p.top = S.top;
    } else if (v > 0.12) face = Math.atan2(this.vel.x, this.vel.y);
    this.leaned = S?.kind === 'rocker' ? Math.sin(this.time * 1.5) * (still ? 0.02 : 0.085) : 0;
    p.tilt = S?.kind === 'rocker' ? 0.12 + this.leaned : 0;
    const f = this.finds.list.find((q) => q.def.id === 'rocker');
    if (f) f.root.rotation.z = -this.leaned;
    if (S?.kind === 'swing') p.tilt = this.beyond.sway(this.hand) * 0.8;
    p.heading += Math.atan2(Math.sin(face - p.heading), Math.cos(face - p.heading)) * (dt === 0 || aboard ? 1 : Math.min(1, dt * (S ? 4 : 9)));
    p.hands = aboard ? this.boat.grips() : S?.kind === 'swing' ? this.beyond.ropes() : this.ritual.on ? this.ritual.hands : D.hands;
    if (this.carrying !== this.lampHeld) {
      this.lampHeld = this.carrying;
      const o = this.builds.prop('oillamp');
      o.scale.multiplyScalar(FIND.lamp.scale);
      const g = new THREE.Group();
      g.add(o);
      p.hold('lamp', this.carrying ? g : null);
    }
    // Look at the camera for a picture, at the fire when sitting by it, at an animal close by, or simply ahead.
    const c = this.camera.position, facing = Math.cos(Math.atan2(c.x - x, c.z - z) - p.heading);
    FILL.value += ((this.choosing ? 1 : this.photo ? 0.8 : 0.35 + (1 - this.env.day) * 0.75) - FILL.value) * (dt ? Math.min(1, dt * 4) : 1);
    p.smile = this.choosing ? 0.55 : this.photo && facing > 0.3 ? 0.7 : S ? 0.42 : this.ritual.on || this.evening.on || this.evening.showing ? 0.5 : 0.26;
    if (this.choosing || (this.photo && facing > 0.2)) {
      p.gaze = c;
      p.attend();
    } else if (this.ritual.on) p.gaze = this.gazeAt.copy(this.ritual.at);
    else if (D.gaze) p.gaze = this.gazeAt.copy(D.gaze);
    else if (S?.fire) p.gaze = this.gazeAt.copy(S.fire).setY(S.fire.y + 0.7);
    else {
      let best: Animal | null = null, bd = 9;
      for (const a of this.life.animals.herd) {
        const d = Math.hypot(a.pos.x - x, a.pos.z - z);
        if (d < bd) { bd = d; best = a; }
      }
      if (best) p.gaze = this.gazeAt.copy(best.pos).setY(best.pos.y + 0.8);
      else p.gaze = S || this.dist < 0.1 ? null : this.gazeAt.set(x - Math.sin(this.yaw) * 9, y + 1.5 + this.pitch * 4, z - Math.cos(this.yaw) * 9);
    }
    const rests = !!S && S.kind !== 'swing' && !aboard;
    p.sole = rests ? this.foot : null;
    if (this.circle.on) {
      this.circle.hold(p, this.circle.t, 0);
      p.gaze = null;
    }
    if (S?.kind === 'log' && S.fire) this.seatY += (heightAt(S.fire.x, S.fire.z) - this.pos.y - this.seatY) * (dt ? Math.min(1, dt * 5) : 1);
    else this.seatY += -this.seatY * (dt ? Math.min(1, dt * 8) : 1);
    p.root.position.set(x, y + this.seatY, z);
    if (S?.kind === 'swing') {
      this.beyond.sway(this.hand);
      p.root.position.add(this.hand);
    }
    p.update(dt, aboard || S ? 0 : v);
    if (this.ritual.lit) this.builds.carry = this.ritual.flame;
    else if (this.carrying) this.builds.carry = this.hand.set(-0.27, 1, 0.45).applyAxisAngle(this.upY, p.heading).add(p.root.position);
  }
  /** Music in your headphones, wherever you walk. */
  private plugged = false;
  private lampHeld = false;
  private hand = new THREE.Vector3();
  private upY = new THREE.Vector3(0, 1, 0);
  private gazeAt = new THREE.Vector3();
  private get chosen() {
    return Math.atan2(U.uSunDir.value.x, U.uSunDir.value.z) + 0.75;
  }
  /** Music: by any fire, in a hut when asked for, from the radio, or from your own hands. */
  private tunes(): number {
    const R = this.radio, d = R ? Math.hypot(R.x - this.pos.x, R.z - this.pos.z) : 99, hut = this.indoors && !!this.builds.inside(this.pos.x, this.pos.z);
    if (this.indoors && !hut) this.indoors = false;
    const fire = Math.min(1, this.builds.fireNear * 2.2), box = hut ? 1 : Math.max(0, 1 - Math.max(0, d - 2) / 16);
    const own = this.plugged && this.home.wear.head === 'phones' ? 0.75 : 0, near = this.strumming ? 1 : Math.max(fire, box, own);
    this.audio.music(this.active && !this.choosing && near > 0.04, !this.strumming && Math.max(box, own) > fire);
    return near * (0.55 + 0.45 * (1 - Math.min(1, Math.max(0, this.dist - 8) / 40)));
  }
  /** What the compass leads to: something hidden, a cairn that is ready, or whoever is about. */
  private lead() {
    // With the compass out, it is the compass you follow, unless you asked for a place.
    const e = this.evening.lead() ?? this.doings.lead() ?? (this.seeking && !this.beyond.goal ? null : (this.beyond.lead() ?? (this.unseen ? { x: this.unseen.x, z: this.unseen.z, n: 'Something was left for you' } : null)));
    if (e) {
      const dx = e.x - this.pos.x, dz = e.z - this.pos.z;
      return this.ev.needle({ angle: this.yaw - Math.atan2(-dx, -dz), text: `${e.n} · ${Math.max(1, Math.round(Math.hypot(dx, dz) / 0.75))} paces` });
    }
    const P = this.pos, f = this.finds.hidden(P.x, P.z), g = this.glades.find((q) => q.ready), a = this.life.animals.herd.filter((q) => !q.gone).sort((p, q) => p.pos.distanceTo(P) - q.pos.distanceTo(P))[0];
    const t = f ? { x: f.x, z: f.z, n: 'Something hidden' } : g ? { x: g.glade.cx, z: g.glade.cz, n: `${g.glade.name} is ready` } : a ? { x: a.pos.x, z: a.pos.z, n: a.kin?.name || { deer: 'A deer', stag: 'The stag', fox: 'The fox' }[a.kind] } : null;
    if (!t) return this.ev.needle({ angle: 0, text: 'Nothing waiting just now' });
    const dx = t.x - P.x, dz = t.z - P.z, angle = this.yaw - Math.atan2(-dx, -dz);
    this.ev.needle({ angle, text: `${t.n} · ${Math.max(1, Math.round(Math.hypot(dx, dz) / 0.75))} paces` });
  }
  /** A friend waved: their lantern flares. */
  flare(peer: string) {
    const l = this.lanterns.get(peer);
    if (l) l.glow = 1;
    this.audio.deliver(2);
  }
  /** What an animal makes of you just now. */
  private mind(a: Animal) {
    if (this.sneaking) return a.alert < 0.2 ? 'has not noticed you' : a.alert < 0.55 ? 'is listening' : 'has seen something. Stop';
    return stage(a.kin?.trust ?? 0).toLowerCase();
  }
  /** Somebody else's words never cover your own head: they go above it, or else to one side. */
  private clearOf(x: number, y: number, half: number, tall: number, w: number, h: number): [number, number] {
    const me = this.company.me;
    if (!me || this.dist < 0.9 || !me.root.visible) return [x, y];
    me.head.getWorldPosition(this.v).y += 0.1;
    this.v.project(this.camera);
    if (this.v.z > 1) return [x, y];
    const X = (this.v.x * 0.5 + 0.5) * w, Y = (0.5 - this.v.y * 0.5) * h, r = Math.min(70, (0.17 * h) / (Math.max(1, this.dist) * 2 * Math.tan((this.camera.fov * Math.PI) / 360)) + 8);
    if (Math.abs(X - x) > half + r || y < Y - r || y - tall > Y + r) return [x, y];
    if (Y - r - tall > 62) return [x, Y - r];
    const side = X > w / 2 ? X - r - half : X + r + half;
    return side - half > 6 && side + half < w - 6 ? [side, y] : [x, Math.min(h * 0.72, Y + r + tall)];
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
      out.push({ id, x: Math.min(w - half - 6, Math.max(half + 6, X)), y: Y, text, sub, kind, alpha, ...(kind === 'kin' && this.sneaking && id !== 'x' ? { fill: this.closest(15)?.alert ?? 0 } : {}) });
    };
    if (!this.photo && !this.film && this.active) {
      for (const l of this.doings.lines) {
        // Words stay on screen even when the speaker is beside you, out of view.
        l.p.head.getWorldPosition(this.v).y += 0.3;
        this.v.project(this.camera);
        const back = this.v.z > 1, half = Math.min(128, w * 0.36), mine = l.p === this.company.me, X = Math.min(w - half - 12, Math.max(half + 12, (back ? (this.v.x > 0 ? 0.1 : 0.9) : this.v.x * 0.5 + 0.5) * w)), Y = Math.min(h * 0.62, Math.max(168, back ? h * 0.42 : (0.5 - this.v.y * 0.5) * h));
        const tall = 38 + Math.ceil(l.text.length / 27) * 21, at = back ? 0 : (this.v.x * 0.5 + 0.5) * w;
        let [x, y] = mine ? [X, Y] : this.clearOf(X, Y, half, tall, w, h);
        // Held sideways there is no room above a head, so the words go beside it, away from you.
        if (!back && h < 480 && (0.5 - this.v.y * 0.5) * h < 160) {
          const you = this.company.me && !mine ? (this.company.me.root.getWorldPosition(this.v).project(this.camera).x * 0.5 + 0.5) * w : at > w / 2 ? 0 : w, side = you > at ? -1 : 1;
          x = Math.min(w - half - 12, Math.max(half + 12, at + side * (half + 34)));
          y = Math.max(tall + 118, Math.min(h * 0.62, y));
        }
        out.push({ id: `say${l.p.root.id}`, x, y, text: l.text, sub: mine ? '' : l.p.def.name, kind: 'say', alpha: Math.min(1, l.left / 0.5) });
      }
      const wary = this.dist < 14 && !this.visiting ? this.closest(this.sneaking ? 15 : 8) : null;
      if (wary && !wary.kin?.name) at('wary', wary.pos.x, wary.pos.y + { deer: 1.62, stag: 2.4, fox: 0.85 }[wary.kind], wary.pos.z, { deer: 'Wild deer', stag: 'Wild stag', fox: 'Wild fox' }[wary.kind], this.mind(wary), 'kin', 1);
      const guest = this.company.wanderer;
      if (guest && this.dist < 14 && !this.doings.lines.some((l) => l.p === guest.p)) {
        const d = Math.hypot(guest.x - this.pos.x, guest.z - this.pos.z);
        if (d < 12) at('guest', guest.x, guest.p.root.position.y + 1.92, guest.z, guest.p.def.name, '', 'friend', Math.min(1, (12 - d) / 3));
      }
      if (this.dist < 14 && !this.seat) for (const l of this.beyond.locals) if (l.p?.root.visible && !this.doings.lines.some((q) => q.p === l.p)) {
        const d = Math.hypot(l.f.x - this.pos.x, l.f.z - this.pos.z);
        if (d < 12) at('guest' + l.f.id, l.f.x, l.p.head.getWorldPosition(this.v).y + 0.36, l.f.z, l.p.def.name, '', 'friend', Math.min(1, (12 - d) / 3));
      }
      if (this.beyond.up) for (const p of PLACES) if (p.id !== 'tower') at('far' + p.id, p.x, heightAt(p.x, p.z) + 9, p.z, this.home.places.includes(p.id) ? p.name : 'Somewhere new', '', 'free', 1);
      if (this.dist < 14) for (const a of this.life.animals.herd) if (a.kin?.name) {
        const d = Math.hypot(a.pos.x - this.camera.position.x, a.pos.z - this.camera.position.z);
        if (d < 13) at('kin' + this.life.animals.kin.indexOf(a.kin), a.pos.x, a.pos.y + { deer: 1.62, stag: 2.4, fox: 0.85 }[a.kind], a.pos.z, a.kin.name, a === wary ? this.mind(a) : '', 'kin', Math.min(1, (13 - d) / 3));
      }
      const a = Math.min(1, Math.max(0, this.aerial * 2.5 - 1.2));
      if (a > 0.02 && !this.placing) for (const g of this.glades) {
        const sub = g.held ? '' : this.visiting ? 'unclaimed' : g.ready ? 'ready to claim' : `${g.grown} of ${TREES_TO_CLAIM} trees`;
        at(g.glade.id, g.glade.cx, heightAt(g.glade.cx, g.glade.cz) + 4, g.glade.cz, g.glade.name, sub, g.held ? 'held' : g.ready ? 'ready' : 'free', a);
      }
      for (const f of this.friends) {
        const l = this.lanterns.get(f.peer);
        if (l) at(f.peer, l.x, l.root.position.y + (l.root.children[0].visible ? 0.45 * l.root.scale.x : -0.2), l.z, f.name, '', 'friend', Math.min(1, Math.max(0.35, 1.6 - Math.hypot(l.x - this.camera.position.x, l.z - this.camera.position.z) / 60)));
      }
    }
    if (out.length || this.labelled) this.ev.labels(out);
    this.labelled = out.length > 0;
  }

  private clip2(e: PointerEvent) {
    return { x: (e.clientX / window.innerWidth) * 2 - 1, y: 1 - (e.clientY / window.innerHeight) * 2 };
  }
  private bindInput() {
    const el = this.canvas;
    const pts = new Map<number, [number, number]>();
    let pinch = 0, twist = 0;
    let vx = 0, vy = 0, moved = 0;
    el.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      el.setPointerCapture(e.pointerId);
      if (this.ritual.on) return this.ritual.touch(this.clip2(e));
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      pinch = 0;
      this.spin = this.tip = 0;
    });
    el.addEventListener('pointermove', (e) => {
      if (this.ritual.on) {
        if (e.buttons || e.pointerType === 'touch') this.ritual.touch(this.clip2(e));
        return;
      }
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
      if (this.ritual.on) this.ritual.touch(null);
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
        if (!this.asleep) this.stand();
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
    this.together(ease);
    if (Math.abs(this.spin) > 0.02) this.turnBy(this.spin * dt, this.tip * dt);
    else if (Math.abs(this.tip) > 0.02) this.turnBy(0, this.tip * dt);
    this.spin *= Math.exp(-dt * 3.2);
    this.tip *= Math.exp(-dt * 4);
    this.yaw += (this.yawT - this.yaw) * ease(20);
    this.pitch += (this.pitchT - this.pitch) * ease(this.dist > 0.1 || this.distT > 0 ? 5 : 20);
    // Indoors the camera stays in the room with you.
    const hut = this.builds.inside(P.x, P.z), want = hut && this.distT < 12 ? (this.company.me ? Math.min(this.distT, 2.5) : 0) : this.beyond.up ? Math.min(this.distT, 1.75) : this.distT;
    this.dist += (want - this.dist) * ease(3.4);
    if (want === 0 && this.dist < 0.03) this.dist = 0;
    this.whole += (this.wholeT - this.whole) * ease(3);
    const wide = Math.min(1, Math.max(0, (this.dist - 13) / 28));
    this.aerial = wide * wide * (3 - 2 * wide);
    // From the watchtower the air is clear enough to see every place there is.
    this.lofty += ((this.beyond.up ? 0.86 : 0) - this.lofty) * ease(1.6);
    U.uAerial.value = Math.max(this.aerial, this.lofty);
    U.uLens.value = this.dist < 1.5 ? 0 : this.dist < 6 && !this.placing ? this.dist * 0.42 : Math.min(17, this.dist * (this.placing ? 1.05 : 0.85));

    const gy = this.boat.aboard ? POND.level + 0.12 : Math.max(this.builds.floorAt(P.x, P.z), this.deckAt(P.x, P.z, true) ?? -9);
    P.y += (gy - P.y) * (dt === 0 ? 1 : Math.min(1, dt * 14));
    const still = this.home.settings.motion === 'calm';
    const near = still ? 0 : Math.max(0, 1 - this.dist / 1.5), close = Math.min(1, this.dist / 2) * (1 - Math.min(1, Math.max(0, this.dist - 5) / 6));
    const breathe = Math.sin(this.time * 0.9) * 0.006;
    this.eye += ((this.choosing ? 1.27 : this.seat?.kind === 'bed' ? 0.85 : this.seat?.kind === 'lie' ? 0.3 : this.circle.on ? 1.62 - (this.company.me?.flow?.sit ?? 1) : this.seat?.kind === 'ground' ? 0.62 : this.sneaking ? 1.25 : this.seat || this.boat.aboard ? 1.05 : 1.62) - this.eye) * ease(3);
    this.look.set(P.x, P.y + this.eye + (breathe + Math.sin(this.bob * 2) * 0.022) * near, P.z);
    if (this.seat?.kind === 'swing') {
      this.beyond.sway(this.hand);
      this.look.addScaledVector(this.hand, this.dist < 1.2 ? 1 : 0.7);
    }
    this.look.lerp(this.centre, this.whole);
    if (this.circle.on && this.distT > 0 && this.home.settings.motion !== 'calm') this.yawT += dt * 0.022;
    if (this.seat?.kind === 'bed' || this.seat?.kind === 'lie') {
      this.look.x += Math.cos(this.seat.face) * 0.3 * close;
      this.look.z -= Math.sin(this.seat.face) * 0.3 * close;
    }
    if ((this.doings.idle && !this.duo) || this.seat) this.beside.set(0, 0);
    this.lean.lerp(this.beside, ease(2.2));
    this.look.x += this.lean.x * (this.duo ? 1 : close);
    this.look.z += this.lean.y * (this.duo ? 1 : close);
    // Sit the pair above the buttons.
    this.low += ((this.duo ? 0.38 : 0) - this.low) * ease(2.2);
    this.look.y -= this.low;
    // Walking behind yourself, look a little past your shoulder.
    // Held sideways, the names fill the right half: stand in the left one.
    const shoulder = this.beside.x || this.beside.y ? 0 : this.choosing ? (this.camera.aspect > 1.3 ? 0.62 : 0) : this.seat ? 0 : 0.34 * close * Math.min(1, Math.max(0.35, this.clip / 3)) * (this.home.settings.hand === 'right' ? -1 : 1);
    this.look.x += Math.cos(this.yaw) * shoulder;
    this.look.z -= Math.sin(this.yaw) * shoulder;
    const cp = Math.cos(this.pitch), dx = Math.sin(this.yaw) * cp, dy = -Math.sin(this.pitch), dz = Math.cos(this.yaw) * cp;
    let d = this.dist, pitch = this.pitch;
    if (d > 0.3 && d < 12 && !this.placing && !(this.circle.on && this.wholeT)) {
      // Nothing solid comes between you and the camera.
      const room = this.clear(dx, dy, dz, d, hut);
      this.clip = room < this.clip ? this.clip + (room - this.clip) * ease(18) : this.clip + (room - this.clip) * ease(2.5);
      d = Math.min(d, this.clip);
    } else this.clip = Math.max(d, 9);
    cam.position.set(this.look.x + dx * d, this.look.y + dy * d, this.look.z + dz * d);
    // Pressed up close, rise a little to see over your head.
    if (this.dist > 2.4 && d < 2.4 && !this.seat && !hut && !this.choosing) cam.position.y += (2.4 - d) * 0.24;
    if (d > 6) {
      // Ride over rising ground and keep looking at the same spot.
      const floor = heightAt(cam.position.x, cam.position.z) + 0.5;
      if (cam.position.y < floor) {
        cam.position.y = floor;
        pitch = Math.atan2(this.look.y - floor, cp * d);
      }
    }
    cam.rotation.set(pitch, this.yaw, Math.cos(this.bob) * 0.0035 * near, 'YXZ');
    const R = this.ritual;
    if (R.near > 0) {
      // Bend down close to what your hands are doing.
      const k = R.near * R.near * (3 - 2 * R.near);
      cam.position.lerp(R.eye, k);
      this.bow.setFromRotationMatrix(this.bowM.lookAt(cam.position, R.look, this.upY));
      cam.quaternion.slerp(this.bow, k);
      U.uLens.value *= 1 - k;
    }
    cam.updateMatrixWorld();
  }
  private eye = 1.62;
  private bow = new THREE.Quaternion();
  private bowM = new THREE.Matrix4();
  /** How dark the picture rests, behind a card. */
  dim = 0;
  private lofty = 0;
  /** How far the seat is from the ground you walked in on. */
  private seatY = 0;
  private foot = (x: number, z: number) => Math.max(this.builds.floorAt(x, z), this.deckAt(x, z) ?? -9);
  /** How far back the camera can go before a wall, a trunk or the ground is in the way. */
  private clear(dx: number, dy: number, dz: number, max: number, hut: Live | null): number {
    const near = (this.beyond.up ? [] : [...this.trunks, ...this.stone]).filter(([x, z, r]) => r > 0.12 && !(this.doings.closer && Math.hypot(x - this.pos.x, z - this.pos.z) < 1.2) && Math.hypot(x - this.look.x, z - this.look.z) < max + r + 0.4);
    for (let t = 0.3; t < max; t += 0.12) {
      const x = this.look.x + dx * t, y = this.look.y + dy * t, z = this.look.z + dz * t;
      if (y < (hut ? hut.y + 0.5 : heightAt(x, z) + 0.28) || (hut && y > hut.y + 2.35)) return t - 0.12;
      if (hut ? !this.builds.airy(hut, x, z) : !!this.builds.inside(x, z)) return t - 0.12;
      if (!hut) for (const [a, b, r] of near) if (Math.hypot(a - x, b - z) < r + 0.14) return Math.max(0.9, t - 0.12);
    }
    return max;
  }

  private walk(dt: number) {
    if (this.ritual.on) return this.approach(dt);
    let x = this.moveX, y = this.moveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    const mag = Math.min(1, Math.hypot(x, y));
    // Nobody runs here. Keep going a while and the stroll grows a little longer, no more.
    this.onFoot = mag > 0.9 && !this.sneaking ? Math.min(1, this.onFoot + dt / 7) : Math.max(0, this.onFoot - dt * 1.5);
    const foot = this.sneaking ? CREEP * Math.min(1, mag * 1.2) : (WALK + (STEADY - WALK) * this.onFoot) * mag, high = Math.min(1, Math.max(0, (this.dist - 9) / 7));
    // Seen from high up, the same push covers more ground.
    const speed = this.choosing || this.asleep ? 0 : (foot + (4 * mag - foot) * high) * (1 + Math.min(2.2, Math.max(0, this.dist - 12) / 26));
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), l = Math.hypot(x, y) || 1;
    let tx = ((-s * y + c * x) / l) * speed, tz = ((-c * y - s * x) / l) * speed;
    const g = this.guide(dt);
    if (g) {
      tx = g.x;
      tz = g.z;
    }
    if (this.boat.aboard) {
      const m = mag / (l || 1);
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
    if (this.beyond.up) {
      [this.pos.x, this.pos.z] = this.beyond.keep(nx, nz);
      this.pace(dt, 0);
      return;
    }
    // Close enough to lay a hand on it, when that is what you are doing.
    if (!this.doings.closer) for (const [ox, oz, r] of this.solid) {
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
    const deck = this.deckAt(nx, nz) !== null;
    if (!deck && sh < -0.5 && this.deckAt(this.pos.x, this.pos.z) !== null) {
      // At the edge of the jetty: stop, do not fall in.
      nx = this.pos.x;
      nz = this.pos.z;
    } else if (!deck && sh < -0.5) {
      const w = waterAt(nx, nz), ex = nx - w.x, ez = nz - w.z, d = Math.hypot(ex, ez) || 1;
      nx += (ex / d) * (-0.5 - sh);
      nz += (ez / d) * (-0.5 - sh);
    }
    // Too steep to climb: go along the rock instead.
    const from = heightAt(this.pos.x, this.pos.z), steep = (x: number, z: number) => Math.abs(heightAt(x, z) - from) > 0.95 * Math.hypot(x - this.pos.x, z - this.pos.z) + 0.004;
    if (!deck && steep(nx, nz)) {
      if (!steep(nx, this.pos.z)) nz = this.pos.z;
      else if (!steep(this.pos.x, nz)) nx = this.pos.x;
      else [nx, nz] = [this.pos.x, this.pos.z];
    }
    // The haze thickens at the edge of the land and turns you gently back.
    const R = Math.hypot(nx, nz), limit = EDGE;
    if (R > limit) {
      nx *= limit / R;
      nz *= limit / R;
    }
    this.pos.x = nx;
    this.pos.z = nz;
    this.pace(dt, sh);
  }
  private pace(dt: number, sh: number) {
    const v = this.vel.length();
    this.rested = v < 0.08 ? this.rested + dt : 0;
    if (v > 0.25) {
      this.bob += dt * v * 1.75;
      const before = Math.floor(this.stepPhase);
      this.stepPhase += dt * v * 0.72;
      if (Math.floor(this.stepPhase) !== before) {
        this.paces++;
        if (!this.company.me) this.footfall();
        if (sh > 1 && !this.visiting) this.tread();
      }
      if (this.save.tutorial < 1 && this.stepPhase > 6) {
        this.save.tutorial = 1;
        this.ev.change();
      }
    }
  }

  private footfall() {
    const { x, z } = this.pos, sh = shore(x, z);
    if (this.boat.aboard || this.seat) return;
    this.audio.footstep(this.deckAt(x, z, true) !== null || this.builds.onFloor(x, z) ? 'wood' : sh < 0.25 ? 'water' : sh < 1.4 ? 'sand' : this.trunks.some((o) => Math.hypot(o[0] - x, o[1] - z) < 3) ? 'leaves' : 'grass', this.sneaking);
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
    G.uWarm.value = e.day * Math.max(0, 0.45 - U.uSunDir.value.y) * 1.9 * (1 - e.cloud);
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
    if (!(this.asleep > 8.5)) this.fade += (this.dim - this.fade) * Math.min(1, dt * 1.6);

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
      this.dream(dt);
      if (!this.visiting && !this.choosing) this.settleIn(dt);
      if (!this.choosing) this.follow(dt);
      let changed = false, growing = false;
      for (const t of this.visiting ? [] : this.save.trees) {
        if (t.growth >= 1 || this.evening.showing) continue;
        if (t.growth < 0.03) growing = true;
        const before = t.growth;
        t.growth = grow(t.growth, dt);
        if (before < STANDS && t.growth >= STANDS) {
          changed = true;
          this.audio.deliver(t.id % 6);
        }
      }
      // Something is coming up right now: let it be seen doing it.
      if (growing) this.forest.resize();
      this.syncIn -= dt;
      if (changed || this.syncIn <= 0) {
        this.syncIn = this.wearDirty ? 2 : 8;
        this.refresh();
        if (changed) this.ev.change();
      }
    }
    this.circle.update(this.photo ? 0 : dt);
    this.beyond.update(this.photo ? 0 : dt);
    this.doings.update(this.photo ? 0 : dt, this.vel.length());
    this.evening.update(this.active && !this.photo && !this.choosing ? dt : 0);
    this.ritual.update(this.photo ? 0 : dt);
    this.embody(dt);
    this.place(dt);
    const hearth = this.builds.nearest(['fire'], this.pos.x, this.pos.z, 40);
    this.company.fireside(this.photo ? 0 : dt, this.around(), this.film || this.visiting || this.circle.on ? null : hearth, this.seat?.log ?? null, this.audio.strings && !this.strumming);
    this.company.stroll(this.photo ? 0 : dt, this.around(), this.active && !this.film && !this.visiting && !this.choosing && !this.boat.aboard && !this.asleep && !!this.company.me && this.dist < 14 && Math.hypot(this.pos.x, this.pos.z) < 68);
    this.finds.update(this.pos);
    this.moveGhost();
    // Wide views need shadows over the whole forest; stepping the size keeps them from swimming.
    const wide = this.aerial > 0.02 ? Math.min(100, Math.ceil(Math.max(this.spec.extent, this.dist * 0.95) / 12) * 12) : this.spec.extent;
    this.setShadowExtent(wide);
    this.env.placeSun(this.look, wide);
    if (!this.film) this.forest.setFocus(this.look, cast, dt, this.aerial > 0.12);
    if (!this.seat?.fire) {
      const b = this.builds.nearest(['basket'], this.pos.x, this.pos.z, 32);
      this.life.animals.calm = b ? { at: b.root.position, sit: false } : null;
    }
    this.life.animals.quiet = this.sneaking;
    const alive = this.photo ? 0 : dt;
    for (const a of this.life.update(alive, this.time, this.pos, this.vel.length(), this.roomy)) if (!this.visiting) this.ev.met(a);
    this.boat.settle(alive);
    this.wonders.yaw = this.yaw;
    this.wonders.update(alive, { night: 1 - this.env.day, cloud: this.env.cloud, rain: this.env.rain, sun: U.uSunDir.value, low: this.tier === 'low' });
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
    this.pond.follow(this.pos);
    this.sense(dt);
    const w = this.env.weights();
    if (this.frames % 20 === 0) this.shade = [...this.save.trees, ...this.forest.wild].filter((t) => Math.hypot(t.x - this.pos.x, t.z - this.pos.z) < 26);
    const near = this.shade;
    this.air.update(this.builds.inside(this.pos.x, this.pos.z) && this.dist < 12 ? 0 : this.env.rain, this.env.day, this.env.cloud, w, Math.min(1, near.filter((t) => !MOOD_BY_ID[t.mood].conifer).length / 4), Math.min(1, near.filter((t) => t.mood === 'love').length / 2));

    const grown = this.grown;
    this.audio.update(dt, {
      day: this.env.day, hour: this.circle.on && this.circle.dawn ? 5.5 + this.circle.m.p * 1.7 : this.env.hour, trees: Math.min(1, near.length / 9), birds: grown >= 4 ? 1 : grown >= 1 ? 0.5 : 0.25, crickets: grown >= 2,
      water: Math.max(0, 1 - Math.max(0, shore(this.pos.x, this.pos.z)) / 16), rain: this.env.rain, wind: U.uWind.value, fire: this.builds.fireNear, falls: this.beyond.roar,
      firePan: this.builds.fireAt ? Math.sin(this.yaw - Math.atan2(this.pos.x - this.builds.fireAt.x, this.pos.z - this.builds.fireAt.z)) : 0, inside: !!this.builds.inside(this.pos.x, this.pos.z) && this.dist < 12, music: this.tunes(),
    });

    // Name the tree you are standing in front of.
    this.captionIn -= dt;
    if (this.captionIn <= 0 && this.active) {
      this.captionIn = 0.3;
      this.camera.getWorldDirection(this.fwd);
      let best: TreeSave | null = null, bs = 0.88;
      if (this.tour) best = this.tour.wait > 0 ? this.tour.list[this.tour.i].tree : null;
      else if (this.dist < 9 && !this.visiting && !this.seat && !this.placing && !this.boat.aboard && !this.choosing) for (const t of this.save.trees) {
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
