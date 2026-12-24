// The lake: a very small server where people who use the phone app sit in the
// same circle. It passes breaths round and forgets everyone the moment they go.

import { DurableObject } from 'cloudflare:workers';
import { FULL, Patience, read, seatIn, type Told } from './rules';

interface Env {
  LAKE: DurableObjectNamespace<Lake>;
}
/** Kept with a connection, and gone with it. `b` is one of 65,536 buckets an address falls into: enough to stop one place filling the lake, too little to say who anyone is. */
interface Who { id: string; b: number; at: number; c: string; t: Told | null }

// Phones on one mobile network often share an address, so the limit from one place is generous.
const PLACES = 8, FROM_ONE = 40, SILENT = 75_000;
/** The phone app's own pages, and a computer someone is developing on. */
const OURS = /^(https:\/\/localhost|capacitor:\/\/localhost|http:\/\/localhost(:\d+)?|http:\/\/127\.0\.0\.1(:\d+)?)$/;

export class Lake extends DurableObject<Env> {
  private patience = new WeakMap<WebSocket, Patience>();
  private swept = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Answered without waking the lake up.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  private who(ws: WebSocket) {
    return ws.deserializeAttachment() as Who;
  }
  private open() {
    return this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN);
  }
  private sizes() {
    const n = new Map<string, number>();
    for (const ws of this.open()) {
      const c = this.who(ws).c;
      if (c) n.set(c, (n.get(c) ?? 0) + 1);
    }
    return n;
  }
  private tell(circle: string, message: object, but?: WebSocket) {
    const text = JSON.stringify(message);
    for (const ws of this.open()) if (ws !== but && this.who(ws).c === circle) try {
      ws.send(text);
    } catch {
      // It is closing; its own goodbye follows.
    }
  }
  /** Let go of phones that went quiet without saying goodbye. */
  private sweep(now: number) {
    if (now - this.swept < 20_000) return;
    this.swept = now;
    for (const ws of this.open()) {
      const last = Math.max(this.who(ws).at, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0);
      if (now - last > SILENT) this.gone(ws, 1001);
    }
  }
  private gone(ws: WebSocket, code: number) {
    const q = this.who(ws);
    if (q.c) {
      ws.serializeAttachment({ ...q, c: '' });
      this.tell(q.c, { t: 'x', id: q.id }, ws);
    }
    try {
      ws.close(code);
    } catch {
      // Already closed.
    }
  }

  /** How many sit in the circle you would join. -1 when there is no room here. */
  async here(v: number, s: number): Promise<number> {
    this.sweep(Date.now());
    if (this.open().length >= FULL) return -1;
    const n = this.sizes();
    return n.get(seatIn(n, v, s)) ?? 0;
  }
  async fetch(req: Request): Promise<Response> {
    const now = Date.now(), b = Number(req.headers.get('x-bucket'));
    this.sweep(now);
    const all = this.open();
    if (all.length >= FULL) return new Response('full', { status: 503 });
    if (all.filter((ws) => this.who(ws).b === b).length >= FROM_ONE) return new Response('enough', { status: 429 });
    const [theirs, ours] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(ours);
    ours.serializeAttachment({ id: crypto.randomUUID().slice(0, 13), b, at: now, c: '', t: null } satisfies Who);
    return new Response(null, { status: 101, webSocket: theirs });
  }
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const now = Date.now(), q = this.who(ws);
    let p = this.patience.get(ws);
    if (!p) this.patience.set(ws, (p = new Patience(now)));
    if (!p.allows(now)) return this.gone(ws, 1008);
    const t = read(raw, now);
    // One circle for as long as you are connected.
    if (!t || (q.t && (q.t.s !== t.s || q.t.v !== t.v))) return this.gone(ws, 1008);
    this.sweep(now);
    if (!q.c) {
      if (q.t) return; // already let go
      const c = seatIn(this.sizes(), t.v, t.s);
      const folk = this.open().map((o) => this.who(o)).filter((o) => o.c === c && o.t).map((o) => ({ id: o.id, ...o.t }));
      ws.serializeAttachment({ ...q, at: now, c, t } satisfies Who);
      ws.send(JSON.stringify({ t: 'hi', id: q.id, folk }));
      return this.tell(c, { t: 'p', id: q.id, ...pub(t) }, ws);
    }
    ws.serializeAttachment({ ...q, at: now, t } satisfies Who);
    this.tell(q.c, { t: 'p', id: q.id, ...pub(t) }, ws);
  }
  async webSocketClose(ws: WebSocket) {
    this.gone(ws, 1000);
  }
  async webSocketError(ws: WebSocket) {
    this.gone(ws, 1011);
  }
}
const pub = ({ s, h, g, p, w, d }: Told) => ({ s, h, g, p, w, d });

async function bucket(ip: string) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip)));
  return (h[0] << 8) | h[1];
}
/** Asked often, answered from memory for a few seconds. */
const lately = new Map<string, [number, number]>();

export default {
  async fetch(req, env) {
    const url = new URL(req.url), from = req.headers.get('origin') ?? '', cors = { 'access-control-allow-origin': from, vary: 'origin', 'cache-control': 'no-store' };
    if (req.method !== 'GET') return new Response(null, { status: 405 });
    if (!OURS.test(from)) return new Response(null, { status: 403 });
    if (url.pathname === '/here') {
      const v = Number(url.searchParams.get('v')), s = Number(url.searchParams.get('s')), now = Date.now(), key = `${v}/${s}`;
      if (!Number.isInteger(v) || v < 1 || v > 99 || !Number.isInteger(s) || Math.abs(s - now) > 36e5) return new Response(null, { status: 400, headers: cors });
      let n = lately.get(key);
      if (!n || now - n[0] > 4000) {
        let k = -1;
        for (let i = 0; i < PLACES && k < 0; i++) k = await env.LAKE.getByName(`lake-${i}`).here(v, s);
        if (lately.size > 50) lately.clear();
        lately.set(key, (n = [now, k]));
      }
      return Response.json({ now: Date.now(), here: Math.max(0, n[1]), full: n[1] < 0 }, { headers: cors });
    }
    if (url.pathname === '/sit') {
      if (req.headers.get('upgrade') !== 'websocket') return new Response(null, { status: 426 });
      const b = await bucket(req.headers.get('cf-connecting-ip') ?? '');
      for (let i = 0; i < PLACES; i++) {
        // The address itself goes no further than this.
        const r = await env.LAKE.getByName(`lake-${i}`).fetch('https://lake/', { headers: { upgrade: 'websocket', 'x-bucket': String(b) } });
        if (r.status !== 503) return r;
      }
      return new Response('full', { status: 503 });
    }
    return new Response(null, { status: 404 });
  },
} satisfies ExportedHandler<Env>;
