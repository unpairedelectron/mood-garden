// Two phones and the real server, on this computer.
//   npm run test:lake        (once: npm install in server/)
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const LAKE = 'http://127.0.0.1:8797', PORT = Number(process.env.PORT || 5310), K = 6e5;
process.env.VITE_LAKE = LAKE;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0, server;
const ok = (n, v) => { if (!v) failed++; console.log(v ? '  ok  ' : '  FAIL', n, v === true || !v ? '' : JSON.stringify(v)); };
const open = () => (server = spawn('npx', ['wrangler', 'dev', '--port', '8797', '--ip', '127.0.0.1', '--inspector-port', '0', '--show-interactive-dev-session=false'], { cwd: 'server', detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }, stdio: 'ignore' }));
const shut = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch {} };
const up = async () => { for (let i = 0; i < 100; i++) { try { await fetch(LAKE); return; } catch { await wait(200); } } };
const vite = await createServer({ server: { port: PORT, strictPort: true, hmr: false }, logLevel: 'error' });
open();
await Promise.all([vite.listen(), up()]);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let quiet = false;
/** A phone whose clock is wrong by `off` ms. */
const phone = async (who, nick, off) => {
  const p = await (await b.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true })).newPage();
  p.setDefaultTimeout(30000);
  p.asked = [];
  p.on('request', (r) => r.url().startsWith(LAKE) && p.asked.push(r.url()));
  p.on('websocket', (w) => { if (!w.url().includes(':8797')) return; p.asked.push(w.url()); w.on('framesent', (f) => p.asked.push(String(f.payload))); });
  p.on('pageerror', (e) => ok('no crash: ' + e.stack.slice(0, 300), false));
  p.on('console', (m) => m.type() === 'error' && !quiet && ok('no errors: ' + m.text().slice(0, 200), false));
  const trees = Array.from({ length: 6 }, (_, i) => ({ id: i + 1, mood: 'joy', note: 'private words', planted: 1e12, x: 9 + i * 2, z: i * 3 - 9, rot: i, growth: 1 }));
  await p.addInitScript(([s, off]) => { localStorage.setItem('moodgarden.grove.v1', JSON.stringify(s)); const real = Date.now.bind(Date); window.__o = off; Date.now = () => Math.round(real() + window.__o); }, [{ v: 2, trees, nextId: 10, px: 0, pz: 8, yaw: 0.4, lastSeen: Date.now(), sound: false, met: [], tutorial: 2, log: [], who, nick }, off]);
  await p.goto(`http://localhost:${PORT}/?fixedres&quality=low&weather=clear&season=summer&hour=10`);
  await p.waitForSelector('#begin:not([hidden])', { timeout: 60000 });
  await p.evaluate(() => { const w = __world; w.forest.instant = true; w.fade = 0; w.post.render = () => {}; document.querySelector('#begin').click(); });
  await wait(700);
  return p;
};
const sheet = (p) => p.evaluate(() => { document.querySelector('#menuBtn').click(); document.querySelector('[data-go=circle]').click(); });
const go = async (p) => { await p.waitForSelector('#goCircle:not([disabled])'); await p.evaluate(() => document.querySelector('#goCircle').click()); await p.waitForFunction(() => __world.circle.leader); };
const both = (f) => Promise.all([A, B].map((p) => p.evaluate(f)));
let A, B;
try {
  // Not in the last seconds of a circle, or the two would be shown different ones.
  const at = Date.now() % K, edge = 274000;
  if (at > edge - 50000 && at < edge + 1000) await wait(edge + 1000 - at);
  [A, B] = await Promise.all([phone('mira', 'Asha', 0), phone('tobi', 'Ravi', 7 * 60000 + 1234)]);
  ok('the lake hears nothing while you only play', A.asked.length === 0);
  await Promise.all([sheet(A), sheet(B)]);
  await A.waitForSelector('#goCircle:not([disabled])');
  await B.waitForSelector('#goCircle:not([disabled])');
  ok('says honestly that nobody is there', (await A.textContent('.when')).includes('Nobody is there yet'));
  ok('says what others will see', (await A.textContent('#sheet')).includes('nothing is kept'));
  ok('looking is not sitting', A.asked.every((u) => u.includes('/here?')));
  await go(A);
  await wait(4500);
  await B.evaluate(() => document.querySelector('#sheet .sheet__x, #scrim')?.click());
  await sheet(B);
  await B.waitForFunction(() => document.querySelector('.when')?.textContent.includes('1 person is'));
  ok('sees that somebody is there', true);
  await go(B);
  await Promise.all([A, B].map((p) => p.waitForFunction(() => __world.circle.company.length === 1)));
  const q = await both(() => [__world.circle.at.start, __world.circle.seat, __world.circle.t]);
  ok('the same circle, though one phone is seven minutes wrong', q[0][0] === q[1][0] && Math.abs(q[0][2] - q[1][2]) < 0.6 && q.map((n) => +n[2].toFixed(2)));
  await wait(400);
  const seats = await both(() => __world.circle.seat);
  ok('in different seats', seats[0] !== seats[1] && seats);
  ok('no names among strangers', await A.evaluate(() => __world.friends[0].name === 'Somebody' && !document.body.textContent.includes('Ravi')));
  const jump = (t) => both(`window.__o += (${t} - __world.circle.t) * 1000`);
  await jump(40);
  await A.waitForFunction(() => [...__world.company.friends.values()][0]?.p?.flow);
  ok('the other body moves too', true);
  await A.evaluate(() => { __world.circle.held = true; });
  await B.waitForFunction(() => __world.circle.company[0]?.ring.held);
  await A.evaluate(() => { __world.circle.held = false; });
  await B.waitForFunction(() => __world.circle.company[0]?.ring.held === false);
  ok('a breath reaches the other', true);
  await A.evaluate(() => { window.__t = setInterval(() => { __world.circle.held = !__world.circle.held; }, 40); });
  await wait(6000);
  await A.evaluate(() => { clearInterval(window.__t); __world.circle.held = false; });
  await wait(600);
  ok('restless fingers are not shown out', (await both(() => __world.circle.company.length)).join() === '1,1');

  quiet = true;
  shut();
  await Promise.all([A, B].map((p) => p.waitForFunction(() => __world.circle.company.length === 0)));
  ok('the circle goes on when the line drops', (await both(() => __world.circle.on && __world.circle.m.phase === 'breathe')).every(Boolean));
  await wait(500);
  open();
  await up();
  await Promise.all([A, B].map((p) => p.waitForFunction(() => __world.circle.company.length === 1, null, { timeout: 45000 })));
  ok('and finds the others again', true);
  quiet = false;

  await both(() => { __world.circle.shot = true; });
  await jump(360);
  await wait(900);
  await A.evaluate(() => document.querySelector('[data-gift="0"]').click());
  await B.evaluate(() => document.querySelector('[data-gift="4"]').click());
  await wait(900);
  await jump(384);
  await Promise.all([A, B].map((p) => p.waitForSelector('#circleDone')));
  ok('each is given what the other left', (await both(() => __world.save.handed[0]?.mood || __world.save.trees.at(-1).mood)).join() === 'courage,joy');
  await wait(400);
  ok('leaves the lake afterwards', (await both(() => __world.friends.length)).join() === '0,0');
  const said = [...A.asked, ...B.asked].join('\n');
  ok('no name, note or place was ever sent', said.includes('"w":"mira"') && !/Asha|Ravi|private|joy|"x"|"z"/.test(said));

  shut();
  quiet = true;
  await wait(500);
  const C = A;
  await C.evaluate(() => document.querySelector('#circleDone').click());
  await wait(2500);
  await sheet(C);
  await C.waitForFunction(() => document.querySelector('.when')?.textContent.includes('cannot be reached'), null, { timeout: 15000 });
  await go(C);
  ok('without the lake you can still practise', await C.evaluate(() => __world.circle.at.kind === 'alone'));
} catch (e) {
  ok('ran to the end: ' + e.stack.slice(0, 600), false);
}
await b.close();
await vite.close();
shut();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
