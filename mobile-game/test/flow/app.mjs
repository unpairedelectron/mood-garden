// Runs dist/ the way the Android app does: Capacitor's own bridge script, with a pretend phone answering it.
//   npm run build && npm run test:app
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.png': 'image/png' };
const srv = createServer((q, r) => {
  const f = join('dist', q.url.split('?')[0].replace(/\/$/, '/index.html'));
  if (!existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
}).listen(5302);
const bridge = readFileSync('node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js', 'utf8');
const phone = (save) => {
  const store = save ? { 'moodgarden.grove.v1': save } : {}, calls = (window.__calls = []);
  const m = (...n) => n.map((name) => ({ name, rtype: 'promise' })), on = [{ name: 'addListener', rtype: 'callback' }, { name: 'removeListener', rtype: 'callback' }];
  window.Capacitor = { PluginHeaders: [
    { name: 'Preferences', methods: m('get', 'set', 'remove') }, { name: 'Haptics', methods: m('impact', 'notification', 'selectionChanged', 'vibrate') },
    { name: 'App', methods: [...m('minimizeApp', 'exitApp'), ...on] }, { name: 'StatusBar', methods: m('hide') }, { name: 'SplashScreen', methods: m('hide', 'show') },
    { name: 'Filesystem', methods: m('writeFile') }, { name: 'Share', methods: m('share', 'canShare') },
  ] };
  window.androidBridge = { postMessage(raw) {
    const q = JSON.parse(raw), o = q.options ?? {};
    if (q.type === 'message' && !q.pluginId) return;
    calls.push(`${q.pluginId}.${q.methodName}`);
    let data = {}, keep = false;
    if (q.pluginId === 'Preferences') { if (q.methodName === 'get') data = { value: store[o.key] ?? null }; if (q.methodName === 'set') store[o.key] = o.value; if (q.methodName === 'remove') delete store[o.key]; }
    if (q.pluginId === 'Filesystem') { data = { uri: 'file:///cache/' + o.path }; window.__file = [o.path, o.data.length, o.directory]; }
    if (q.pluginId === 'Share') window.__shared = o;
    if (q.methodName === 'addListener') { keep = true; window['__' + o.eventName] = () => window.Capacitor.fromNative({ callbackId: q.callbackId, pluginId: q.pluginId, methodName: q.methodName, save: true, success: true, data: { canGoBack: false } }); return; }
    setTimeout(() => window.Capacitor.fromNative({ callbackId: q.callbackId, pluginId: q.pluginId, methodName: q.methodName, save: keep, success: true, data }), 5);
  } };
  window.__store = store;
};
let failed = 0;
const ok = (n, v) => { if (!v) failed++; console.log(v ? '  ok  ' : '  FAIL', n, v === true || !v ? '' : JSON.stringify(v)); };
const trees = Array.from({ length: 9 }, (_, i) => ({ id: i + 1, mood: ['joy', 'calm', 'hope'][i % 3], note: 'kept', planted: 1e12, x: 8 + i * 2, z: i * 3 - 9, rot: i, growth: 1 }));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width: 390, height: 800 } });
  p.on('pageerror', (e) => ok('no crash: ' + e.message, false));
  p.on('console', (m) => m.type() === 'error' && ok('no errors: ' + m.text().slice(0, 300), false));
  await p.addInitScript(`(${phone})(${JSON.stringify(JSON.stringify({ v: 2, trees, nextId: 10, px: 0, pz: 8, yaw: 0.4, lastSeen: Date.now(), sound: false, met: [], tutorial: 2, log: [] }))});${bridge}`);
  await p.goto('http://localhost:5302/?fixedres&quality=low&hour=10&weather=clear');
  await p.waitForSelector('#begin:not([hidden])', { timeout: 60000 });
  const calls = () => p.evaluate(() => [...new Set(window.__calls)]);
  ok('runs as an Android app', await p.evaluate(() => window.Capacitor.getPlatform() === 'android'));
  await p.evaluate(() => document.querySelector('#begin').click());
  await p.waitForTimeout(1500);
  ok('forest restored from the phone after web storage was cleared', (await p.textContent('#count')) === '9');
  ok('launch image and status bar cleared', (await calls()).filter((c) => /hide/.test(c)).length === 2);
  await p.evaluate(() => document.querySelector('#menuBtn').click());
  await p.waitForTimeout(400);
  await p.evaluate(() => window.__backButton());
  await p.waitForTimeout(400);
  ok('back closes the sheet', await p.evaluate(() => !document.querySelector('#sheet').classList.contains('is-on') && !window.__calls.includes('App.minimizeApp')));
  await p.evaluate(() => window.__backButton());
  await p.waitForTimeout(400);
  ok('back again leaves the app', await p.evaluate(() => window.__calls.includes('App.minimizeApp')));
  await p.evaluate(() => { document.querySelector('#menuBtn').click(); document.querySelector('[data-go=settings]').click(); document.querySelector('#backup').click(); });
  await p.waitForFunction(() => window.__shared, null, { timeout: 15000 });
  ok('backup goes to the share sheet', await p.evaluate(() => [window.__file, window.__shared.files]));
  await p.waitForFunction(() => window.__calls.includes('Preferences.set'), null, { timeout: 15000 });
  ok('forest mirrored to the phone', await p.evaluate(() => JSON.parse(window.__store['moodgarden.grove.v1']).trees.length));
  ok('all calls', await calls());
} catch (e) {
  ok('ran to the end: ' + e.message.slice(0, 400), false);
}
await b.close();
srv.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
