// Synthesis primitives shared by sfx and music. Everything is scheduled on the context clock
// (`t` is an absolute context time) and every envelope starts and ends at ~0, so nothing clicks.

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Scale {
  tonic: number; // MIDI note of degree 0
  steps: number[]; // 5 semitone offsets
}
export const MAJOR_PENT = [0, 2, 4, 7, 9];
export const MINOR_PENT = [0, 3, 5, 7, 10];
// The one scale of the game: C major pentatonic, degree index 0 = C4, 5 = C5, -5 = C3.
export const C_MAJOR: Scale = { tonic: 60, steps: MAJOR_PENT };

export function scaleNote(s: Scale, idx: number): number {
  const oct = Math.floor(idx / 5);
  return 440 * 2 ** ((s.tonic + 12 * oct + s.steps[idx - oct * 5] - 69) / 12);
}

const FLOOR = 0.0001;

export interface Voice {
  in: GainNode;
  free(): void;
}

export interface PluckOpts {
  vel: number;
  dec: number;
  ratio?: number; // inharmonic partial, as a multiple of the fundamental
  partial?: number; // its level relative to the fundamental
  click?: number; // attack noise level relative to the fundamental
  clickFreq?: number;
  glide?: number; // start pitch multiplier, falls to the note in 50 ms
  pan?: number;
}

export interface NoiseOpts {
  dur: number;
  vel: number;
  type: BiquadFilterType;
  f0: number;
  f1?: number;
  q?: number;
  atk?: number;
  pan?: number;
}

export interface ToneOpts {
  vel: number;
  atk: number;
  dec: number;
  glideTo?: number; // end pitch multiplier
}

export class Synth {
  readonly noise: AudioBuffer;
  private pool: { end: number; kill: GainNode }[] = [];

  constructor(
    readonly ctx: BaseAudioContext,
    readonly rng: Rng,
    private maxVoices: number,
    noise?: AudioBuffer,
  ) {
    if (noise) this.noise = noise;
    else {
      const len = Math.floor(ctx.sampleRate * 2);
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      const r = mulberry32(12345);
      for (let i = 0; i < len; i++) d[i] = r() * 2 - 1;
    }
  }

  /** Per-voice output stage. `kill` lets the pool fade a voice out when it is stolen. */
  voice(dest: AudioNode, t: number, end: number, pan = 0): Voice {
    const ctx = this.ctx;
    const kill = ctx.createGain();
    let tail: AudioNode | null = null;
    if (pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      kill.connect(p);
      p.connect(dest);
      tail = p;
    } else kill.connect(dest);
    const pool = this.pool;
    let w = 0;
    for (let i = 0; i < pool.length; i++) if (pool[i].end > t) pool[w++] = pool[i];
    pool.length = w;
    while (pool.length >= this.maxVoices) {
      const old = pool.shift()!;
      old.kill.gain.setTargetAtTime(0, Math.max(t, ctx.currentTime), 0.006);
    }
    pool.push({ end, kill });
    return {
      in: kill,
      free() {
        kill.disconnect();
        tail?.disconnect();
      },
    };
  }

  private env(p: AudioParam, t: number, peak: number, atk: number, dec: number) {
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, t + atk);
    p.exponentialRampToValueAtTime(FLOOR, t + atk + dec);
  }

  /** Mallet pluck: sine fundamental + fast-dying inharmonic partial + soft noise click. */
  pluck(dest: AudioNode, t: number, f: number, o: PluckOpts) {
    const c = this.ctx;
    const end = t + o.dec + 0.03;
    const v = this.voice(dest, t, end, o.pan);
    const osc = c.createOscillator();
    if (o.glide) {
      osc.frequency.setValueAtTime(f * o.glide, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    } else osc.frequency.value = f;
    const g = c.createGain();
    this.env(g.gain, t, o.vel, 0.003, o.dec);
    osc.connect(g).connect(v.in);
    osc.start(t);
    osc.stop(end);
    osc.onended = () => v.free();

    const pa = o.partial ?? 0.3;
    if (pa > 0) {
      const o2 = c.createOscillator();
      o2.frequency.value = f * (o.ratio ?? 3.93);
      const g2 = c.createGain();
      const d2 = o.dec * 0.22;
      this.env(g2.gain, t, o.vel * pa, 0.002, d2);
      o2.connect(g2).connect(v.in);
      o2.start(t);
      o2.stop(t + d2 + 0.01);
    }
    const ck = o.click ?? 0.3;
    if (ck > 0) {
      const n = c.createBufferSource();
      n.buffer = this.noise;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = o.clickFreq ?? Math.min(Math.max(f * 3, 1500), 5000);
      bp.Q.value = 0.8;
      const g3 = c.createGain();
      this.env(g3.gain, t, o.vel * ck, 0.001, 0.012);
      n.connect(bp).connect(g3).connect(v.in);
      n.start(t, this.rng() * 1.5, 0.02);
    }
  }

  noiseBurst(dest: AudioNode, t: number, o: NoiseOpts) {
    const c = this.ctx;
    const v = this.voice(dest, t, t + o.dur + 0.02, o.pan);
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = o.type;
    f.Q.value = o.q ?? 0.7;
    f.frequency.setValueAtTime(o.f0, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    const g = c.createGain();
    const atk = o.atk ?? 0.005;
    this.env(g.gain, t, o.vel, atk, o.dur - atk);
    src.connect(f).connect(g).connect(v.in);
    src.start(t, this.rng() * 1.5, o.dur + 0.02);
    src.onended = () => v.free();
  }

  /** Pitched-down sine thump (drum / heartbeat / thud). */
  thump(dest: AudioNode, t: number, f0: number, f1: number, dec: number, vel: number) {
    const c = this.ctx;
    const end = t + dec + 0.03;
    const v = this.voice(dest, t, end);
    const osc = c.createOscillator();
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + dec * 0.5);
    const g = c.createGain();
    this.env(g.gain, t, vel, 0.004, dec);
    osc.connect(g).connect(v.in);
    osc.start(t);
    osc.stop(end);
    osc.onended = () => v.free();
  }

  /** Plain sine with a soft attack: swells, drones, cricket pulses, frog blips. */
  tone(dest: AudioNode, t: number, f: number, o: ToneOpts) {
    const c = this.ctx;
    const end = t + o.atk + o.dec + 0.03;
    const v = this.voice(dest, t, end);
    const osc = c.createOscillator();
    osc.frequency.setValueAtTime(f, t);
    if (o.glideTo) osc.frequency.exponentialRampToValueAtTime(f * o.glideTo, t + o.atk + o.dec);
    const g = c.createGain();
    this.env(g.gain, t, o.vel, o.atk, o.dec);
    osc.connect(g).connect(v.in);
    osc.start(t);
    osc.stop(end);
    osc.onended = () => v.free();
  }
}
