// Makes every icon and launch image, for the web, iOS and Android, from tools/art.
//   node tools/icons.mjs
import sharp from 'sharp';
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const ICON = 'tools/art/icon.png', WIDE = 'tools/art/icon-wide.png';
const png = (src, px, out) => sharp(src).resize(px, px).removeAlpha().png({ compressionLevel: 9 }).toFile(out);
for (const px of [192, 512]) await png(ICON, px, `public/icon-${px}.png`);
await png(WIDE, 512, 'public/icon-maskable-512.png');
await png(ICON, 1024, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
await png(ICON, 512, 'store/play-icon-512.png');

const res = 'android/app/src/main/res/';
for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  await png(ICON, 48 * k, `${res}mipmap-${d}/ic_launcher.png`);
  const r = 24 * k, mask = Buffer.from(`<svg width="${r * 2}" height="${r * 2}"><circle cx="${r}" cy="${r}" r="${r}"/></svg>`);
  await sharp(ICON).resize(r * 2, r * 2).composite([{ input: mask, blend: 'dest-in' }]).png().toFile(`${res}mipmap-${d}/ic_launcher_round.png`);
  await png(WIDE, 108 * k, `${res}mipmap-${d}/ic_launcher_foreground.png`); // the launcher cuts this to its own shape
}

// Launch image: the title on the same colour the game opens with.
const font = readFileSync('node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2').toString('base64');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1366, height: 1366 }, deviceScaleFactor: 2 });
await p.setContent(`<style>@font-face{font-family:C;src:url(data:font/woff2;base64,${font})}body{margin:0;height:100vh;display:grid;place-items:center;background:#0e1622;color:#f7f1e6;font:58px C}</style>Mood Garden`);
await p.evaluate(() => document.fonts.ready);
const splash = await p.screenshot();
await b.close();
for (const n of ['', '-1', '-2']) await sharp(splash).removeAlpha().png({ palette: true }).toFile(`ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732${n}.png`);
const sizes = { mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] };
const fit = (w, h, out) => sharp(splash).resize(Math.max(w, h), Math.max(w, h)).extract({ left: (Math.max(w, h) - w) / 2, top: (Math.max(w, h) - h) / 2, width: w, height: h }).removeAlpha().png({ palette: true }).toFile(out);
for (const [d, [w, h]] of Object.entries(sizes)) {
  await fit(w, h, `${res}drawable-port-${d}/splash.png`);
  await fit(h, w, `${res}drawable-land-${d}/splash.png`);
}
await fit(480, 320, `${res}drawable/splash.png`);
const bg = `${res}values/ic_launcher_background.xml`;
if (existsSync(bg)) writeFileSync(bg, readFileSync(bg, 'utf8').replace(/#[0-9A-Fa-f]{6}/, '#0E1622'));
