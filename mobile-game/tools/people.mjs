// Usage: node tools/people.mjs <Microsoft-Rocketbox checkout> [names, or "motion"]
// Turns Rocketbox people (MIT) into compact models with a calm face, and
// their captured motion into two shared files (one per build).
globalThis.self = globalThis.window = globalThis;
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } };
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, quantize, reorder, resample, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
const THREE = await import('three');
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');

const [box, ...only] = process.argv.slice(2), out = new URL('../public/assets/people/', import.meta.url).pathname;
fs.mkdirSync(out, { recursive: true });
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const read = (p) => {
  const b = fs.readFileSync(p), warn = console.warn;
  console.warn = () => {};
  const g = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
  console.warn = warn;
  g.traverse((o) => { if (o.isLight) o.parent?.remove(o); });
  return g;
};
// name, build, folder, how much of the calm expression this face needs
const WHO = [
  ['mira', 'f', 'Adults/Female_Adult_07', 1], ['elin', 'f', 'Adults/Female_Adult_14', 1], ['noor', 'f', 'Adults/Female_Adult_06', 1], ['freya', 'f', 'Adults/Female_Adult_01', 1], ['lani', 'f', 'Adults/Female_Adult_11', 1], ['amara', 'f', 'Professions/Business_Female_01', 1],
  // Those who live out beyond the forest.
  ['ingrid', 'f', 'Adults/Female_Adult_04', 1], ['soraya', 'f', 'Adults/Female_Adult_09', 1], ['mei', 'f', 'Adults/Female_Adult_05', 1], ['talia', 'f', 'Adults/Female_Adult_08', 1], ['maud', 'f', 'Adults/Female_Adult_13', 1],
  ['walt', 'm', 'Professions/Gardener_Male_01', 1.1], ['idris', 'm', 'Adults/Male_Adult_15', 1.1], ['jonah', 'm', 'Adults/Male_Adult_04', 1], ['anton', 'm', 'Adults/Male_Adult_13', 1.1],
  ['kian', 'm', 'Professions/Wood_Male_01', 1], ['rowan', 'm', 'Adults/Male_Adult_05', 1.25], ['tobi', 'm', 'Adults/Male_Adult_12', 1.1], ['luca', 'm', 'Adults/Male_Adult_02', 1], ['arthur', 'm', 'Adults/Male_Adult_03', 1.15], ['ren', 'm', 'Adults/Male_Adult_10', 1],
];
// A quiet half-smile that reaches the eyes: lids a little lower, brow loose.
const both = (n, v) => ({ [`${n}Left`]: v, [`${n}Right`]: v });
const CALM = { ...both('MouthSmile', 0.42), ...both('MouthDimple', 0.12), ...both('CheekSquint', 0.18), ...both('EyeSquint', 0.1), ...both('EyeBlink', 0.05), BrowInnerUp: 0.26, ...both('BrowDown', -0.3) };
const EXTRA = { blink: both('EyeBlink', 0.95), smile: { ...both('MouthSmile', 0.42), ...both('CheekSquint', 0.35), ...both('EyeSquint', 0.2), ...both('MouthUpperUp', 0.08) }, speak: { JawOpen: 0.34, MouthFunnel: 0.16, ...both('MouthLowerDown', 0.14) } };
const CLIPS = [['walk', 'xy', 'walk_neutral_01', 9], ['stroll', 'xy', 'walk_stroll_01', 9], ['run', 'xy', 'run_slow_01', 9], ['idle', 'static', 'idle_neutral_01', 8], ['look', 'static', 'idle_look_around_01', 9], ['stretch', 'static', 'idle_stretch_arms_01', 9], ['yawn', 'static', 'idle_yawn_01', 9], ['crouch', 'static', 'crouch_idle', 6], ['sit', 'static', 'sit_chair_idle_relaxed_01', 8], ['sitlook', 'static', 'sit_chair_idle_look_around', 8], ['sway', 'static', 'sit_chair_idle_roll_head', 8], ['talk', 'static', 'gestic_talk_relaxed_01', 9], ['listen', 'static', 'gestic_listen_accept_01', 6], ['wave', 'static', 'wave_01', 6], ['laugh', 'static', 'gestic_laugh_low', 6], ['sittalk', 'static', 'sit_chair_gestic_thoughtful', 9]];
const FPS = 20;

const boneOf = (g, n) => g.getObjectByName(n);
async function save(doc, name, keep = {}) {
  await doc.transform(weld(), resample({ tolerance: 5e-4 }), prune({ keepLeaves: true, keepAttributes: true, ...keep }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizeWeight: 8, quantizePosition: 16 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(`${out}${name}.glb`, doc);
  console.log(name, (fs.statSync(`${out}${name}.glb`).size / 1024) | 0, 'kB');
}

/** Average normals per point in space, so shading stays smooth across seams. */
function normals(pos) {
  const n = pos.length / 3, key = new Map(), id = new Int32Array(n), sum = [];
  for (let i = 0; i < n; i++) {
    const k = `${pos[i * 3].toFixed(3)},${pos[i * 3 + 1].toFixed(3)},${pos[i * 3 + 2].toFixed(3)}`;
    if (!key.has(k)) { key.set(k, sum.length); sum.push([0, 0, 0]); }
    id[i] = key.get(k);
  }
  for (let i = 0; i < n; i += 3) {
    const p = [0, 1, 2].map((q) => pos.subarray((i + q) * 3, (i + q) * 3 + 3));
    const a = p[1].map((v, q) => v - p[0][q]), b = p[2].map((v, q) => v - p[0][q]);
    const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    for (let q = 0; q < 3; q++) for (let k = 0; k < 3; k++) sum[id[i + q]][k] += c[k];
  }
  for (const s of sum) { const l = Math.hypot(...s) || 1; s[0] /= l; s[1] /= l; s[2] /= l; }
  return { id, sum };
}

async function person([name, , path, calm]) {
  const file = path.split('/')[1], dir = `${box}/Assets/Avatars/${path}`, g = read(`${dir}/Export/${file}_facial.fbx`);
  let mesh;
  g.traverse((o) => { if (o.isSkinnedMesh && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
  const geo = mesh.geometry, P = geo.attributes.position.array, N = geo.attributes.normal.array, dict = {};
  for (const [k, i] of Object.entries(mesh.morphTargetDictionary)) { const m = /AK_\d+_(\w+)/.exec(k); if (m) dict[m[1]] = geo.morphAttributes.position[i].array; }
  const mix = (w, k = 1) => {
    const d = new Float32Array(P.length);
    for (const [n, v] of Object.entries(w)) { const a = dict[n]; if (!a) throw new Error(`${name} has no ${n}`); for (let i = 0; i < d.length; i++) d[i] += a[i] * v * k; }
    return d;
  };
  // The face moves only where the expression moves it; normals follow.
  const was = normals(P), d = mix(CALM, calm), extra = Object.fromEntries(Object.entries(EXTRA).map(([k, w]) => [k, mix(w)]));
  for (let i = 0; i < P.length; i++) P[i] += d[i];
  const now = normals(P);
  for (let i = 0; i < P.length / 3; i++) {
    const a = was.sum[was.id[i]], b = now.sum[now.id[i]], v = [0, 1, 2].map((k) => N[i * 3 + k] + b[k] - a[k]), l = Math.hypot(...v) || 1;
    for (let k = 0; k < 3; k++) N[i * 3 + k] = v[k] / l;
  }
  geo.morphAttributes = { position: Object.values(extra).map((a) => new THREE.Float32BufferAttribute(a, 3)) };
  geo.morphTargetsRelative = true;
  mesh.morphTargetDictionary = Object.fromEntries(Object.keys(extra).map((k, i) => [k, i]));
  mesh.morphTargetInfluences = Object.keys(extra).map(() => 0);
  const uv = geo.attributes.uv; // glTF counts pictures from the top
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));

  // Eyeballs become their own part, so they can shine.
  const bones = mesh.skeleton.bones, eyes = bones.flatMap((b, i) => (/_[LR]Eye$/.test(b.name) ? [i] : []));
  const mats = [mesh.material].flat().map((m) => m.name.replace(/.*_/, '')), J = geo.attributes.skinIndex, W = geo.attributes.skinWeight;
  const eye = (v) => { let s = 0; for (let k = 0; k < 4; k++) if (eyes.includes(J.getComponent(v, k))) s += W.getComponent(v, k); return s > 0.9; };
  const groups = geo.groups.length ? geo.groups : [{ start: 0, count: uv.count, materialIndex: 0 }], by = new Map();
  for (const q of groups) for (let i = q.start; i < q.start + q.count; i += 3) {
    let m = mats[q.materialIndex];
    if (m === 'head' && eye(i) && eye(i + 1) && eye(i + 2)) m = 'eye';
    if (!by.has(m)) by.set(m, []);
    by.get(m).push(i, i + 1, i + 2);
  }
  const names = [...by.keys()], order = names.flatMap((n) => by.get(n));
  const pick = (a) => { const s = a.itemSize, r = new a.array.constructor(order.length * s); order.forEach((v, i) => { for (let k = 0; k < s; k++) r[i * s + k] = a.array[v * s + k]; }); return new THREE.BufferAttribute(r, s, a.normalized); };
  for (const k of Object.keys(geo.attributes)) geo.setAttribute(k, pick(geo.attributes[k]));
  geo.morphAttributes.position = geo.morphAttributes.position.map(pick);
  geo.clearGroups();
  let at = 0;
  names.forEach((n, i) => { geo.addGroup(at, by.get(n).length, i); at += by.get(n).length; });
  mesh.material = names.map((n) => new THREE.MeshStandardMaterial({ name: n, metalness: 0, roughness: 1 }));
  mesh.name = name;
  g.animations = [];
  g.scale.setScalar(0.01);

  const doc = await io.readBinary(new Uint8Array(await new GLTFExporter().parseAsync(g, { binary: true, onlyVisible: false })));
  const files = fs.readdirSync(`${dir}/Textures`), made = new Map();
  const tex = async (kind, px, q, edit) => {
    const f = files.find((n) => n.endsWith(`_${kind}.tga`));
    if (!f) return null;
    if (made.has(kind)) return made.get(kind);
    const alpha = kind.startsWith('opacity');
    // Targa files are plain pixels after a short header.
    const b = fs.readFileSync(`${dir}/Textures/${f}`), w = b.readUInt16LE(12), h = b.readUInt16LE(14), ch = b[16] / 8, off = 18 + b[0], up = !(b[17] & 32), px4 = Buffer.alloc(w * h * ch);
    if (b[2] !== 2) throw new Error(`${f}: packed targa`);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = off + ((up ? h - 1 - y : y) * w + x) * ch, t = (y * w + x) * ch;
      px4[t] = b[s + 2]; px4[t + 1] = b[s + 1]; px4[t + 2] = b[s];
      if (ch === 4) px4[t + 3] = b[s + 3];
    }
    edit?.(px4, ch);
    let im = sharp(px4, { raw: { width: w, height: h, channels: ch } }).resize(Math.min(w, px), Math.round((Math.min(w, px) * h) / w), { kernel: 'lanczos3', fit: 'fill' });
    if (!alpha && ch === 4) im = im.removeAlpha();
    const t = doc.createTexture(`${name}_${kind}`).setMimeType('image/webp').setImage(await im.webp({ quality: q, alphaQuality: 92, effort: 5 }).toBuffer());
    made.set(kind, t);
    return t;
  };
  // A black office suit becomes moss-green wool.
  const moss = name !== 'amara' ? undefined : (p, ch) => { for (let i = 0; i < p.length; i += ch) { const hi = Math.max(p[i], p[i + 1], p[i + 2]), lo = Math.min(p[i], p[i + 1], p[i + 2]); if (hi < 95 && hi - lo < 26) { const v = Math.min(1, (95 - hi) / 25), l = 18 + hi * 1.35; p[i] += (l * 0.86 - p[i]) * v; p[i + 1] += (l * 0.95 - p[i + 1]) * v; p[i + 2] += (l * 0.6 - p[i + 2]) * v; } } };
  for (const m of doc.getRoot().listMaterials()) {
    const n = m.getName(), part = n === 'eye' ? 'head' : n;
    m.setBaseColorFactor([1, 1, 1, 1]);
    if (part === 'head') m.setBaseColorTexture(await tex('head_color', 2048, 80)).setNormalTexture(await tex('head_normal', 1024, 78)).setEmissiveTexture(await tex('head_specular', 512, 70));
    else if (part === 'opacity') m.setBaseColorTexture(await tex('opacity_color', 1024, 82)).setAlphaMode('BLEND').setDoubleSided(true);
    else m.setBaseColorTexture(await tex('body_color', 1024, 82, moss)).setNormalTexture(await tex('body_normal', 512, 78));
  }
  console.log(name, names.map((n) => `${n} ${by.get(n).length / 3}`).join(', '));
  await save(doc, name);
}

async function motion(sex) {
  const [, , path] = WHO.find((w) => w[1] === sex), g = read(`${box}/Assets/Avatars/${path}/Export/${path.split('/')[1]}_facial.fbx`), hip = boneOf(g, 'Bip01');
  const tall = hip.position.length(), clips = [];
  for (const [clip, dir, file, max] of CLIPS) {
    const a = read(`${box}/Assets/Animations/all_animations_max_motextr_${dir}/${sex}_${file}.max.fbx`), c = a.animations[0], from = boneOf(a, 'Bip01');
    const len = Math.min(c.duration, max), times = Float32Array.from({ length: Math.round(len * FPS) + 1 }, (_, i) => Math.min(len, i / FPS)), tracks = [];
    for (const t of c.tracks) {
      const [bone, prop] = t.name.split('.');
      // Faces keep their own calm; only the eyes and lids move, and the game does that.
      if (prop === 'scale' || (prop === 'position' && bone !== 'Bip01') || !boneOf(g, bone) || /^Bip01_([LRM](Eye|Mouth|Mass|Can|Upper|Cheek|Inner|Outer|Jaw|Tongue|Bottom|Middle|Nose))/.test(bone)) continue;
      const it = t.createInterpolant(), size = t.getValueSize(), v = new Float32Array(times.length * size);
      times.forEach((q, i) => v.set(it.evaluate(q), i * size));
      if (prop === 'position') for (let i = 0, k = tall / from.position.length(); i < v.length; i++) v[i] *= k;
      tracks.push(new t.constructor(t.name, times, v));
    }
    clips.push(new THREE.AnimationClip(clip, len, tracks));
  }
  // The walks travel: take the distance out and note the speed, so the game can move people itself.
  const world = hip.parent.getWorldQuaternion(new THREE.Quaternion());
  for (const c of clips) {
    if (!['stroll', 'walk', 'run'].includes(c.name)) continue;
    const q = c.tracks.find((t) => t.name === 'Bip01.position'), n = q.times.length, a = new THREE.Vector3().fromArray(q.values, 0), b = new THREE.Vector3().fromArray(q.values, (n - 1) * 3);
    const go = b.sub(a).applyQuaternion(world);
    go.y = 0;
    console.log(sex, c.name, 'pace', (go.length() / 100 / c.duration).toFixed(2), 'm/s, sideways', go.x.toFixed(1), 'cm');
    go.applyQuaternion(world.clone().invert());
    for (let i = 0; i < n; i++) for (const [k, v] of [go.x, go.y, go.z].entries()) q.values[i * 3 + k] -= (v * i) / (n - 1);
    // And start above the feet, not wherever the actor stood.
    const mid = new THREE.Vector3();
    for (let i = 0; i < n; i++) mid.add(a.fromArray(q.values, i * 3));
    mid.divideScalar(n).applyQuaternion(world).setY(0).applyQuaternion(world.clone().invert());
    for (let i = 0; i < n; i++) for (const [k, v] of [mid.x, mid.y, mid.z].entries()) q.values[i * 3 + k] -= v;
  }
  // Some captures float: bring the feet of every clip down to where they stand in the idle.
  const mixer = new THREE.AnimationMixer(g), v = new THREE.Vector3(), feet = ['Bip01_L_Toe0', 'Bip01_R_Toe0'].map((n) => boneOf(g, n));
  const low = (c) => {
    const a = mixer.clipAction(c).reset().play(), h = [];
    for (let i = 0; i < 24; i++) {
      mixer.setTime((c.duration * i) / 24);
      g.updateMatrixWorld(true);
      h.push(Math.min(...feet.map((f) => f.getWorldPosition(v).y)));
    }
    a.stop();
    return h.sort((x, y) => x - y)[2];
  };
  const ground = low(clips.find((c) => c.name === 'idle')), turn = hip.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  for (const c of clips) {
    const t = c.tracks.find((q) => q.name === 'Bip01.position'), up = new THREE.Vector3(0, low(c) - ground, 0).applyQuaternion(turn);
    if (t) for (let i = 0; i < t.values.length; i += 3) for (const [k, q] of [up.x, up.y, up.z].entries()) t.values[i + k] -= q;
  }
  mixer.stopAllAction();
  g.traverse((o) => { if (o.isMesh) o.visible = false; });
  for (const o of [...g.children]) if (!o.getObjectByName('Bip01')) g.remove(o);
  g.animations = [];
  const doc = await io.readBinary(new Uint8Array(await new GLTFExporter().parseAsync(g, { binary: true, animations: clips, onlyVisible: true })));
  await save(doc, `motion-${sex}`);
}
await Promise.all([...WHO.filter((w) => !only.length || only.includes(w[0])).map(person), ...(!only.length || only.includes('motion') ? ['f', 'm'].map(motion) : [])]);
