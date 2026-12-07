import type { Music, Sfx, SfxOptions } from './index';
import { MusicSystem } from './music';
import { playSfx } from './sfx';
import { mulberry32, Synth, type Rng } from './voices';

export interface Core {
  sfx(name: Sfx, options?: SfxOptions, when?: number): void;
  setMusic(track: Music): void;
  setEnabled(flags: { sound: boolean; music: boolean }): void;
  /** Schedule music up to context time `h` (the real engine calls this from a timer). */
  advance(h: number): void;
  readonly busy: boolean;
}

function impulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    const r = mulberry32(777 + ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const x = i / sr;
      lp += (r() * 2 - 1 - lp) * (0.65 - 0.5 * (x / seconds)); // darker as it decays
      d[i] = x < 0.012 ? 0 : lp * Math.exp((-6.9 * x) / 0.7);
    }
  }
  return buf;
}

// Soft ceiling: output can never reach 0.72 (-2.9 dBFS), unity gain for small signals.
function softClipCurve(): Float32Array {
  const n = 2049;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = 0.9 * Math.tanh(x / 0.9);
  }
  return c;
}

export function createEngine(ctx: BaseAudioContext, opts: { rng?: Rng; seed?: number } = {}): Core {
  const rng = opts.rng ?? Math.random;
  const S = new Synth(ctx, rng, 28);
  const M = new Synth(ctx, rng, Infinity, S.noise);

  const masterIn = ctx.createGain();
  masterIn.gain.value = 0.35; // headroom: per-sound trims aim at about -12 dBFS
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 5500;
  lp.Q.value = 0.5;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 8;
  comp.ratio.value = 3;
  comp.attack.value = 0.004;
  comp.release.value = 0.15;
  const clip = ctx.createWaveShaper();
  clip.curve = softClipCurve() as Float32Array<ArrayBuffer>;
  masterIn.connect(lp).connect(comp).connect(clip).connect(ctx.destination);

  const verb = ctx.createConvolver();
  verb.buffer = impulse(ctx, 0.9);
  const verbOut = ctx.createGain();
  verbOut.gain.value = 0.8;
  verb.connect(verbOut).connect(masterIn);

  const bus = (send: number) => {
    const b = ctx.createGain();
    b.connect(masterIn);
    const s = ctx.createGain();
    s.gain.value = send;
    b.connect(s).connect(verb);
    return b;
  };
  const sfxBus = bus(0.2);
  const musicBus = bus(0.5);
  musicBus.gain.value = 0.25;
  const MUSIC_LEVEL = 0.25;

  let soundOn = true;
  const music = new MusicSystem(M, musicBus, opts.seed ?? 0x7a3a21);

  return {
    sfx(name, options = {}, when) {
      if (!soundOn) return;
      const t = when ?? ctx.currentTime + 0.005;
      playSfx(S, sfxBus, name, options, t);
    },
    setMusic(track) {
      music.set(track, ctx.currentTime);
    },
    setEnabled(f) {
      soundOn = f.sound;
      const now = ctx.currentTime;
      sfxBus.gain.setTargetAtTime(f.sound ? 1 : 0, now, 0.02);
      musicBus.gain.setTargetAtTime(f.music ? MUSIC_LEVEL : 0, now, 0.02);
    },
    advance(h) {
      music.tick(h, ctx.currentTime);
    },
    get busy() {
      return music.busy;
    },
  };
}
