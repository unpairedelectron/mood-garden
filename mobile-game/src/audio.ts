// Sound: recorded fire, crickets, birds, water and wind; a slow score that gains
// one instrument for each kind of feeling that has grown; fireside tunes; and
// synthesised calls, rain and footsteps by surface.

import type { MoodId } from './moods';
import { birdFor, type Feel } from './memory';
import { Jukebox, type Player, type Tune } from './tunes';

const ASSETS = `${import.meta.env.BASE_URL}assets/sound/`;
type Loop = 'fire' | 'night' | 'birds' | 'stream' | 'wind';
/** Seconds of overlap where a recording meets its own beginning. */
const SEAM = 2.2;

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
// D major: D – Bm7 – Gmaj7 – Asus
const CHORDS = [
  [50, 57, 62, 66, 69],
  [47, 54, 59, 62, 66],
  [43, 50, 55, 59, 66],
  [45, 52, 57, 62, 64],
];
const PENTA = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86];
const FLUTE = [
  [[0, 81, 3], [4, 78, 2], [6, 76, 2]],
  [[0, 78, 4], [5, 74, 3]],
  [[1, 79, 2], [3, 78, 2], [5, 74, 3]],
  [[0, 76, 3], [4, 81, 4]],
];
const CELLO = [54, 50, 47, 52];
const BEAT = 60 / 66;
const STEP = BEAT / 2;

type Layer = MoodId | 'pad';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private reverb!: ConvolverNode;
  private layers = {} as Record<Layer, GainNode>;
  private layerTarget: Record<Layer, number> = { pad: 1, joy: 0, calm: 0, love: 0, hope: 0, courage: 0, sorrow: 0 };
  private noise!: AudioBuffer;
  private wind!: { gain: GainNode; filter: BiquadFilterNode };
  private fall!: GainNode;
  private sea!: GainNode;
  private rain!: GainNode;
  private nextStep = 0;
  private step = 0;
  private timer = 0;
  private volMaster = 0.8;
  private volMusic = 0.8;
  private chirpIn = 2;
  private cricketIn = 1;
  private crackleIn = 0;
  private owlIn = 9;
  private frogIn = 3;
  private flutterAt = 0;
  private leaves!: { gain: GainNode; filter: BiquadFilterNode };
  private drops!: GainNode;
  private intensity = 0;
  private loops: Partial<Record<Loop, { buf: AudioBuffer; gain: GainNode; pan: StereoPannerNode; next: number }>> = {};
  private voices: Partial<Record<Player, { buf: AudioBuffer; notes: [number, number, number][] }>> = {};
  /** Everything outdoors; walls muffle it. */
  private air!: GainNode;
  private walls!: BiquadFilterNode;
  private score!: GainNode;
  private stage!: GainNode;
  private box!: BiquadFilterNode;
  private juke = new Jukebox();
  private tune: { q: Tune; at: number; i: number } | null = null;
  private tuneIn = -1;
  private wanted = false;
  /** Told whenever a new piece begins, or null when the music stops. */
  onTune: (name: string | null) => void = () => {};

  get ready() {
    return !!this.ctx;
  }

  /** Must be called from a user gesture. */
  start() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.volMaster;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3;
    this.master.connect(comp).connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.volMusic * 0.9;
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.9;
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);

    // Noise source shared by wind, sea, rain and footsteps.
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < nd.length; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.04 * w) / 1.04;
      nd[i] = w * 0.5 + last * 6;
    }
    // Algorithmic hall: decaying stereo noise as the impulse response.
    const len = Math.floor(ctx.sampleRate * 3.4);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6) * (i < 400 ? i / 400 : 1);
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    this.reverb.connect(wet).connect(this.musicBus);
    this.air = ctx.createGain();
    this.walls = ctx.createBiquadFilter();
    this.walls.type = 'lowpass';
    this.walls.frequency.value = 20000;
    this.air.connect(this.walls).connect(this.master);
    this.score = ctx.createGain();
    this.score.connect(this.musicBus);
    this.score.connect(this.reverb);
    // Fireside players, a little to the room; a radio sounds like a radio.
    this.stage = ctx.createGain();
    this.box = ctx.createBiquadFilter();
    this.box.type = 'lowpass';
    this.box.frequency.value = 20000;
    const room = ctx.createGain();
    room.gain.value = 0.32;
    this.stage.connect(this.box).connect(this.musicBus);
    this.box.connect(room).connect(this.reverb);

    (Object.keys(this.layerTarget) as Layer[]).forEach((k) => {
      const g = ctx.createGain();
      g.gain.value = k === 'pad' ? 1 : 0;
      g.connect(this.score);
      this.layers[k] = g;
    });

    const loop = (filterType: BiquadFilterType, freq: number, q: number) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(this.air);
      src.start(0, Math.random() * 2);
      return { gain, filter };
    };
    this.wind = loop('bandpass', 420, 0.5);
    this.sea = loop('lowpass', 520, 0.3).gain;
    this.fall = loop('bandpass', 900, 0.35).gain;
    this.rain = loop('highpass', 2400, 0.4).gain;
    this.leaves = loop('bandpass', 3200, 0.35);
    this.drops = loop('bandpass', 900, 0.5).gain;

    this.nextStep = ctx.currentTime + 0.3;
    this.timer = window.setInterval(() => this.schedule(), 90);
    void this.record();
  }
  /** Fetch the recordings; until each arrives its synthesised stand-in plays. */
  private async record() {
    const ctx = this.ctx!, get = async (n: string) => ctx.decodeAudioData(await (await fetch(`${ASSETS}${n}.mp3`)).arrayBuffer());
    await Promise.all((['fire', 'night', 'birds', 'stream', 'wind'] as Loop[]).map(async (n) => {
      try {
        const buf = await get(n), gain = ctx.createGain(), pan = ctx.createStereoPanner();
        gain.gain.value = 0;
        gain.connect(pan).connect(n === 'fire' ? this.sfxBus : this.air);
        this.loops[n] = { buf, gain, pan, next: 0 };
      } catch {
        /* the stand-in carries on */
      }
    }));
    this.voices.uke = { buf: this.pluck([55, 60, 65, 70, 75, 81]), notes: [55, 60, 65, 70, 75, 81].map((m, i) => [m, i * 2.4, 2.3]) };
    try {
      const notes = (await (await fetch(`${ASSETS}notes.json`)).json()) as Record<Player, [number, number, number][]>;
      for (const n of Object.keys(notes) as Player[]) this.voices[n] = { buf: await get(n), notes: notes[n] };
    } catch {
      /* music keeps to what it has */
    }
  }
  /** Nylon strings, one after another: a burst of noise ringing in a loop as long as the note. */
  private pluck(midis: number[]): AudioBuffer {
    const ctx = this.ctx!, sr = ctx.sampleRate, buf = ctx.createBuffer(1, Math.ceil(midis.length * 2.4 * sr), sr), out = buf.getChannelData(0);
    midis.forEach((m, k) => {
      const period = sr / mtof(m) - 0.5, n = Math.floor(period), frac = period - n, line = new Float32Array(n + 1), base = Math.floor(k * 2.4 * sr);
      let lp = 0, prev = 0, body = 0, body2 = 0;
      for (let i = 0; i <= n; i++) line[i] = lp += ((Math.random() * 2 - 1) * (1 - Math.abs((i / n) * 2 - 1) * 0.4) - lp) * 0.42; // soft fingertip
      for (let i = 0; i < 2.3 * sr; i++) {
        const j = i % (n + 1), a = line[j], b = line[(j + 1) % (n + 1)], s = a + (b - a) * frac;
        line[j] = (s * 0.5 + prev * 0.5) * (m > 72 ? 0.9935 : 0.9965);
        prev = s;
        // A small wooden body: two broad resonances.
        body += (s - body) * 0.09;
        body2 += (body - body2) * 0.02;
        out[base + i] = (s * 0.55 + (body - body2) * 1.1) * Math.min(1, (2.3 * sr - i) / 4000) * 0.8;
      }
    });
    return buf;
  }
  /** One recorded note, moved to pitch from its nearest neighbour. */
  private play(by: Player, out: AudioNode, midi: number, t: number, dur: number, vol: number): boolean {
    const v = this.voices[by];
    if (!v) return false;
    const ctx = this.ctx!, n = v.notes.reduce((b, q) => (Math.abs(q[0] - midi) < Math.abs(b[0] - midi) ? q : b)), rate = Math.pow(2, (midi - n[0]) / 12);
    const s = ctx.createBufferSource(), g = ctx.createGain(), long = by === 'flute' || by === 'cello', len = Math.min(n[2] / rate, long ? dur + 0.35 : Math.max(dur + 0.8, 1.6));
    s.buffer = v.buf;
    s.playbackRate.value = rate;
    const loud = vol * { piano: 0.85, harp: 0.8, flute: 0.4, cello: 0.5, marimba: 0.6, uke: 1.35 }[by];
    g.gain.setValueAtTime(long ? 0 : loud, t);
    if (long) g.gain.linearRampToValueAtTime(loud, t + 0.12);
    g.gain.setTargetAtTime(0, t + len - (long ? 0.35 : 0.5), 0.13);
    s.connect(g).connect(out);
    s.start(t, n[1], n[2]);
    s.stop(t + len + 0.4);
    return true;
  }
  // --------------------------------------------------------------- fireside
  /** Start or stop the music. `radio` gives it the voice of a small speaker. */
  music(on: boolean, radio = false) {
    if (this.box && this.ctx) this.box.frequency.setTargetAtTime(radio ? 3400 : 20000, this.ctx.currentTime, 0.1);
    if (on === this.wanted) return;
    this.wanted = on;
    this.tuneIn = on ? 1.6 : -1;
    if (!on) this.hush();
  }
  get playing() {
    return this.tune?.q.name ?? null;
  }
  /** Whether this piece has a ukulele in it, so someone can be seen playing it. */
  get strings() {
    return !!this.tune?.q.notes.some((n) => n.by === 'uke');
  }
  /** Ask for a piece for ukulele alone. */
  solo() {
    this.hush();
    this.tuneIn = 0.4;
    this.juke.want = 'uke';
  }
  skip() {
    this.hush();
    this.tuneIn = 0.9;
  }
  private hush() {
    if (this.tune) this.onTune(null);
    this.tune = null;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.stage.gain.cancelScheduledValues(t);
    this.stage.gain.setTargetAtTime(0, t, 0.25);
  }
  private perform(dt: number, near: number) {
    const ctx = this.ctx!, t = ctx.currentTime;
    if (!this.wanted) return;
    if (!this.tune) {
      this.tuneIn -= dt;
      if (this.tuneIn > 0 || !this.voices.piano) return;
      this.tune = { q: this.juke.next(), at: t + 0.5, i: 0 };
      this.onTune(this.tune.q.name);
    }
    this.stage.gain.setTargetAtTime(near, t, 0.2);
  }
  private playTune() {
    const T = this.tune, ctx = this.ctx!;
    if (!T) return;
    const beat = 60 / T.q.bpm;
    // After a pause (a call, another app) carry on from here instead of rushing to catch up.
    const next = T.q.notes[T.i];
    if (next && T.at + next.t * beat < ctx.currentTime - 0.3) T.at = ctx.currentTime + 0.1 - next.t * beat;
    for (; T.i < T.q.notes.length; T.i++) {
      const n = T.q.notes[T.i], at = T.at + n.t * beat;
      if (at > ctx.currentTime + 0.4) return;
      this.play(n.by, this.stage, n.midi, Math.max(at, ctx.currentTime), n.d * beat, n.v);
    }
    if (ctx.currentTime > T.at + T.q.beats * beat) {
      this.tune = null;
      this.tuneIn = 5 + Math.random() * 5; // a little quiet, just the fire
      this.onTune(null);
    }
  }

  setVolumes(master: number, music: number) {
    this.volMaster = master;
    this.volMusic = music;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(master, this.ctx.currentTime, 0.1);
    this.musicBus.gain.setTargetAtTime(music * 0.9, this.ctx.currentTime, 0.1);
  }

  /** Which instruments are playing: one per awakened grove. */
  setAwakened(ids: MoodId[], instant = false) {
    (Object.keys(this.layerTarget) as Layer[]).forEach((k) => {
      if (k === 'pad') return;
      this.layerTarget[k] = ids.includes(k) ? 1 : 0;
      if (this.ctx) this.layers[k].gain.setTargetAtTime(this.layerTarget[k] * this.lean[k], this.ctx.currentTime, instant ? 0.3 : 2.5);
    });
    this.intensity = ids.length / 6;
  }
  private lean: Record<MoodId, number> = { joy: 1, calm: 1, love: 1, hope: 1, courage: 1, sorrow: 1 };
  /** The music leans toward what grows round you: those instruments come forward, the others step back. */
  setPlace(f: Feel) {
    this.felt = f;
    for (const k of Object.keys(this.lean) as MoodId[]) {
      const to = 1 + f.much * (Math.min(1, f.mix[k] * 2.6) * 1.25 - 0.8);
      if (Math.abs(to - this.lean[k]) < 0.04) continue;
      this.lean[k] = to;
      if (this.ctx) this.layers[k].gain.setTargetAtTime(this.layerTarget[k] * to, this.ctx.currentTime, 2.2);
    }
  }
  private felt: Feel | null = null;

  suspend(on: boolean) {
    if (!this.ctx) return;
    // Silent whenever the game is not in front; phones may also stop the sound for a call.
    if (on) void this.ctx.suspend().catch(() => {});
    else void this.ctx.resume().catch(() => {});
  }

  // ----------------------------------------------------------------- voices
  private tone(
    out: AudioNode,
    type: OscillatorType,
    freq: number,
    t: number,
    dur: number,
    vol: number,
    attack = 0.01,
    release = 0.3,
    opts: { detune?: number; lp?: number; vibrato?: number; glide?: number } = {},
  ) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (opts.glide) o.frequency.exponentialRampToValueAtTime(opts.glide, t + dur);
    if (opts.detune) o.detune.value = opts.detune;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setTargetAtTime(0, t + Math.max(attack, dur), release / 3);
    let node: AudioNode = o;
    if (opts.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = opts.lp;
      node = o.connect(f);
    }
    if (opts.vibrato) {
      const l = ctx.createOscillator();
      l.frequency.value = 5.2;
      const lg = ctx.createGain();
      lg.gain.value = opts.vibrato;
      l.connect(lg).connect(o.frequency);
      l.start(t);
      l.stop(t + dur + release * 2);
    }
    node.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + release * 2 + 0.1);
  }

  private noiseHit(out: AudioNode, t: number, dur: number, vol: number, type: BiquadFilterType, f0: number, f1 = f0, q = 1) {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 2);
    s.stop(t + dur + 0.05);
  }

  private bell(out: AudioNode, midi: number, t: number, vol: number, len = 2.2) {
    const f = mtof(midi);
    this.tone(out, 'sine', f, t, 0.02, vol, 0.004, len);
    this.tone(out, 'sine', f * 2.76, t, 0.02, vol * 0.25, 0.004, len * 0.4);
    this.tone(out, 'sine', f * 5.4, t, 0.01, vol * 0.08, 0.002, len * 0.15);
  }

  // -------------------------------------------------------------- sequencer
  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    this.playTune();
    for (const l of Object.values(this.loops)) {
      if (l.next > ctx.currentTime + 0.5) continue;
      const at = Math.max(ctx.currentTime, l.next), s = ctx.createBufferSource(), g = ctx.createGain(), off = l.next ? 0 : Math.random() * (l.buf.duration * 0.6), len = l.buf.duration - off;
      s.buffer = l.buf;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(1, at + SEAM);
      g.gain.setValueAtTime(1, at + len - SEAM);
      g.gain.linearRampToValueAtTime(0, at + len);
      s.connect(g).connect(l.gain);
      s.start(at, off);
      l.next = at + len - SEAM;
    }
    if (this.nextStep < ctx.currentTime - 0.5) this.nextStep = ctx.currentTime + 0.05;
    while (this.nextStep < ctx.currentTime + 0.35) {
      this.playStep(this.step, this.nextStep);
      this.step++;
      this.nextStep += STEP;
    }
  }

  private playStep(step: number, t: number) {
    const s = step % 8;
    const bar = Math.floor(step / 8);
    const chord = CHORDS[bar % 4];
    const L = this.layers;
    const on = (k: Layer) => this.layerTarget[k] > 0.5;
    const barLen = BEAT * 4;

    if (s === 0) {
      // Pad: always present, a bare drone in the Quiet that fills out with life.
      const voices = this.intensity > 0 ? chord : [chord[0], chord[1]];
      const v = 0.035 + this.intensity * 0.02;
      for (const n of voices) {
        this.tone(L.pad, 'sine', mtof(n), t, barLen * 0.9, v, 1.6, 2.6);
        this.tone(L.pad, 'triangle', mtof(n), t, barLen * 0.9, v * 0.5, 1.9, 2.6, { detune: 7, lp: 900 });
      }
      if (on('love')) {
        for (const n of [chord[2] + 12, chord[3] + 12]) {
          this.tone(L.love, 'sawtooth', mtof(n), t, barLen * 0.92, 0.022, 1.1, 2.2, { lp: 1300, detune: -6, vibrato: 2 });
          this.tone(L.love, 'sawtooth', mtof(n), t, barLen * 0.92, 0.022, 1.3, 2.2, { lp: 1300, detune: 8 });
        }
      }
      if (on('sorrow')) {
        if (!this.play('cello', L.sorrow, CELLO[bar % 4], t + 0.1, barLen * 0.9, 0.2)) this.tone(L.sorrow, 'sawtooth', mtof(CELLO[bar % 4]), t + 0.1, barLen * 0.85, 0.06, 0.7, 1.8, { lp: 520, vibrato: 2.5 });
      }
      if (on('courage')) this.tone(L.courage, 'triangle', mtof(chord[0] - 12), t, barLen * 0.8, 0.09, 0.05, 1.2, { lp: 300 });
      if (on('hope') && bar % 2 === 0) {
        for (const [st, n, len] of FLUTE[(bar >> 1) % 4]) {
          const tt = t + st * STEP;
          if (this.play('flute', L.hope, n, tt, len * STEP * 0.9, 0.17)) continue;
          this.tone(L.hope, 'sine', mtof(n), tt, len * STEP * 0.85, 0.05, 0.09, 0.5, { vibrato: 5 });
          this.noiseHit(L.hope, tt, 0.12, 0.012, 'bandpass', mtof(n) * 2, mtof(n) * 2, 4);
        }
      }
    }
    if (on('joy')) {
      const arp = [0, 2, 4, 2, 3, 4, 2, 1];
      const n = chord[arp[(s + bar * 3) % 8]] + 12;
      if (!this.play('harp', L.joy, n, t, 0.6, s ? 0.09 : 0.13)) this.tone(L.joy, 'triangle', mtof(n), t, 0.03, 0.05, 0.004, 0.55);
      if (s % 4 === 2 && !this.voices.harp) this.tone(L.joy, 'sine', mtof(n + 12), t + STEP * 0.5, 0.02, 0.02, 0.004, 0.4);
    }
    if (on('calm') && (s === 0 || s === 5) && (bar + s) % 3 !== 2) {
      const n = chord[2 + ((bar + s) % 3)] + 24;
      if (!this.play('piano', L.calm, n - 12, t, 2.6, 0.16)) this.bell(L.calm, n, t, 0.045, 3);
    }
    if (on('courage') && (s === 0 || s === 3 || s === 6)) {
      this.tone(L.courage, 'sine', 95, t, 0.16, s === 0 ? 0.3 : 0.17, 0.004, 0.25, { glide: 42 });
      this.noiseHit(L.courage, t, 0.05, 0.03, 'lowpass', 500);
    }
  }

  // --------------------------------------------------------------- ambience
  /** Per-frame world state -> ambience levels. */
  update(dt: number, w: { day: number; hour: number; trees: number; birds: number; crickets: boolean; water: number; rain: number; wind: number; fire: number; /** -1 left .. 1 right */ firePan: number; inside: boolean; /** How close the music is, 0..1. */ music: number; /** Falling water, 0..1. */ falls: number }) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime, R = this.loops;
    this.perform(dt, w.music);
    this.score.gain.setTargetAtTime(this.tune ? 1 - w.music : 1, t, 0.8);
    this.walls.frequency.setTargetAtTime(w.inside ? 900 : 20000, t, 0.25);
    this.air.gain.setTargetAtTime(w.inside ? 0.6 : 1, t, 0.25);
    const dry = Math.max(0, 1 - w.rain * 2.5), dawn = Math.max(0, 1 - Math.abs(w.hour - 6.5) / 2.5);
    const level = (k: Loop, v: number, s = 0.7) => R[k]?.gain.gain.setTargetAtTime(v, t, s);
    level('fire', w.fire * 2.7, 0.2);
    // Close to a fire the ear settles on it, and the night steps back.
    const hush = 1 - w.fire * 0.4;
    R.fire?.pan.pan.setTargetAtTime(w.firePan * 0.6, t, 0.15);
    level('night', w.day < 0.4 && w.crickets ? (0.4 - w.day) * 0.95 * dry * hush : 0, 2);
    level('birds', w.day > 0.4 ? (0.12 + w.trees * 0.3 + dawn * 0.35) * (0.4 + w.birds * 0.6) * dry : 0, 2);
    level('stream', w.water * w.water * 0.42);
    // Gusts arrive in the open air first, then run through the leaves.
    const gust = (0.5 + 0.5 * Math.sin(t * 0.23) * Math.sin(t * 0.071 + 1.3)) * w.wind;
    const late = (0.5 + 0.5 * Math.sin((t - 0.8) * 0.23) * Math.sin((t - 0.8) * 0.071 + 1.3)) * w.wind;
    level('wind', (0.1 + gust * 0.4) * hush);
    this.wind.gain.gain.setTargetAtTime((0.018 + gust * 0.03) * (R.wind ? 0.4 : 1), t, 0.4);
    this.wind.filter.frequency.setTargetAtTime(300 + gust * 300, t, 0.5);
    this.leaves.gain.gain.setTargetAtTime(w.trees * (0.004 + late * late * 0.022), t, 0.5);
    this.leaves.filter.frequency.setTargetAtTime(2400 + late * 1300, t, 0.6);
    this.sea.gain.setTargetAtTime((R.stream ? 0.4 : 1) * w.water * (0.022 + 0.012 * Math.sin(t * 1.9) * Math.sin(t * 0.7)), t, 0.3);
    this.fall.gain.setTargetAtTime(w.falls * w.falls * (0.16 + 0.015 * Math.sin(t * 2.7)), t, 0.3);
    this.rain.gain.setTargetAtTime(w.rain * 0.045, t, 0.6);
    this.drops.gain.setTargetAtTime(w.rain * (0.03 + w.trees * 0.035), t, 0.6);

    this.chirpIn -= dt;
    if (this.chirpIn <= 0) {
      const chorus = Math.max(0, 1 - Math.abs(w.hour - 6.5) / 2.5); // dawn chorus
      this.chirpIn = ((0.8 + Math.random() * 6) / (0.35 + w.birds + chorus)) * (R.birds ? 2.6 : 1);
      if (w.day > 0.4 && w.rain < 0.35) this.song(t, this.felt ? birdFor(this.felt, Math.random(), Math.random()) : Math.floor(Math.random() * 5), w.hour);
    }
    this.cricketIn -= dt;
    if (this.cricketIn <= 0) {
      this.cricketIn = 0.4 + Math.random() * 0.8;
      if (!R.night && w.day < 0.4 && w.crickets && w.rain < 0.3) {
        const f = 3900 + Math.random() * 600, out = this.panner(Math.random() * 1.6 - 0.8);
        for (let i = 0; i < 4; i++) this.tone(out, 'sine', f, t + i * 0.055, 0.025, 0.006, 0.005, 0.03);
      }
    }
    this.crackleIn -= dt;
    if (this.crackleIn <= 0) {
      // Over the recording: the odd snap and settling log, never twice the same.
      this.crackleIn = R.fire ? 0.15 + Math.random() * Math.random() * 3.2 : 0.03 + Math.random() * Math.random() * 0.5;
      if (w.fire > 0.02) {
        const out = this.panner(w.firePan * 0.6 + (Math.random() - 0.5) * 0.25), big = Math.random() < 0.18, n = big ? 2 + Math.floor(Math.random() * 4) : 1;
        for (let i = 0; i < n; i++) this.noiseHit(out, t + i * (0.02 + Math.random() * 0.05), 0.006 + Math.random() * 0.02, w.fire * (0.03 + Math.random() * (big ? 0.16 : 0.06)), 'bandpass', 1500 + Math.random() * 3600, 1100, 1.6);
        if (big) this.tone(out, 'sine', 190 + Math.random() * 60, t, 0.012, w.fire * 0.05, 0.001, 0.05, { glide: 90 });
        if (Math.random() < 0.16) this.noiseHit(out, t, 0.7 + Math.random() * 0.8, w.fire * 0.012, 'highpass', 4200, 5600, 0.5); // sap hissing
      }
    }
    this.owlIn -= dt;
    if (this.owlIn <= 0) {
      this.owlIn = 16 + Math.random() * 30;
      if (w.day < 0.3 && w.trees > 0.2 && w.rain < 0.3) {
        const out = this.panner(Math.random() * 1.6 - 0.8, true), f = 330 + Math.random() * 60;
        for (const [d, l] of [[0, 0.35], [0.75, 0.12], [0.98, 0.12], [1.2, 0.55]]) this.tone(out, 'sine', f, t + d, l, 0.05, 0.07, 0.18, { vibrato: 4, glide: f * 0.93 });
      }
    }
    this.frogIn -= dt;
    if (this.frogIn <= 0) {
      this.frogIn = 0.7 + Math.random() * 3;
      if (w.day < 0.4 && w.water > 0.15) {
        const out = this.panner(Math.random() * 1.6 - 0.8, true), f = 620 + Math.random() * 500;
        for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) this.tone(out, 'triangle', f, t + i * 0.16, 0.05, 0.018 * w.water, 0.012, 0.06, { glide: f * 1.25 });
      }
    }
  }

  private panner(p: number, wet = false): AudioNode {
    const n = this.ctx!.createStereoPanner();
    n.pan.value = p;
    n.connect(this.sfxBus);
    if (wet) n.connect(this.reverb);
    return n;
  }

  /** Five kinds of song, each with its own phrase, so the forest never sounds like one bird. */
  private song(t: number, kind: number, hour: number) {
    const far = 0.35 + Math.random() * 0.65;
    const out = this.panner(Math.random() * 1.8 - 0.9, true);
    const v = 0.03 * far;
    const n = (f: number, at: number, d: number, to: number, vol = v) => this.tone(out, 'sine', f, t + at, d, vol, Math.min(0.02, d * 0.3), 0.05, { glide: to });
    if (kind === 0) {
      // Robin: a run of quick, wandering whistles.
      let at = 0;
      for (let i = 0; i < 7 + Math.random() * 6; i++) {
        const f = 2600 + Math.random() * 2600;
        n(f, at, 0.05 + Math.random() * 0.12, f * (0.75 + Math.random() * 0.5));
        at += 0.09 + Math.random() * 0.14;
      }
    } else if (kind === 1) {
      // Great tit: two-note see-saw.
      const f = 3300 + Math.random() * 500;
      for (let i = 0; i < 4 + Math.random() * 3; i++) {
        n(f * 1.28, i * 0.34, 0.1, f * 1.26);
        n(f, i * 0.34 + 0.15, 0.13, f * 0.99);
      }
    } else if (kind === 2) {
      // Wood pigeon: five soft, low coos.
      const f = 430 + Math.random() * 40;
      for (const [d, l] of [[0, 0.22], [0.4, 0.5], [1.05, 0.42], [1.65, 0.2], [2, 0.2]]) this.tone(out, 'triangle', f, t + d, l, 0.028 * far, 0.06, 0.12, { lp: 700, glide: f * 0.96 });
    } else if (kind === 3) {
      // Blackbird, richest at dawn and dusk: slow flute phrases with a scratchy end.
      const rich = hour < 9 || hour > 16 ? 5 : 3;
      let at = 0;
      for (let i = 0; i < rich; i++) {
        const f = 1500 + Math.random() * 1100, d = 0.14 + Math.random() * 0.2;
        n(f, at, d, f * (0.85 + Math.random() * 0.35), v * 1.3);
        at += d + 0.06;
      }
      for (let i = 0; i < 4; i++) n(5200 + Math.random() * 1500, at + i * 0.04, 0.02, 4600, v * 0.4);
    } else if (kind === 5) {
      // Nightingale, where somebody has been sad: slow rising pipes, then all at once.
      const f = 2100 + Math.random() * 500;
      for (let i = 0; i < 5; i++) n(f * (1 + i * 0.035), i * 0.3, 0.2, f * (1.02 + i * 0.035), v * (0.5 + i * 0.2));
      for (let i = 0; i < 9; i++) n(i % 2 ? 3900 : 2700, 1.65 + i * 0.075, 0.045, i % 2 ? 3300 : 3000, v * 1.3);
      n(2300, 2.5, 0.22, 1700, v * 1.2);
    } else if (kind === 6) {
      // Woodpecker: a roll on a hollow trunk, quick and then dying away.
      for (let i = 0; i < 15; i++) this.tone(out, 'triangle', 260 + Math.random() * 30, t + i * (0.052 - i * 0.0006), 0.012, 0.075 * far * (1 - i / 19), 0.002, 0.05, { lp: 1500, glide: 170 });
    } else {
      // Cuckoo, now and then.
      if (Math.random() < 0.5) return;
      for (let i = 0; i < 3; i++) {
        this.tone(out, 'sine', 700, t + i * 1.25, 0.14, 0.03 * far, 0.03, 0.12);
        this.tone(out, 'sine', 560, t + i * 1.25 + 0.36, 0.2, 0.03 * far, 0.03, 0.14);
      }
    }
  }
  /** Small birds taking off. */
  flutter() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (t - this.flutterAt < 0.4) return;
    this.flutterAt = t;
    for (let i = 0; i < 11; i++) this.noiseHit(this.sfxBus, t + i * 0.045, 0.04, 0.05 * (1 - i / 13), 'bandpass', 1500 + Math.random() * 500, 800, 0.8);
  }

  // -------------------------------------------------------------------- sfx
  footstep(surface: 'grass' | 'sand' | 'leaves' | 'wood' | 'water', soft: boolean) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const v = (soft ? 0.011 : 0.03) * (0.8 + Math.random() * 0.4);
    if (surface === 'water') {
      this.noiseHit(this.sfxBus, t, 0.26, v * 1.5, 'bandpass', 900 + Math.random() * 300, 380, 0.9);
    } else if (surface === 'sand') {
      this.noiseHit(this.sfxBus, t, 0.12, v, 'bandpass', 700 + Math.random() * 200, 500, 0.7);
    } else if (surface === 'wood') {
      this.tone(this.sfxBus, 'sine', 150 + Math.random() * 30, t, 0.03, v * 1.6, 0.002, 0.09, { glide: 80 });
      this.noiseHit(this.sfxBus, t, 0.05, v * 0.7, 'bandpass', 900, 500, 1.4);
    } else if (surface === 'leaves') {
      for (let i = 0; i < 6; i++) this.noiseHit(this.sfxBus, t + Math.random() * 0.13, 0.025 + Math.random() * 0.04, v * (0.5 + Math.random()), 'bandpass', 2600 + Math.random() * 3200, 2000, 1.4);
      this.tone(this.sfxBus, 'sine', 100, t, 0.03, v * 0.4, 0.003, 0.06, { glide: 60 });
    } else {
      this.noiseHit(this.sfxBus, t, 0.11, v, 'bandpass', 2300 + Math.random() * 900, 1300, 0.8);
      this.tone(this.sfxBus, 'sine', 110, t, 0.03, v * 0.5, 0.003, 0.06, { glide: 60 });
    }
  }
  /** A log settling into the embers. */
  crackle() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseHit(this.sfxBus, t, 0.14, 0.07, 'lowpass', 420, 160, 0.7);
    for (let i = 0; i < 16; i++) this.noiseHit(this.sfxBus, t + 0.08 + Math.random() ** 1.6 * 2.6, 0.012 + Math.random() * 0.02, 0.03 + Math.random() * 0.06, 'bandpass', 1500 + Math.random() * 3800, 1400, 1.6);
  }
  /** Fingers through loose earth: grit, crumbs and a soft push. */
  soil(v: number, side = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, out = this.panner(Math.max(-0.5, Math.min(0.5, side * 2)));
    this.noiseHit(out, t, 0.09 + Math.random() * 0.05, 0.05 + v * 0.05, 'lowpass', 620 + Math.random() * 260, 260, 0.6);
    for (let i = 0; i < 3 + v * 4; i++) this.noiseHit(out, t + Math.random() * 0.09, 0.008 + Math.random() * 0.018, 0.02 + Math.random() * 0.035, 'bandpass', 1300 + Math.random() * 3400, 1100, 1.8);
  }
  /** A seed landing in soft ground. */
  thud() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(this.sfxBus, 'sine', 170, t, 0.02, 0.16, 0.002, 0.12, { glide: 70 });
    this.noiseHit(this.sfxBus, t, 0.08, 0.05, 'lowpass', 700, 240, 0.7);
  }
  /** A heartbeat in the ground, nearer the longer you hold. */
  heart(k: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const [d, v] of [[0, 0.24], [0.19, 0.15]]) this.tone(this.sfxBus, 'sine', 62 + k * 8, t + d, 0.05, v * (0.6 + k * 0.5), 0.012, 0.12, { glide: 44 });
  }
  /** What it sounds like when it comes up: each feeling has its own chord. */
  sprout(i: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, c = [[62, 66, 69, 74, 78], [57, 64, 69, 71, 76], [60, 64, 67, 71, 74], [62, 67, 69, 74, 79], [55, 62, 67, 69, 74], [57, 60, 64, 67, 71]][Math.max(0, i) % 6];
    c.forEach((m, k) => {
      this.play('harp', this.score, m, t + 0.9 + k * 0.34, 2.6, 0.34) || this.bell(this.reverb, m, t + 0.9 + k * 0.34, 0.07, 3);
      this.tone(this.reverb, 'sine', 440 * 2 ** ((m - 81) / 12), t + 0.6 + k * 0.2, 2.6, 0.022, 1.2, 2.4);
    });
  }
  /** Slow breath of someone asleep. */
  snooze(out: boolean) {
    if (this.ctx) this.noiseHit(this.sfxBus, this.ctx.currentTime, out ? 1.5 : 1.1, out ? 0.012 : 0.007, 'bandpass', out ? 620 : 950, out ? 380 : 1200, 0.7);
  }
  /** Cloth: sitting down, getting up, pulling up a blanket. */
  rustle() {
    if (!this.ctx) return;
    for (let i = 0; i < 4; i++) this.noiseHit(this.sfxBus, this.ctx.currentTime + i * 0.09, 0.16, 0.022, 'bandpass', 1500 + Math.random() * 900, 900, 0.6);
  }
  /** Something small found in the grass. */
  found() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [74, 78, 81, 86, 90].forEach((m, i) => this.play('harp', this.score, m, t + i * 0.13, 1.6, 0.35) || this.bell(this.reverb, m, t + i * 0.13, 0.08, 2.4));
  }
  /** A soft shimmer that grows as you come near something hidden. */
  glint(near: number) {
    if (this.ctx) this.bell(this.reverb, 93 + Math.floor(Math.random() * 3) * 2, this.ctx.currentTime, 0.02 + near * 0.05, 1.4);
  }
  pour() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 26; i++) this.tone(this.sfxBus, 'sine', 500 + i * 26 + Math.random() * 240, t + i * 0.065, 0.02, 0.012, 0.004, 0.05, { glide: 900 + i * 30 });
    this.noiseHit(this.sfxBus, t, 1.7, 0.02, 'bandpass', 1800, 2600, 0.7);
  }
  /** One mallet blow while something is being built. */
  knock() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(this.sfxBus, 'triangle', 240 + Math.random() * 90, t, 0.02, 0.09, 0.001, 0.07, { glide: 130 });
    this.noiseHit(this.sfxBus, t, 0.03, 0.06, 'bandpass', 1500 + Math.random() * 500, 900, 1.2);
  }
  /** A standing stone answers: a low note with a slow ring to it. */
  sing(i: number, long = 3.4) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, m = [50, 57, 62, 64, 66, 69, 74][i % 7], f = 440 * 2 ** ((m - 69) / 12);
    this.tone(this.reverb, 'sine', f, t, 0.5, 0.16, 0.12, long);
    this.tone(this.reverb, 'sine', f * 2.01, t, 0.3, 0.05, 0.2, long * 0.7);
    this.tone(this.reverb, 'triangle', f * 0.5, t, 0.4, 0.05, 0.2, long);
    this.bell(this.reverb, m + 12, t, 0.035, long);
  }
  /** Small creatures and curious objects. */
  cue(k: 'hen' | 'sheep' | 'horse' | 'quack' | 'bark' | 'phone' | 'chime' | 'tick' | 'squeak' | 'purr' | 'skip' | 'plunk' | 'hiss', v = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.sfxBus, r = Math.random;
    if (k === 'hen') for (let i = 0, d = 0; i < 2 + r() * 3; i++, d += 0.16 + r() * 0.12) this.tone(o, 'sawtooth', 420 + r() * 90, t + d, 0.03, 0.013 * v, 0.008, 0.07, { glide: 300 + r() * 60 });
    else if (k === 'sheep') this.tone(o, 'sawtooth', 270 + r() * 60, t, 0.55, 0.016 * v, 0.06, 0.25, { vibrato: 22, glide: 235 });
    else if (k === 'horse') for (let i = 0; i < 9; i++) this.noiseHit(o, t + i * 0.055, 0.05, 0.035 * v * (1 - i / 10), 'bandpass', 420 - i * 20, 260, 1.2);
    else if (k === 'quack') for (let i = 0; i < 1 + r() * 3; i++) this.tone(o, 'sawtooth', 330 + r() * 40, t + i * 0.24, 0.07, 0.014 * v, 0.012, 0.08, { glide: 240 });
    else if (k === 'bark') for (const d of [0, 0.28]) {
      this.tone(o, 'sawtooth', 390, t + d, 0.05, 0.03 * v, 0.008, 0.1, { glide: 210 });
      this.noiseHit(o, t + d, 0.09, 0.03 * v, 'bandpass', 900, 500, 1);
    } else if (k === 'phone') for (let i = 0; i < 16; i++) this.bell(o, i % 2 ? 88 : 91, t + i * 0.055, 0.02 * v, 0.25);
    else if (k === 'chime') [67, 64, 60, 55].forEach((m, i) => this.bell(this.reverb, m, t + i * 0.8, 0.09 * v, 3.2));
    else if (k === 'tick') this.noiseHit(o, t, 0.012, 0.035 * v, 'bandpass', 2300 + r() * 300, 2000, 4);
    else if (k === 'squeak') {
      this.tone(o, 'triangle', 900, t, 0.07, 0.05 * v, 0.01, 0.05, { glide: 1700 });
      this.tone(o, 'triangle', 1500, t + 0.2, 0.05, 0.03 * v, 0.01, 0.06, { glide: 850 });
    } else if (k === 'purr') for (let i = 0; i < 64; i++) this.noiseHit(o, t + i * 0.042, 0.03, 0.035 * v * Math.sin(((i % 32) / 32) * Math.PI), 'lowpass', 190, 120, 1);
    else if (k === 'skip') {
      this.noiseHit(o, t, 0.05, 0.05 * v, 'bandpass', 2400, 1300, 1);
      this.tone(o, 'sine', 700 + r() * 300, t, 0.02, 0.03 * v, 0.003, 0.05, { glide: 1200 });
    } else if (k === 'plunk') {
      this.noiseHit(o, t, 0.25, 0.08 * v, 'lowpass', 800, 300, 0.8);
      this.tone(o, 'sine', 260, t + 0.03, 0.05, 0.08 * v, 0.004, 0.16, { glide: 620 });
    } else this.noiseHit(o, t, 1.3, 0.012 * v, 'highpass', 3600, 3000, 0.4);
  }
  /** The soft click of a camera. */
  shutter() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseHit(this.sfxBus, t, 0.03, 0.12, 'bandpass', 2600, 1800, 1.2);
    this.noiseHit(this.sfxBus, t + 0.07, 0.04, 0.09, 'bandpass', 1700, 1100, 1.2);
  }
  /** Air drawn in or let go, with the guide by the fire. */
  breath(rising: boolean, len: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise;
    s.loop = true;
    f.type = 'bandpass';
    f.Q.value = 0.7;
    f.frequency.setValueAtTime(rising ? 380 : 900, t);
    f.frequency.linearRampToValueAtTime(rising ? 950 : 340, t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.04, t + len * (rising ? 0.75 : 0.2));
    g.gain.linearRampToValueAtTime(0, t + len * 0.98);
    s.connect(f).connect(g).connect(this.sfxBus);
    s.start(t);
    s.stop(t + len);
    if (rising) this.bell(this.reverb, 69, t, 0.05, 3);
  }
  /** Everyone breathing at once: a soft chord with a voice for each of them. */
  chorus(rising: boolean, len: number, voices: number, warm: number) {
    this.breath(rising, len);
    if (!this.ctx) return;
    const t = this.ctx.currentTime, root = rising ? [50, 57, 62, 66, 69, 74] : [47, 54, 62, 64, 69, 71];
    for (let i = 0; i < Math.min(root.length, voices + 1); i++) this.tone(this.reverb, 'triangle', mtof(root[i]), t + i * 0.06, len * 0.55, (0.012 + 0.014 * warm) / (1 + i * 0.12), len * 0.5, len * 0.6, { lp: 620, detune: (i % 2 ? 5 : -5) });
  }
  /** The forest answering. */
  answer(voices: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.chorus(true, 7, voices, 1.2);
    [0, 2, 4, 5, 7, 9].forEach((k, i) => this.bell(this.reverb, PENTA[k], t + 0.8 + i * 0.55, 0.075, 4));
  }
  deliver(i: number) {
    if (!this.ctx) return;
    this.bell(this.reverb, PENTA[Math.min(PENTA.length - 1, i + 3)] + 12, this.ctx.currentTime, 0.12, 2.5);
  }
  plantFeeling() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 2, 3, 5, 7].forEach((k, i) => this.bell(this.reverb, PENTA[k], t + i * 0.11, 0.09, 2.4));
  }
  ui(kind: 'hover' | 'click' | 'open' | 'close') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (kind === 'hover') this.tone(this.sfxBus, 'sine', 1320, t, 0.01, 0.02, 0.002, 0.07);
    else if (kind === 'click') this.bell(this.sfxBus, 86, t, 0.06, 0.5);
    else if (kind === 'open') this.noiseHit(this.sfxBus, t, 0.2, 0.03, 'bandpass', 800, 2600, 1.5);
    else this.noiseHit(this.sfxBus, t, 0.18, 0.03, 'bandpass', 2400, 700, 1.5);
  }

  dispose() {
    window.clearInterval(this.timer);
    void this.ctx?.close();
    this.ctx = null;
  }
}
