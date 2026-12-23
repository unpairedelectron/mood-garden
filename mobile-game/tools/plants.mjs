// Usage: node tools/plants.mjs [plants|rest]
// Packs the understory scans: picks the best pieces of each set, simplifies
// them, merges the separate alpha map into the colour texture and centres each
// piece at a known size. `rest` packs animals, ground and grass.
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
import { bleed } from './bleed.mjs';

const raw = new URL('./raw/', import.meta.url).pathname;
const out = new URL('../public/assets/', import.meta.url).pathname;
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const size = (f) => ((fs.statSync(f).size / 1024) | 0) + 'k';
const pack = async (doc, file) => {
  await doc.transform(prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }), quantize());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(file, doc);
  console.log('PACKED', file.split('/').pop(), size(file));
};
const cutout = async (color, alpha, px) => {
  const { data, info } = await sharp(color).removeAlpha().resize(px, px, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const a = await sharp(alpha).resize(info.width, info.height, { fit: 'fill' }).greyscale().raw().toBuffer();
  const step = a.length / (info.width * info.height);
  for (let i = 0; i < info.width * info.height; i++) data[i * 4 + 3] = a[i * step];
  bleed({ d: data, w: info.width, h: info.height });
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 82, alphaQuality: 85, exact: true }).toBuffer();
};

// asset, pieces to keep, triangles per piece, size in metres, texture size
const PLANTS = [
  ['fern_02', 3, 420, 0.8, 1024], ['shrub_02', 2, 800, 1.2, 1024], ['shrub_03', 2, 800, 1.0, 1024], ['shrub_04', 1, 900, 1.0, 1024],
  ['searsia_lucida', 1, 2600, 1.9, 1024], ['flower_gazania', 3, 300, 0.34, 512], ['dandelion_01', 2, 280, 0.3, 512], ['celandine_01', 3, 300, 0.36, 512],
  ['periwinkle_plant', 2, 550, 0.55, 512], ['rock_07', 1, 900, 1.7, 1024], ['rock_moss_set_01', 3, 650, 1.2, 1024],
  ['tree_stump_01', 1, 1300, 0.85, 1024], ['dead_tree_trunk', 1, 1300, 3.6, 1024],
];
async function plant([asset, pieces, tris, metres, px]) {
  const src = await io.read(`${raw}${asset}/${asset}.gltf`);
  const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene();
  const mats = new Map();
  const sized = src.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    let count = 0;
    for (const p of n.getMesh().listPrimitives()) {
      const a = p.getAttribute('POSITION'), mn = a.getMin([]), mx = a.getMax([]);
      for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], mn[i]); hi[i] = Math.max(hi[i], mx[i]); }
      count += p.getIndices().getCount() / 3;
    }
    return { n, lo, hi, count, s: Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) };
  }).filter((q) => q.count > 60).sort((a, b) => b.s - a.s).slice(0, pieces);
  for (const { n, lo, hi, count, s } of sized) {
    const k = metres / s, c = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
    const mesh = doc.createMesh(n.getName());
    scene.addChild(doc.createNode(n.getName()).setMesh(mesh));
    for (const p of n.getMesh().listPrimitives()) {
      const sm = p.getMaterial(), key = sm.getName();
      if (!mats.has(key)) {
        const suffix = key.replace(asset, '').replace(/^_/, '');
        const col = sm.getBaseColorTexture()?.getImage(), nor = sm.getNormalTexture()?.getImage();
        const cand = [suffix && `${suffix}_alpha`, 'Alpha', 'opacity'].filter(Boolean).flatMap((f) => [`${raw}${asset}/textures/${f}.png`, `${raw}${asset}/textures/${f}.jpg`]).find((f) => fs.existsSync(f));
        const cut = cand && (sm.getAlphaMode() !== 'OPAQUE' || !/searsia/.test(asset));
        const m = doc.createMaterial(key).setRoughnessFactor(1).setMetallicFactor(0);
        if (col) m.setBaseColorTexture(doc.createTexture(key).setMimeType('image/webp').setImage(cut ? await cutout(col, cand, px) : await sharp(col).resize(px, px, { fit: 'inside' }).webp({ quality: 80 }).toBuffer()));
        if (nor && !cut) m.setNormalTexture(doc.createTexture(key + '_n').setMimeType('image/webp').setImage(await sharp(nor).resize(512, 512, { fit: 'inside' }).webp({ quality: 78 }).toBuffer()));
        if (cut) m.setAlphaMode('MASK').setAlphaCutoff(0.4).setDoubleSided(true);
        mats.set(key, m);
      }
      const get = (name) => Float32Array.from(p.getAttribute(name).getArray());
      const pos = get('POSITION'), nrm = get('NORMAL'), uv = get('TEXCOORD_0'), idx = Uint32Array.from(p.getIndices().getArray());
      for (let i = 0; i < pos.length; i++) pos[i] = (pos[i] - c[i % 3]) * k;
      const attr = new Float32Array((pos.length / 3) * 5);
      for (let i = 0; i < pos.length / 3; i++) attr.set([nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 5);
      const want = Math.max(40, Math.round((tris * idx.length) / 3 / count)) * 3;
      const [o] = want >= idx.length ? [idx] : MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, attr, 5, [0.3, 0.3, 0.3, 0.8, 0.8], null, want, 1, ['Permissive', 'Prune']);
      if (!o.length) continue;
      const [remap, unique] = MeshoptSimplifier.compactMesh(new Uint32Array(o));
      const pick = (a, d) => { const q = new Float32Array(unique * d); for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) for (let e = 0; e < d; e++) q[remap[i] * d + e] = a[i * d + e]; return q; };
      const ind = new Uint32Array(o.length);
      for (let i = 0; i < o.length; i++) ind[i] = remap[o[i]] ?? o[i];
      const A = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buffer);
      mesh.addPrimitive(doc.createPrimitive().setMaterial(mats.get(key)).setIndices(A('SCALAR', ind)).setAttribute('POSITION', A('VEC3', pick(pos, 3))).setAttribute('NORMAL', A('VEC3', pick(nrm, 3))).setAttribute('TEXCOORD_0', A('VEC2', pick(uv, 2))));
    }
  }
  await pack(doc, `${out}models/${asset}.glb`);
}

const what = process.argv[2] ?? 'all';
if (what !== 'rest') for (const p of PLANTS) if (what === 'all' || what === 'plants' || what === p[0]) await plant(p);
if (what === 'all' || what === 'rest') {
  // Animals (Quaternius, CC0): keep only the clips the game plays.
  fs.mkdirSync(`${out}animals`, { recursive: true });
  const keep = new Set(['Idle', 'Idle_2', 'Idle_Headlow', 'Idle_2_HeadLow', 'Eating', 'Walk', 'Gallop']);
  for (const n of ['deer', 'stag', 'fox']) {
    const doc = await io.read(`${raw}animals/${n}.glb`);
    for (const a of doc.getRoot().listAnimations()) if (!keep.has(a.getName())) a.dispose();
    await doc.transform(prune());
    await io.write(`${out}animals/${n}.glb`, doc);
    console.log('PACKED', n, size(`${out}animals/${n}.glb`));
  }
  const g = await sharp(`${raw}grass.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  bleed({ d: g.data, w: g.info.width, h: g.info.height });
  await sharp(g.data, { raw: { width: g.info.width, height: g.info.height, channels: 4 } }).webp({ quality: 82, alphaQuality: 85, exact: true }).toFile(`${out}ground/grass_tufts.webp`);
  const T = (f, o, q) => sharp(`${raw}tex/${f}.jpg`).webp({ quality: q }).toFile(`${out}ground/${o}.webp`);
  await Promise.all([T('forrest_ground_01_Diffuse', 'meadow', 80), T('forrest_ground_01_nor_gl', 'meadow_n', 74), T('forest_leaves_03_Diffuse', 'litter', 78), T('leaves_forest_ground_Diffuse', 'litter_autumn', 76), T('forest_ground_04_Diffuse', 'path', 78)]);
  console.log('PACKED ground');
}
