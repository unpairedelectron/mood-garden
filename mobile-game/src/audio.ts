// Fully synthesised audio: a slow score that gains one instrument for each kind
// of feeling that has grown, plus wind in leaves, water, rain, several kinds of
// bird by time of day, an owl, crickets, frogs and footsteps by surface.

import type { MoodId } from './moods';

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

    (Object.keys(this.layerTarget) as Layer[]).forEach((k) => {
      const g = ctx.createGain();
      g.gain.value = k === 'pad' ? 1 : 0;
      g.connect(this.musicBus);
      g.connect(this.reverb);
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
      src.connect(filter).connect(gain).connect(this.master);
      src.start(0, Math.random() * 2);
      return { gain, filter };
    };
    this.wind = loop('bandpass', 420, 0.5);
    this.sea = loop('lowpass', 520, 0.3).gain;
    this.rain = loop('highpass', 2400, 0.4).gain;
    this.leaves = loop('bandpass', 3200, 0.35);
    this.drops = loop('bandpass', 900, 0.5).gain;

    this.nextStep = ctx.currentTime + 0.3;
    this.timer = window.setInterval(() => this.schedule(), 90);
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
      if (this.ctx) this.layers[k].gain.setTargetAtTime(this.layerTarget[k], this.ctx.currentTime, instant ? 0.3 : 2.5);
    });
    this.intensity = ids.length / 6;
  }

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
        this.tone(L.sorrow, 'sawtooth', mtof(CELLO[bar % 4]), t + 0.1, barLen * 0.85, 0.06, 0.7, 1.8, { lp: 520, vibrato: 2.5 });
      }
      if (on('courage')) this.tone(L.courage, 'triangle', mtof(chord[0] - 12), t, barLen * 0.8, 0.09, 0.05, 1.2, { lp: 300 });
      if (on('hope') && bar % 2 === 0) {
        for (const [st, n, len] of FLUTE[(bar >> 1) % 4]) {
          const tt = t + st * STEP;
          this.tone(L.hope, 'sine', mtof(n), tt, len * STEP * 0.85, 0.05, 0.09, 0.5, { vibrato: 5 });
          this.noiseHit(L.hope, tt, 0.12, 0.012, 'bandpass', mtof(n) * 2, mtof(n) * 2, 4);
        }
      }
    }
    if (on('joy')) {
      const arp = [0, 2, 4, 2, 3, 4, 2, 1];
      const n = chord[arp[(s + bar * 3) % 8]] + 12;
      this.tone(L.joy, 'triangle', mtof(n), t, 0.03, 0.05, 0.004, 0.55);
      if (s % 4 === 2) this.tone(L.joy, 'sine', mtof(n + 12), t + STEP * 0.5, 0.02, 0.02, 0.004, 0.4);
    }
    if (on('calm') && (s === 0 || s === 5) && (bar + s) % 3 !== 2) {
      const n = chord[2 + ((bar + s) % 3)] + 24;
      this.bell(L.calm, n, t, 0.045, 3);
    }
    if (on('courage') && (s === 0 || s === 3 || s === 6)) {
      this.tone(L.courage, 'sine', 95, t, 0.16, s === 0 ? 0.3 : 0.17, 0.004, 0.25, { glide: 42 });
      this.noiseHit(L.courage, t, 0.05, 0.03, 'lowpass', 500);
    }
  }

  // --------------------------------------------------------------- ambience
  /** Per-frame world state -> ambience levels. */
  update(dt: number, w: { day: number; hour: number; trees: number; birds: number; crickets: boolean; water: number; rain: number; wind: number; fire: number }) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    // Gusts arrive in the open air first, then run through the leaves.
    const gust = (0.5 + 0.5 * Math.sin(t * 0.23) * Math.sin(t * 0.071 + 1.3)) * w.wind;
    const late = (0.5 + 0.5 * Math.sin((t - 0.8) * 0.23) * Math.sin((t - 0.8) * 0.071 + 1.3)) * w.wind;
    this.wind.gain.gain.setTargetAtTime(0.018 + gust * 0.03, t, 0.4);
    this.wind.filter.frequency.setTargetAtTime(300 + gust * 300, t, 0.5);
    this.leaves.gain.gain.setTargetAtTime(w.trees * (0.004 + late * late * 0.022), t, 0.5);
    this.leaves.filter.frequency.setTargetAtTime(2400 + late * 1300, t, 0.6);
    this.sea.gain.setTargetAtTime(w.water * (0.022 + 0.012 * Math.sin(t * 1.9) * Math.sin(t * 0.7)), t, 0.3);
    this.rain.gain.setTargetAtTime(w.rain * 0.045, t, 0.6);
    this.drops.gain.setTargetAtTime(w.rain * (0.03 + w.trees * 0.035), t, 0.6);

    this.chirpIn -= dt;
    if (this.chirpIn <= 0) {
      const chorus = Math.max(0, 1 - Math.abs(w.hour - 6.5) / 2.5); // dawn chorus
      this.chirpIn = (0.8 + Math.random() * 6) / (0.35 + w.birds + chorus);
      if (w.day > 0.4 && w.rain < 0.35) this.song(t, Math.floor(Math.random() * 5), w.hour);
    }
    this.cricketIn -= dt;
    if (this.cricketIn <= 0) {
      this.cricketIn = 0.4 + Math.random() * 0.8;
      if (w.day < 0.4 && w.crickets && w.rain < 0.3) {
        const f = 3900 + Math.random() * 600, out = this.panner(Math.random() * 1.6 - 0.8);
        for (let i = 0; i < 4; i++) this.tone(out, 'sine', f, t + i * 0.055, 0.025, 0.006, 0.005, 0.03);
      }
    }
    this.crackleIn -= dt;
    if (this.crackleIn <= 0) {
      this.crackleIn = 0.03 + Math.random() * Math.random() * 0.5;
      if (w.fire > 0.02) {
        this.noiseHit(this.sfxBus, t, 0.012 + Math.random() * 0.03, w.fire * (0.012 + Math.random() * 0.05), 'bandpass', 1200 + Math.random() * 3800, 900, 2);
        if (Math.random() < 0.4) this.noiseHit(this.sfxBus, t, 0.5, w.fire * 0.03, 'lowpass', 260 + Math.random() * 120, 180, 0.6);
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
  footstep(surface: 'grass' | 'sand' | 'leaves' | 'wood' | 'water', run: boolean) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const v = (run ? 0.085 : 0.055) * (0.8 + Math.random() * 0.4);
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
  /** One mallet blow while something is being built. */
  knock() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(this.sfxBus, 'triangle', 240 + Math.random() * 90, t, 0.02, 0.09, 0.001, 0.07, { glide: 130 });
    this.noiseHit(this.sfxBus, t, 0.03, 0.06, 'bandpass', 1500 + Math.random() * 500, 900, 1.2);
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
