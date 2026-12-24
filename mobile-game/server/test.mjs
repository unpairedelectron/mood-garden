// Runs the real server on this computer and sits down in it.
//   npm test
import { spawn } from 'node:child_process';

const PORT = 8798, HTTP = `http://127.0.0.1:${PORT}`, WS = `ws://127.0.0.1:${PORT}/sit`, K = 600_000;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const ok = (n, v) => { if (!v) failed++; console.log(v ? '  ok  ' : '  FAIL', n); };
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--inspector-port', '0', '--show-interactive-dev-session=false'], { detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
dev.stdout.on('data', (d) => (log += d));
dev.stderr.on('data', (d) => (log += d));
const from = 'https://localhost', get = (q, origin = from) => fetch(`${HTTP}/here?${q}`, { headers: { origin } });
const people = [];
/** Someone who sits down; `ip` stands in for where they are. */
const sit = (ip = '10.0.0.' + people.length, origin = from) => new Promise((res) => {
  const ws = new WebSocket(WS, { headers: { origin, 'cf-connecting-ip': ip } }), me = { ws, got: [], shut: 0, say: (o) => ws.send(typeof o === 'string' ? o : JSON.stringify(o)) };
  ws.onmessage = (e) => me.got.push(e.data === 'pong' ? 'pong' : JSON.parse(e.data));
  ws.onclose = (e) => { me.shut = e.code || 1; res(me); };
  ws.onerror = () => {};
  ws.onopen = () => res(me);
  people.push(me);
});
// Chosen once, so that a run across the full ten minutes stays in one circle.
const START = Math.ceil((Date.now() + 1000) / K) * K, next = () => START;
const state = (o = {}) => ({ v: 1, s: next(), h: 0, g: -1, p: 4, w: 'mira', d: '0000', ...o });
const last = (p, t) => p.got.filter((m) => m.t === t).at(-1);
try {
  for (let i = 0; i < 100; i++) { try { if ((await get(`v=1&s=${next()}`)).ok) break; } catch {} await wait(250); }
  const S = next(), first = await (await get(`v=1&s=${S}`)).json();
  ok('says nobody is there when nobody is', first.here === 0 && Math.abs(first.now - Date.now()) < 3000);
  ok('answers only the app', (await get(`v=1&s=${S}`, 'https://example.com')).status === 403 && (await get('v=1&s=9')).status === 400);
  ok('nor lets other pages sit down', (await sit('9.9.9.9', 'https://example.com')).shut > 0);

  const a = await sit(), b = await sit();
  a.say(state()); await wait(150);
  b.say(state({ p: 3, w: 'tobi', d: '1203' })); await wait(200);
  ok('the second sees who was there, the first sees who came', last(b, 'hi').folk.length === 1 && last(b, 'hi').folk[0].w === 'mira' && last(a, 'p').w === 'tobi' && last(a, 'p').d === '1203');
  a.say(state({ h: 1 })); await wait(150);
  ok('a breath arrives', last(b, 'p').h === 1 && last(b, 'p').id === last(a, 'hi').id);
  a.say(state({ g: 2 })); await wait(150);
  ok('a gift arrives', last(b, 'p').g === 2);
  a.say('ping'); await wait(100);
  ok('answers a ping', a.got.at(-1) === 'pong');
  ok('nothing but the agreed things is passed on', Object.keys(last(b, 'p')).sort().join() === 'd,g,h,id,p,s,t,w');
  await wait(4100);
  ok('counts them', (await (await get(`v=1&s=${S}`)).json()).here === 2);
  ok('another timetable is another circle', (await (await get(`v=2&s=${S}`)).json()).here === 0);

  a.ws.close(); await wait(250);
  ok('leaving is noticed', last(b, 'x').id === last(a, 'hi').id);

  for (const [n, m] of [['words', state({ w: 'hello there' })], ['anything extra long', JSON.stringify(state()) + ' '.repeat(300)], ['nonsense', '{'], ['a seat that is not there', state({ p: 99 })], ['a circle off the timetable', state({ s: next() + 5 })], ['nothing', 'null']]) {
    const c = await sit('11.0.0.1'); c.say(m); await wait(150);
    ok(`shows out ${n}`, c.shut === 1008);
  }
  const c = await sit('11.0.0.2'), seen = b.got.length; c.say({ ...state({ p: 6 }), note: 'psst', name: 'Ravi' }); await wait(200);
  ok('drops anything it does not know', b.got.length > seen && !JSON.stringify(b.got).includes('psst') && !JSON.stringify(b.got).includes('Ravi'));
  c.say(state({ p: 6, s: next() - K })); await wait(150);
  ok('no hopping between circles', c.shut === 1008 && last(b, 'x').id === last(c, 'hi').id);

  const f = await sit('11.0.0.3'); f.say(state({ p: 7 })); for (let i = 0; i < 60; i++) f.say(state({ p: 7, h: i % 2 })); await wait(400);
  ok('a flood is cut off, and the others stay', f.shut === 1008 && b.shut === 0);

  const same = []; for (let i = 0; i < 41; i++) same.push(await sit('12.0.0.1'));
  ok('one place cannot fill the lake', same.filter((q) => !q.shut).length === 40);
  same.forEach((q) => q.ws.close()); await wait(200);

  const many = await Promise.all(Array.from({ length: 13 }, (_, i) => sit('13.0.0.' + i)));
  for (const q of many) { q.say(state({ p: 5 })); await wait(25); }
  await wait(300);
  const size = many.map((q) => last(q, 'hi').folk.length);
  ok('a full circle opens a second one', Math.max(...size) === 11 && size.at(-1) === 1 && size.filter((n) => n === 0).length === 1);
} catch (e) {
  ok('ran to the end: ' + e.stack, false);
}
for (const p of people) p.ws.close();
process.kill(-dev.pid, 'SIGTERM');
if (failed) console.log(log.slice(-1500));
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
