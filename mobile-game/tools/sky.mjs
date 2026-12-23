// Usage: node tools/sky.mjs <dir with *.hdr and *.jpg>
// Measures each HDRI (sun direction, colour of sky, horizon and ground) and
// crops the photograph to the visible part of the dome.
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { HalfFloatType, DataUtils } from 'three';
import sharp from 'sharp';
import fs from 'node:fs';

const dir = process.argv[2];
const out = new URL('../public/assets/sky/', import.meta.url).pathname;
const NAMES = { morning: 'kloofendal_misty_morning_puresky', day: 'kloofendal_48d_partly_cloudy_puresky', sunset: 'belfast_sunset_puresky', night: 'qwantani_moon_noon_puresky', overcast: 'kloofendal_overcast_puresky' };
const LOW = -10; // lowest elevation kept, degrees
const info = {};
for (const [k, f] of Object.entries(NAMES)) {
  const b = fs.readFileSync(`${dir}/${f}.hdr`);
  const { data, width: w, height: h } = new HDRLoader().setDataType(HalfFloatType).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const px = (i) => DataUtils.fromHalfFloat(data[i]);
  const acc = { up: [0, 0, 0, 0], horizon: [0, 0, 0, 0], ground: [0, 0, 0, 0] };
  let best = 0, bi = 0, bj = 0;
  for (let j = 0; j < h; j++) {
    const el = (0.5 - (j + 0.5) / h) * 180, wt = Math.cos((el * Math.PI) / 180);
    const into = el > 12 ? acc.up : el > 1 ? acc.horizon : el < -5 ? acc.ground : null;
    for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 4, c = [px(o), px(o + 1), px(o + 2)], l = c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07;
      if (l > best) { best = l; bi = i; bj = j; }
      if (into) { for (let q = 0; q < 3; q++) into[q] += Math.min(c[q], 4) * wt; into[3] += wt; }
    }
  }
  const avg = (a) => a.slice(0, 3).map((v) => +(v / a[3]).toFixed(4));
  info[k] = { u: +((bi + 0.5) / w).toFixed(4), elevation: +((0.5 - (bj + 0.5) / h) * 180).toFixed(2), up: avg(acc.up), horizon: avg(acc.horizon), ground: avg(acc.ground) };
  const m = await sharp(`${dir}/${f}.jpg`).metadata();
  const keep = Math.round((m.height * (90 - LOW)) / 180);
  // Colours of the photograph itself (linear), so fog and ambient light match what is on screen.
  const { data: jp, info: ji } = await sharp(`${dir}/${f}.jpg`).resize(720, 360, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const band = (lo, hi, from = 0, to = 1) => {
    const a = [0, 0, 0]; let n = 0;
    for (let j = 0; j < ji.height; j++) { const el = 90 - ((j + 0.5) / ji.height) * 180; if (el < lo || el > hi) continue; for (let i = 0; i < ji.width; i++) { const off = Math.abs((((i + 0.5) / ji.width - info[k].u + 1.5) % 1) - 0.5) * 2; if (off < from || off > to) continue; n++; for (let q = 0; q < 3; q++) a[q] += (jp[(j * ji.width + i) * 3 + q] / 255) ** 2.2; } }
    return a.map((v) => +(v / n).toFixed(4));
  };
  info[k].fog = band(1, 7, 0.45, 1); info[k].fogSun = band(1, 7, 0, 0.16); info[k].zenith = band(25, 85);
  await sharp(`${dir}/${f}.jpg`).extract({ left: 0, top: 0, width: m.width, height: keep }).resize(4096, 1152, { fit: 'fill' }).webp({ quality: 84 }).toFile(`${out}${k}.webp`);
}
fs.writeFileSync(`${out}skies.json`, JSON.stringify({ low: LOW, skies: info }, null, 1));
console.log(JSON.stringify(info), fs.readdirSync(out).map((f) => f + ' ' + ((fs.statSync(out + f).size / 1024) | 0)).join(' '));
