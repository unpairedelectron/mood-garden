// Turns dist-hosted/ into a copy for hosts that only serve common web file
// types: models become .json, and app-install files are left out.
import fs from 'node:fs';
import path from 'node:path';
const root = new URL('../dist-hosted/', import.meta.url).pathname;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const f of walk(root)) {
  if (f.endsWith('.glb')) {
    fs.writeFileSync(f + '.json', JSON.stringify({ glb: fs.readFileSync(f).toString('base64') }));
    fs.unlinkSync(f);
  }
}
for (const f of ['sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) if (fs.existsSync(root + f)) fs.unlinkSync(root + f);
const html = fs.readFileSync(root + 'index.html', 'utf8')
  .replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, '')
  .replace('<title>Mood Garden: Quiet Forest</title>', `<title>Mood Garden: Quiet Forest</title>
    <link rel="artifact-thumbnail" href="cover.jpg">
    <meta name="claude:search" content="Mood Garden, a calm 3D forest game for phones. Choose one of nine people (nine more to discover), plant trees for how you feel, walk among them, or rise to see your land from the side, the sky and the top. Dress them in headphones, a shawl or a hat. Pitch a tent, build a log cabin, sleep in it, sit by a crackling campfire, talk, toast bread, meet people, creep up on deer and feed them an apple by hand, follow trails out to a waterfall, a farm, a lake, hot springs, standing stones and other places with a hand-drawn map, follow three people's stories, find out who lived there before you, leave a lantern or a kind line in a stranger's forest, find fifteen hidden wonders and keepsakes, level up, feed and name deer and foxes, row a boat, claim glades, and visit friends in their forests. Northern lights, rainbows, sky lanterns, field guide and photo album, seasons, weather, guided breathing. Also: mood journal, multiplayer garden, cozy nature game, forest realm.">`);
fs.writeFileSync(root + 'index.html', html);
fs.copyFileSync(new URL('./cover.jpg', import.meta.url), root + 'cover.jpg');
console.log('hosted copy ready:', walk(root).length, 'files');
