// Usage: node tools/bake.mjs <name>
// Step 2 and 3 of the tree pipeline. Needs tools/raw/_prep/<name>.* from
// tools/prep.py, a dev server on :5197, and Playwright with Chromium.
// Writes the far and near atlases to public/assets/trees/<name>_*.webp.
import { createRequire } from 'node:module';
import sharp from 'sharp';
import fs from 'node:fs';
import { bleed } from './bleed.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const name = process.argv[2];
const out = new URL('../public/assets/trees/', import.meta.url).pathname;
const meta = JSON.parse(fs.readFileSync(new URL(`./raw/_prep/${name}.json`, import.meta.url)));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
p.on('console', (m) => m.type() === 'error' && console.log('[page]', m.text().slice(0, 300)));
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
p.setDefaultTimeout(1.5e6);
await p.goto('http://localhost:5197/bake.html');
await p.waitForFunction(() => 'bake' in window);
const r = await p.evaluate((n) => window.bake(n), name);
await b.close();

const raw = async (url) => {
  const { data, info } = await sharp(Buffer.from(url.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: data, w: info.width, h: info.height };
};
const info = { height: +meta.height.toFixed(3), radius: +meta.radius.toFixed(3), clusters: meta.clusters };
for (const [k, size] of [['far', 0.5], ['near', 0.5]]) {
  const A = await raw(r[k + 'A']), N = await raw(r[k + 'N']);
  const L = []; for (const u of r[k + 'L']) L.push(await raw(u));
  for (let i = 0; i < A.w * A.h; i++) {
    let s = 0; for (const l of L) s += l.d[i * 4];
    N.d[i * 4 + 2] = Math.min(255, (s / L.length) * 1.15);
  }
  bleed(A); bleed(N);
  for (let i = 3; i < N.d.length; i += 4) N.d[i] = 255;
  const o = { raw: { width: A.w, height: A.h, channels: 4 } };
  await sharp(A.d, o).webp({ quality: 84, alphaQuality: 85, effort: 5, exact: true }).toFile(`${out}${name}_${k}.webp`);
  await sharp(N.d, o).removeAlpha().resize(Math.round(A.w * size)).webp({ quality: 82, effort: 5 }).toFile(`${out}${name}_${k}_n.webp`);
  await sharp(A.d, o).flatten({ background: '#75879a' }).resize(1000).jpeg().toFile(new URL(`./raw/_prep/${name}_${k}.jpg`, import.meta.url).pathname);
}
fs.writeFileSync(`${out}${name}.json`, JSON.stringify(info));
console.log(name, 'ok', fs.readdirSync(out).filter((f) => f.startsWith(name + '_') || f === name + '.json').map((f) => f + ' ' + ((fs.statSync(out + f).size / 1024) | 0) + 'k').join(', '));
