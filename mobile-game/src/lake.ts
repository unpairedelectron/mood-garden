// Sitting by the lake with other people from the phone app, through the small
// server in server/. Nothing is asked of it until you look at the circle or sit
// down in one, and it is told only what the others need to see you breathe.

import { isPerson } from './cast';
import type { Friend } from './friends';
import { clock, setClock, TIMETABLE } from './session';

const HOME: string = import.meta.env.MODE === 'hosted' ? '' : ((import.meta.env.VITE_LAKE as string | undefined) ?? '').replace(/\/$/, '');
type Ring = [number, number, number, number];
interface Seen { id: string; s: number; h: number; g: number; p: number; w: string; d: string }
const whole = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const sane = (q: unknown): q is Seen => {
  const o = q as Seen;
  return !!o && typeof o.id === 'string' && o.id.length < 40 && typeof o.s === 'number' && Number.isFinite(o.s) && whole(o.h, 0, 1) && whole(o.g, -1, 5) && whole(o.p, 1, 21) && isPerson(o.w) && /^\d{4}$/.test(o.d);
};

export class Lake {
  /** This build knows of a lake at all. */
  readonly known = !!HOME;
  me = '';
  folk: Friend[] = [];
  change: () => void = () => {};
  private ws: WebSocket | null = null;
  private mine: Ring | null = null;
  private look: [string, string] = ['mira', '0000'];
  private told = '';
  private sent = 0;
  private tries = 0;
  private again = 0;
  private beat = 0;

  constructor() {
    if (!this.known) return;
    // A phone in a pocket is not sitting by the lake.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.shut();
      else if (this.mine) {
        this.tries = 0;
        this.sit();
      }
    });
  }
  /** Who is there, or null if the lake cannot be reached. Also sets the circle's clock by the lake's. */
  async ask(start: (now: number) => number): Promise<{ here: number; full: boolean } | null> {
    const get = async () => {
      const t = Date.now(), r = await fetch(`${HOME}/here?v=${TIMETABLE}&s=${start(clock())}`, { signal: AbortSignal.timeout(6000), credentials: 'omit', referrerPolicy: 'no-referrer' }), u = Date.now();
      const q = (await r.json().catch(() => null)) as { now?: unknown; here?: unknown; full?: unknown } | null;
      return { off: typeof q?.now === 'number' ? q.now - (t + u) / 2 : null, here: r.ok && typeof q?.here === 'number' ? q.here : null, full: q?.full === true };
    };
    try {
      const was = start(clock());
      let q = await get();
      if (q.off === null) return null;
      setClock(q.off);
      // The phone's own clock was so far out that it asked about the wrong circle.
      if (start(clock()) !== was) q = await get();
      return q.here === null ? null : { here: q.here, full: q.full };
    } catch {
      return null;
    }
  }
  /** Called often. A ring means you are sitting there; null means you have gone. */
  update(ring: Ring | null, who: string, wear: string) {
    if (!this.known) return;
    this.look = [who || 'mira', wear];
    const was = this.mine;
    this.mine = ring;
    if (!ring) {
      if (was) this.shut();
      return;
    }
    if (was && was[0] !== ring[0]) this.shut();
    if (!was || was[0] !== ring[0]) this.tries = 0;
    if (!this.ws) return void (!this.again && !document.hidden && this.sit());
    this.tell();
  }
  private tell() {
    const now = performance.now();
    if (!this.mine || this.ws?.readyState !== WebSocket.OPEN || now - this.sent < 240) return;
    const [s, h, g, p] = this.mine, text = JSON.stringify({ v: TIMETABLE, s, h, g, p, w: this.look[0], d: this.look[1] });
    if (text === this.told) return;
    this.told = text;
    this.sent = now;
    this.ws.send(text);
  }
  private sit() {
    if (this.ws || !this.mine || this.tries > 6) return;
    clearTimeout(this.again);
    this.again = 0;
    let ws: WebSocket;
    try {
      ws = new WebSocket(`${HOME.replace(/^http/, 'ws')}/sit`);
    } catch {
      return void (this.tries = 99);
    }
    this.ws = ws;
    ws.onopen = () => {
      this.sent = -1e9;
      this.told = '';
      this.tell();
      this.beat = window.setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('ping'), 25000);
    };
    ws.onmessage = (e) => this.ws === ws && this.hear(e.data);
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      this.shut();
      // Shown out on purpose: do not knock again. Otherwise the line dropped.
      this.tries = e.code === 1008 ? 99 : this.tries + 1;
      if (this.mine && this.tries <= 6) this.again = window.setTimeout(() => {
        this.again = 0;
        if (!document.hidden) this.sit();
      }, 700 * 2 ** this.tries * (0.7 + Math.random() * 0.6));
    };
  }
  private hear(data: unknown) {
    if (typeof data !== 'string' || data === 'pong') return;
    let m: { t?: string; id?: unknown; folk?: unknown };
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    if (m.t === 'hi' && typeof m.id === 'string' && Array.isArray(m.folk)) {
      this.tries = 0;
      this.me = m.id;
      this.folk = m.folk.filter(sane).slice(0, 21).map((q) => this.friend(q));
    } else if (m.t === 'p' && sane(m)) this.folk = [...this.folk.filter((f) => f.peer !== (m as Seen).id), this.friend(m)].slice(-21);
    else if (m.t === 'x') this.folk = this.folk.filter((f) => f.peer !== m.id);
    else return;
    this.change();
  }
  /** Everyone goes by the lake's clock, so nobody's is ahead. */
  private friend(q: Seen): Friend {
    return { peer: q.id, uid: '', name: 'Somebody', at: '~lake', x: 0, z: 0, code: '', grove: null, ring: { start: q.s, held: q.h === 1, gift: q.g, seat: q.p, stamp: 0, skew: 0 }, emote: null, who: isPerson(q.w) ? q.w : '', wear: q.d, pose: [0, 0, 0] };
  }
  private shut() {
    clearInterval(this.beat);
    clearTimeout(this.again);
    this.again = 0;
    const ws = this.ws;
    this.ws = null;
    this.told = '';
    ws?.close(1000);
    if (!this.folk.length) return;
    this.folk = [];
    this.change();
  }
}
