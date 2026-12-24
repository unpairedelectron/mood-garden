// Visiting. A whole forest packs into a short code that can be pasted anywhere;
// where the page is hosted with live rooms, friends also see each other walk.
// Nothing a visitor does can change a forest, and notes on trees never leave it.

import { BUILDS } from './builds';
import { isPerson, type PersonId } from './cast';
import { pack, unpack, type Sent } from './kind';
import { MOODS } from './moods';
import { GLADES } from './realm';
import { freshSave, type BuildSave, type Save, type TreeSave } from './state';
import { dry } from './terrain';
import { wearCode } from './wearing';

export interface Grove { name: string; by: string; trees: TreeSave[]; builds: BuildSave[]; glades: string[] }

const RANGE = 80;
export const clean = (s: unknown, max: number) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{M}\p{N} '’.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const sum = (b: ArrayLike<number>, n: number) => {
  let s = 7;
  for (let i = 0; i < n; i++) s = (s * 31 + b[i]) & 255;
  return s;
};

/** version, glade bits (2), name, by, trees (5 bytes each), builds (5 bytes each), checksum. */
export function encodeGrove(s: Save): string {
  const out: number[] = [1];
  const bits = GLADES.reduce((b, g, i) => b | (s.glades.includes(g.id) ? 1 << i : 0), 0);
  out.push(bits & 255, bits >> 8);
  const te = new TextEncoder();
  for (const t of [clean(s.forestName, 24), clean(s.nick, 16)]) {
    const b = te.encode(t);
    out.push(b.length, ...b);
  }
  const spot = (x: number, z: number, rot: number) => {
    const q = (v: number) => Math.max(0, Math.min(4095, Math.round(((v + RANGE) / (RANGE * 2)) * 4095)));
    const a = q(x), b = q(z);
    out.push(a >> 4, ((a & 15) << 4) | (b >> 8), b & 255, Math.round((((rot % 6.2831853) + 6.2831853) % 6.2831853) / 6.2831853 * 255));
  };
  out.push(Math.min(255, s.trees.length));
  for (const t of s.trees.slice(0, 255)) {
    out.push((MOODS.findIndex((m) => m.id === t.mood) << 5) | Math.round(Math.min(1, t.growth) * 31));
    spot(t.x, t.z, t.rot);
  }
  out.push(Math.min(255, s.builds.length));
  for (const b of s.builds.slice(0, 255)) {
    out.push(BUILDS.findIndex((d) => d.kind === b.kind));
    spot(b.x, b.z, b.rot);
  }
  out.push(sum(out, out.length));
  return 'MG1' + btoa(String.fromCharCode(...out)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Returns null for anything that is not a complete, valid forest code. */
export function decodeGrove(code: unknown): Grove | null {
  if (typeof code !== 'string' || code.length > 6000) return null;
  const m = /MG1([A-Za-z0-9_-]+)/.exec(code.replace(/\s+/g, ''));
  if (!m) return null;
  try {
    const raw = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
    const b = Uint8Array.from(raw, (c) => c.charCodeAt(0));
    if (b[0] !== 1 || sum(b, b.length - 1) !== b[b.length - 1]) return null;
    let i = 1;
    const need = (n: number) => {
      if (i + n > b.length - 1) throw new Error('short');
    };
    need(2);
    const bits = b[i++] | (b[i++] << 8);
    const text = (max: number) => {
      need(1);
      const n = b[i++];
      need(n);
      i += n;
      return clean(new TextDecoder().decode(b.subarray(i - n, i)), max);
    };
    const name = text(24), by = text(16);
    const spot = () => {
      const a = (b[i] << 4) | (b[i + 1] >> 4), c = ((b[i + 1] & 15) << 8) | b[i + 2], rot = (b[i + 3] / 255) * 6.2831853;
      i += 4;
      const [x, z] = dry((a / 4095) * RANGE * 2 - RANGE, (c / 4095) * RANGE * 2 - RANGE, 0.6);
      return { x, z, rot };
    };
    const trees: TreeSave[] = [], builds: BuildSave[] = [];
    need(1);
    const nt = b[i++];
    need(nt * 5);
    for (let k = 0; k < nt; k++) {
      const h = b[i++], mood = MOODS[h >> 5];
      if (!mood) return null;
      trees.push({ id: k + 1, mood: mood.id, note: '', planted: 0, growth: (h & 31) / 31, ...spot() });
    }
    need(1);
    const nb = b[i++];
    need(nb * 5);
    const count = new Map<string, number>();
    for (let k = 0; k < nb; k++) {
      const d = BUILDS[b[i++]];
      if (!d) return null;
      const at = spot(), n = (count.get(d.kind) ?? 0) + 1;
      count.set(d.kind, n);
      if (n <= d.max) builds.push({ id: k + 1, kind: d.kind, made: 0, ...at });
    }
    return { name, by, trees, builds, glades: GLADES.filter((g, k) => g.id === 'home' || bits & (1 << k)).map((g) => g.id) };
  } catch {
    return null;
  }
}
/** A grove as something the world can show. It is never written to storage. */
export function asSave(g: Grove, mine: Save): Save {
  return { ...freshSave(), trees: g.trees, builds: g.builds, glades: g.glades, forestName: g.name, nick: g.by, settings: mine.settings, sound: mine.sound, tutorial: 9, px: 0, pz: 8 };
}

// ------------------------------------------------------------------- live
interface Peer { peer: string; by: string | null; isMe: boolean; sameTab: boolean; kind: string; presence: Readonly<Record<string, unknown>> }
interface Room { presence(p: Record<string, unknown>): Promise<void>; peers(): readonly Peer[]; onPeers(f: (c: { peers: readonly Peer[] }) => void, e?: (e: unknown) => void): () => void; connected(): boolean }
interface Doc { set(d: Record<string, unknown>): Promise<unknown>; delete(): Promise<unknown> }
interface Snap { id: string; exists: boolean; data(): Record<string, unknown> }
interface Db { doc(p: string): Doc; collection(p: string): { onSnapshot(f: (s: { docs: Snap[] }) => void, e?: (e: unknown) => void): () => void } }
interface Ui { share(o: { at: HTMLElement; change(s: { open?: boolean } | null): void }): Promise<{ set(s: { open: boolean }): void } | null> }
export interface Host { use(n: 'room'): Promise<Room | null>; use(n: 'db'): Promise<Db | null>; use(n: 'ui'): Promise<Ui | null>; use(n: 'user'): Promise<{ id(): Promise<string | null> } | null>; use(n: 'downloads'): Promise<{ save(o: { filename: string; data: Blob }): Promise<unknown> } | null> }
export const host = () => (window as unknown as { claude?: Host }).claude;

/** Someone sitting in a circle. `skew` is how far their clock is ahead of yours, in ms. */
export interface Ring { start: number; held: boolean; gift: number; seat: number; stamp: number; skew: number }
export interface Friend { peer: string; /** Their own page, if it is known. */ uid: string; name: string; /** Whose forest they are walking in. */ at: string; x: number; z: number; code: string; grove: Grove | null; ring: Ring | null; emote: [string, number] | null; who: PersonId | ''; /** What they wear, and how they sit: kind, height of the seat, which way. */ wear: string; pose: [number, number, number] }
export interface Saved { id: string; grove: Grove }
const num = (v: unknown, lim: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0);

export class Friends {
  friends: Friend[] = [];
  saved: Saved[] = [];
  me = '';
  /** Everything lying on other people's pages, and which of yours have been found. */
  sent: Sent[] = [];
  thanks: string[] = [];
  /** Live rooms exist here and this viewer is in one. */
  live = false;
  change: () => void = () => {};
  /** A channel has just connected: publish again. */
  ready: () => void = () => {};
  emote: (f: Friend, kind: string) => void = () => {};
  private room: Room | null = null;
  private db: Db | null = null;
  uid: string | null = null;
  private muted = new Set<string>();
  private seen = new Map<string, number>();
  private cache = new Map<string, { code: string; grove: Grove | null }>();
  private lastSaved = '';
  private told = '';
  private wait = 0;

  async start() {
    const c = host();
    if (!c?.use) return;
    void c.use('room').then((r) => {
      if (!r) return;
      this.room = r;
      this.lastSaved = this.told = '';
      this.ready();
      r.onPeers(({ peers }) => this.read(peers), () => {
        this.live = false;
        this.friends = [];
        this.change();
      });
    }).catch(() => {});
    const [db, user] = await Promise.all([c.use('db').catch(() => null), c.use('user').catch(() => null)]);
    this.db = db;
    this.uid = (await user?.id()) ?? null;
    if (db && this.uid) {
      this.lastSaved = '';
      this.ready();
    }
    db?.collection('groves').onSnapshot((s) => {
      const others = s.docs.filter((d) => d.id !== this.uid);
      this.sent = others.slice(0, 400).flatMap((d) => unpack(d.id, d.data().g));
      this.thanks = this.uid ? others.slice(0, 400).flatMap((d) => { const k = d.data().k; return Array.isArray(k) ? k.filter((q): q is string => typeof q === 'string' && q.startsWith(`${this.uid}:`)).slice(0, 60) : []; }) : [];
      this.saved = others.filter((d) => typeof d.data().f === 'string').slice(0, 60).flatMap((d) => {
        const grove = decodeGrove(d.data().f);
        return grove ? [{ id: d.id, grove }] : [];
      });
      this.change();
    }, () => {});
  }
  private read(peers: readonly Peer[]) {
    const mine = peers.find((p) => p.sameTab);
    if (mine) this.me = mine.peer;
    this.live = !!mine;
    this.friends = peers.filter((p) => !p.sameTab && p.kind === 'viewer' && typeof p.presence.n === 'string' && !this.muted.has(p.peer)).slice(0, 24).map((p) => {
      const q = p.presence, code = typeof q.f === 'string' ? q.f : '';
      let hit = this.cache.get(p.peer);
      if (!hit || hit.code !== code) this.cache.set(p.peer, (hit = { code, grove: code ? decodeGrove(code) : null }));
      const e = Array.isArray(q.e) && typeof q.e[0] === 'string' && typeof q.e[1] === 'number' ? ([q.e[0], q.e[1]] as [string, number]) : null;
      const f: Friend = { peer: p.peer, uid: p.by && this.saved.some((s) => s.id === p.by) ? p.by : '', name: clean(q.n, 16) || 'A friend', at: typeof q.at === 'string' && q.at ? q.at : p.peer, x: num(q.x, 215), z: num(q.z, 215), code, grove: hit.grove, ring: this.ringOf(p.peer, q.b), emote: e, who: isPerson(q.c) ? q.c : '', wear: typeof q.w === 'string' ? q.w.slice(0, 4) : '0000', pose: Array.isArray(q.s) ? [Math.round(num(q.s[0], 4)) || 0, Math.max(0, num(q.s[1], 1)), num(q.s[2], 7)] : [0, 0, 0] };
      if (e) {
        const was = this.seen.get(p.peer);
        this.seen.set(p.peer, e[1]);
        if (was !== undefined && was !== e[1]) this.emote(f, e[0]);
      } else if (!this.seen.has(p.peer)) this.seen.set(p.peer, 0);
      return f;
    });
    this.change();
  }
  private rings = new Map<string, Ring>();
  private ringOf(peer: string, v: unknown): Ring | null {
    const ok = Array.isArray(v) && v.length === 5 && v.every((n) => typeof n === 'number' && Number.isFinite(n));
    if (!ok) return this.rings.delete(peer), null;
    const [start, held, gift, seat, stamp] = v as number[], was = this.rings.get(peer);
    if (Math.abs(start - Date.now()) > 36e5) return null;
    const r: Ring = { start, held: held === 1, gift: Math.max(-1, Math.min(5, Math.round(gift))), seat: Math.max(1, Math.min(21, Math.round(seat))), stamp, skew: was?.stamp === stamp ? was.skew : Math.max(was?.skew ?? -1e9, stamp - Date.now()) };
    this.rings.set(peer, r);
    return r;
  }
  mute(peer: string) {
    this.muted.add(peer);
    this.friends = this.friends.filter((f) => f.peer !== peer);
    this.change();
  }
  send(kind: string) {
    void this.room?.presence({ e: [kind, Date.now()] }).catch(() => {});
  }
  /** Tell friends where you are, a few times a second at most. Nothing is sent until you open your forest or visit one. */
  /** How you are sitting: kind, height, which way. */
  pose: [number, number, number] = [0, 0, 0];
  /** The circle you are sitting in: when it began, whether you are breathing in, what you give, which seat. */
  ring: [number, number, number, number] | null = null;
  private ringed = '';
  update(dt: number, home: Save, at: string, x: number, z: number) {
    this.wait -= dt;
    if (this.wait > 0 || !this.room) return;
    this.wait = 0.15;
    const here = home.open || at;
    // Among strangers nobody has a name.
    const s = here ? { n: at.startsWith('~') ? 'Somebody' : clean(home.nick, 16) || 'A friend', at: at || null, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, c: home.who || null, w: wearCode(home.wear), s: this.pose } : { n: null, c: null, w: null, s: null, at: null, x: null, z: null, f: null };
    const told = JSON.stringify(this.ring);
    if (told !== this.ringed) {
      this.ringed = told;
      void this.room.presence({ b: this.ring ? [...this.ring, Date.now()] : null }).catch(() => {});
    }
    const key = JSON.stringify(s);
    if (key === this.told) return;
    this.told = key;
    void this.room.presence(s).catch(() => {});
  }
  /** There are pages here to leave something on. */
  get post() {
    return !!this.db && !!this.uid;
  }
  /** Offer the current state of your forest (or withdraw it). */
  publish(home: Save) {
    const code = home.open ? encodeGrove(home) : '', now = Date.now();
    // What you left for others, and which gifts reached you. Never a name.
    const g = pack(home.left.filter((q) => q.to && now - q.at < 60 * 864e5)), k = home.had.filter((q) => !q.startsWith('code:')).slice(-40), key = code + JSON.stringify([g, k]);
    if (key === this.lastSaved) return;
    const first = !this.lastSaved, any = !!code || g.length > 0 || k.length > 0;
    this.lastSaved = key;
    this.told = '';
    void this.room?.presence({ f: code || null }).catch(() => {});
    if (!this.db || !this.uid) return;
    const doc = this.db.doc(`groves/${this.uid}`);
    // People who may not write here still have the live room and the code.
    if (any) void doc.set({ ...(code ? { f: code } : {}), ...(g.length ? { g } : {}), ...(k.length ? { k } : {}), t: now }).catch(() => {});
    else if (!first) void doc.delete().catch(() => {});
  }
}
