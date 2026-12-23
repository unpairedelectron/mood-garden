// Usage: node tools/trunk.mjs <name> [triangles]
// Simplifies the solid wood of a prepared tree and packs it as a meshopt GLB.
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { reorder, quantize } from '@gltf-transform/functions';
import sharp from 'sharp';
import fs from 'node:fs';

const [name, target = '4200'] = process.argv.slice(2);
const raw = new URL('./raw/', import.meta.url).pathname;
const meta = JSON.parse(fs.readFileSync(`${raw}_prep/${name}.json`));
const bin = fs.readFileSync(`${raw}_prep/${name}.bin`);
const view = (T, [o, n]) => new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + n));
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;

const doc = new Document();
const buffer = doc.createBuffer();
const node = doc.createNode(name);
const mesh = doc.createMesh(name);
doc.createScene().addChild(node.setMesh(mesh));
const total = meta.wood.reduce((s, p) => s + p.idx[1] / 12, 0);
let after = 0;
for (const p of meta.wood) {
  const pos = view(Float32Array, p.pos), nor = view(Float32Array, p.nor), uv = view(Float32Array, p.uv), idx = view(Uint32Array, p.idx);
  const attr = new Float32Array((pos.length / 3) * 5);
  for (let i = 0; i < pos.length / 3; i++) attr.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 5);
  const want = Math.max(600, Math.round((+target * (idx.length / 3)) / total)) * 3;
  const [out] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, attr, 5, [0.4, 0.4, 0.4, 0.6, 0.6], null, want, 1, ['Permissive']);
  const [remap, unique] = MeshoptSimplifier.compactMesh(out);
  const pick = (src, n) => { const a = new Float32Array(unique * n); for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) for (let c = 0; c < n; c++) a[remap[i] * n + c] = src[i * n + c]; return a; };
  after += out.length / 3;
  const mat = doc.createMaterial(p.name).setRoughnessFactor(1).setMetallicFactor(0);
  const img = async (f, q) => doc.createTexture(f).setMimeType('image/webp').setImage(await sharp(raw + f).resize(q, q, { fit: 'inside' }).webp({ quality: 78 }).toBuffer());
  if (p.tex.map) mat.setBaseColorTexture(await img(p.tex.map, 1024));
  if (p.tex.normal) mat.setNormalTexture(await img(p.tex.normal, 512));
  const A = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buffer);
  mesh.addPrimitive(doc.createPrimitive().setMaterial(mat).setIndices(A('SCALAR', new Uint32Array(out)))
    .setAttribute('POSITION', A('VEC3', pick(pos, 3))).setAttribute('NORMAL', A('VEC3', pick(nor, 3))).setAttribute('TEXCOORD_0', A('VEC2', pick(uv, 2))));
}
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizeTexcoord: 14, quantizePosition: 14 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const file = new URL(`../public/assets/trees/${name}_wood.glb`, import.meta.url).pathname;
await io.write(file, doc);
console.log(name, total, '->', after, 'triangles', (fs.statSync(file).size / 1024) | 0, 'k');
