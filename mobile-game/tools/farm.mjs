// Usage: node tools/farm.mjs <Microsoft-Rocketbox checkout> [names]
// Packs the rigged farm animals of the Rocketbox library (MIT). They come
// without motion; the game moves their bones itself (src/farm.ts).
globalThis.self = globalThis.window = globalThis;
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } };
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
const THREE = await import('three');
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');

const [box, ...only] = process.argv.slice(2), out = new URL('../public/assets/animals/', import.meta.url).pathname;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const WHO = [['horse', 'Horse_Brown_01', 1024], ['donkey', 'Donkey_Grey_01', 1024], ['sheep', 'Sheep_White_01', 1024], ['hen', 'Bird_Chicken_Brown_01', 512], ['whitehen', 'Bird_Chicken_White_01', 512], ['rooster', 'Bird_Rooster_Brown_01', 512], ['duck', 'Bird_Duck_Female_01', 512], ['drake', 'Bird_Duck_Male_01', 512], ['beagle', 'Dog_Beagle_01', 1024]];

async function one([name, folder, px]) {
  const dir = `${box}/Assets/Animals/${folder}`, b = fs.readFileSync(`${dir}/Export/${folder}.fbx`), warn = console.warn;
  console.warn = () => {};
  const g = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
  console.warn = warn;
  g.traverse((o) => {
    if (o.isLight) o.parent?.remove(o);
    if (!o.isMesh) return;
    const uv = o.geometry.attributes.uv; // glTF counts pictures from the top
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    for (const k of Object.keys(o.geometry.attributes)) if (!['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].includes(k)) o.geometry.deleteAttribute(k);
    o.geometry.clearGroups();
    o.material = new THREE.MeshStandardMaterial({ name: 'coat', roughness: 1, metalness: 0 });
  });
  g.animations = [];
  g.scale.setScalar(0.01);
  const doc = await io.readBinary(new Uint8Array(await new GLTFExporter().parseAsync(g, { binary: true, onlyVisible: false })));
  const f = `${dir}/Textures/${fs.readdirSync(`${dir}/Textures`).find((n) => /_color\.tga$/.test(n))}`;
  const t = fs.readFileSync(f), w = t.readUInt16LE(12), h = t.readUInt16LE(14), ch = t[16] / 8, off = 18 + t[0], up = !(t[17] & 32), p = Buffer.alloc(w * h * 3);
  if (t[2] !== 2) throw new Error(`${f}: packed targa`);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = off + ((up ? h - 1 - y : y) * w + x) * ch, d = (y * w + x) * 3;
    p[d] = t[s + 2]; p[d + 1] = t[s + 1]; p[d + 2] = t[s];
  }
  const im = await sharp(p, { raw: { width: w, height: h, channels: 3 } }).resize(px, Math.round((px * h) / w)).webp({ quality: 82 }).toBuffer();
  for (const m of doc.getRoot().listMaterials()) m.setBaseColorFactor([1, 1, 1, 1]).setBaseColorTexture(doc.createTexture(name).setMimeType('image/webp').setImage(im));
  await doc.transform(weld(), prune({ keepLeaves: true }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(`${out}${name}.glb`, doc);
  console.log(name, (fs.statSync(`${out}${name}.glb`).size / 1024) | 0, 'kB');
}
for (const w of WHO) if (!only.length || only.includes(w[0])) await one(w);
