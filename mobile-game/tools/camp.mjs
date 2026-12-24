// Usage: node tools/camp.mjs [names]
// Packs hut and camp furniture scans (tools/raw/<asset>) at their real size.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { flatten, join, normals, prune, quantize, reorder, simplify, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';

const raw = new URL('./raw/', import.meta.url).pathname, out = new URL('../public/assets/build/', import.meta.url).pathname;
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
// scan, file, share of triangles to keep, texture size, and how far the shape may drift (a share of its size)
const only = process.argv.slice(2);
for (const [asset, name, keep, px, drift = 0.02] of [
  ['wooden_lantern_01', 'lantern', 0.3, 512], ['stone_fire_pit', 'firepit', 0.6, 1024], ['vintage_day_bed', 'bed', 0.8, 1024], ['small_wooden_table_01', 'table', 0.4, 512],
  ['wooden_stool_02', 'stool', 0.15, 512], ['wine_barrel_01', 'barrel', 0.2, 512], ['painted_wooden_bench', 'bench', 1, 512], ['wicker_basket_01', 'basket', 0.12, 512], ['food_apple_01', 'apple', 0.25, 256],
  // the hidden finds
  ['Ukulele_01', 'ukulele', 0.5, 512], ['vintage_binocular', 'binocular', 0.2, 512], ['treasure_chest', 'chest', 0.08, 1024], ['seadogs_compass', 'compass', 0.4, 512], ['vintage_oil_lamp', 'oillamp', 0.8, 512],
  ['tea_set_01', 'teaset', 0.15, 512], ['Rockingchair_01', 'rocker', 0.7, 1024], ['boombox', 'boombox', 0.6, 512], ['mantel_clock_01', 'clock', 0.5, 512],
  // camping, the cabin, and things to do
  ['painted_wooden_sofa', 'sofa', 0.7, 1024], ['throw_pillows_01', 'pillows', 0.12, 1024], ['fishermans_hat', 'hat', 0.35, 512], ['watering_can_metal_01', 'can', 0.25, 512], ['pot_enamel_01', 'pot', 0.25, 512], ['hatchet', 'hatchet', 0.2, 512],
  // out beyond the forest
  ['namaqualand_cliff_02', 'cliff', 0.045, 1024], ['namaqualand_boulder_05', 'boulder', 0.05, 1024], ['chess_set', 'chess', 0.14, 512], ['korean_public_payphone_01', 'phone', 0.2, 512, 0.01],
  ['vintage_grandfather_clock_01', 'longclock', 0.8, 1024], ['garden_gnome', 'gnome', 0.2, 1024], ['rubber_duck_toy', 'rubberduck', 0.7, 512], ['concrete_cat_statue', 'cat', 0.4, 512], ['Television_01', 'tv', 1, 512],
  ['dutch_ship_medium', 'ship', 0.25, 512, 0.002], ['wooden_bucket_02', 'bucket', 0.5, 512], ['wooden_ladder', 'ladder', 0.5, 512], ['wooden_picnic_table', 'picnic', 0.5, 1024], ['wooden_crate_01', 'crate', 0.4, 512],
  ['carrot_cake', 'cake', 0.4, 512], ['horse_statue_01', 'toyhorse', 0.3, 512], ['spinning_wheel_01', 'wheel', 0.14, 1024], ['wooden_axe_03', 'axe', 0.6, 512],
]) {
  if (only.length && !only.includes(name)) continue;
  const doc = await io.read(`${raw}${asset}/${asset}.gltf`);
  for (const m of doc.getRoot().listMaterials()) m.setMetallicRoughnessTexture(null).setOcclusionTexture(null).setMetallicFactor(0).setRoughnessFactor(1);
  // The phone box is all split corners: weld it bare, and give it flat faces again afterwards.
  if (name === 'phone') for (const p of doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) p.setAttribute('NORMAL', null);
  await doc.transform(flatten(), join(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: keep, error: drift }), prune());
  if (name === 'phone') await doc.transform(normals({ overwrite: true }), weld());
  for (const t of doc.getRoot().listTextures()) {
    const normal = doc.getRoot().listMaterials().some((m) => m.getNormalTexture() === t);
    t.setImage(await sharp(t.getImage()).resize(normal ? 512 : px, normal ? 512 : px, { fit: 'inside' }).webp({ quality: 78 }).toBuffer()).setMimeType('image/webp').setURI(`${t.getName() || name}.webp`);
  }
  await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(`${out}${name}.glb`, doc);
  const tris = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + (p.getIndices()?.getCount() ?? 0) / 3, 0);
  console.log(name, tris, 'tris', (fs.statSync(`${out}${name}.glb`).size / 1024) | 0, 'kB');
}

// Cloth for tents, blankets, shawls and knitwear.
if (!only.length || only.includes('cloth')) for (const [tex, name] of [['wool_boucle', 'plaid'], ['rough_linen', 'linen'], ['knitted_fleece', 'knit']]) {
  // Plain cloth is kept as pale grey weave, to be dyed in the game.
  const im = sharp(`${raw}cloth/${tex}_d.jpg`).resize(512, 512);
  await (name === 'plaid' ? im : im.greyscale().normalise({ lower: 0, upper: 99 }).linear(0.55, 110)).webp({ quality: 80 }).toFile(`${out}${name}.webp`);
  await sharp(`${raw}cloth/${tex}_n.jpg`).resize(512, 512).webp({ quality: 80 }).toFile(`${out}${name}_n.webp`);
}
