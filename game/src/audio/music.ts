import type { Music } from './index';
import { C_MAJOR, MINOR_PENT, mulberry32, scaleNote, type Rng, type Scale, type Synth } from './voices';

type Name = Exclude<Music, null>;

// Same five pitches as the C major pentatonic, rooted on A: the boss's relative minor.
const A_MINOR: Scale = { tonic: 57, steps: MINOR_PENT };

interface Cfg {
  scale: Scale;
  step: number; // seconds per step
  swing: number;
  bar: number; // steps per bar
  roots: number[]; // scale degrees, one per bar
  density: number; // chance a slot of the ostinato cell is a note
}

const CFG: Record<Name, Cfg> = {
  menu: { scale: C_MAJOR, step: 0.75, swing: 0, bar: 8, roots: [0, 3, 4, 2], density: 0.5 },
  run: { scale: C_MAJOR, step: 0.4, swing: 0, bar: 8, roots: [0, 3, 4, 2], density: 0.8 },
  shop: { scale: C_MAJOR, step: 0.27, swing: 0.14, bar: 8, roots: [0, 4, 3, 2], density: 0.85 },
  boss: { scale: A_MINOR, step: 0.5, swing: 0, bar: 8, roots: [0, 2, 1, 0], density: 0.6 },
};

const FADE_TAU = 0.35; // ~1.5 s to settle
const cap = (i: number) => Math.min(i, 12);

class Track {
  readonly out: GainNode;
  next: number;
  stopped = false;
  dieAt = Infinity;
  private i = 0;
  private cfg: Cfg;
  private cell: number[] = [];
  private root = 0;

  constructor(private M: Synth, private name: Name, dest: AudioNode, now: number, private rng: Rng) {
    this.cfg = CFG[name];
    this.out = M.ctx.createGain();
    this.out.gain.setValueAtTime(0, now);
    this.out.gain.setTargetAtTime(1, now, FADE_TAU);
    this.out.connect(dest);
    this.next = now + 0.1;
    for (let s = 0; s < this.cfg.bar; s++) this.cell.push(this.slot());
    this.cell[0] = Math.floor(rng() * 3);
  }

  private slot() {
    return this.rng() < this.cfg.density ? Math.floor(this.rng() * 6) : -1;
  }

  private mutate() {
    if (this.rng() < 0.5) this.cell[1 + Math.floor(this.rng() * (this.cfg.bar - 1))] = this.slot();
  }

  tick(h: number, now: number) {
    if (this.next < now) this.next = now + 0.05; // throttled timer: resync instead of bursting
    while (this.next < h) {
      this.play(this.i, this.next);
      const swing = this.cfg.swing;
      this.next += this.cfg.step * (swing ? (this.i % 2 === 0 ? 1 + swing : 1 - swing) : 1);
      this.i++;
    }
  }

  private mar(t: number, idx: number, dec: number, vel: number) {
    this.M.pluck(this.out, t, scaleNote(this.cfg.scale, idx) * 2 ** (((this.rng() - 0.5) * 12) / 1200), {
      dec, vel: vel * (0.92 + this.rng() * 0.16), ratio: 3.93, partial: 0.3, click: 0.3, pan: (this.rng() - 0.5) * 0.6,
    });
  }

  private kal(t: number, idx: number, dec: number, vel: number) {
    this.M.pluck(this.out, t, scaleNote(this.cfg.scale, idx) * 2 ** (((this.rng() - 0.5) * 12) / 1200), {
      dec, vel: vel * (0.92 + this.rng() * 0.16), ratio: 5.4, partial: 0.18, click: 0.25, pan: (this.rng() - 0.5) * 0.6,
    });
  }

  private play(i: number, t: number) {
    const { bar: len, roots } = this.cfg;
    const s = i % len;
    const bar = Math.floor(i / len);
    const rng = this.rng;
    if (s === 0) {
      this.root = roots[bar % roots.length];
      this.mutate();
    }
    const root = this.root;
    const c = this.cell[s];
    switch (this.name) {
      case 'run':
        if (c >= 0) this.kal(t, cap(2 + root + c), 0.55, 0.5);
        if (s === 0) this.mar(t, -5 + root, 1.4, 0.55);
        if (bar % 2 === 1 && (s === 5 || s === 7) && rng() < 0.35) this.mar(t, cap(8 + root + Math.floor(rng() * 3)), 0.9, 0.38);
        break;
      case 'menu':
        if (s === 0) {
          this.mar(t, -5 + root, 2.8, 0.5);
          this.mar(t + 0.02, root + 3, 2.4, 0.3);
        }
        if (rng() < 0.35) this.mar(t, cap(2 + root + Math.floor(rng() * 8)), 2.2, 0.4);
        if (s === 4 && rng() < 0.5) this.kal(t, cap(9 + Math.floor(rng() * 4)), 1.5, 0.3);
        break;
      case 'shop':
        if (c >= 0) this.kal(t, cap(4 + root + c + (rng() < 0.15 ? 5 : 0)), 0.2, 0.45);
        if (s % 2 === 1 && rng() < 0.7) this.M.noiseBurst(this.out, t, { dur: 0.05, type: 'highpass', f0: 6000, vel: 0.12, atk: 0.005 });
        if (s === 0 || s === 4) this.mar(t, -5 + root, 0.25, 0.4);
        break;
      case 'boss':
        if (c >= 0) this.kal(t, root + c, 0.5, 0.5);
        if (s === 0) this.mar(t, -5 + root, 1.2, 0.55);
        if (s === 4 && rng() < 0.5) this.mar(t, -5 + root + 3, 1, 0.4);
        if (s === 0 || s === 4) {
          this.M.thump(this.out, t, 80, 42, 0.22, 0.55);
          this.M.thump(this.out, t + 0.17, 70, 38, 0.2, 0.4);
        }
        if (s === 0 && bar % 2 === 0) {
          const f = scaleNote(this.cfg.scale, -5);
          this.M.tone(this.out, t, f, { vel: 0.12, atk: 1.6, dec: 2.4 });
          this.M.tone(this.out, t, f * 1.007, { vel: 0.12, atk: 1.6, dec: 2.4 });
        }
        break;
    }
  }
}

class Air {
  readonly out: GainNode;
  stopped = false;
  dieAt = Infinity;

  constructor(M: Synth, dest: AudioNode, now: number, rng: Rng) {
    const c = M.ctx;
    this.out = c.createGain();
    this.out.gain.setValueAtTime(0, now);
    this.out.gain.setTargetAtTime(1, now, 0.6);
    this.out.connect(dest);
    const src = c.createBufferSource();
    src.buffer = M.noise;
    src.loop = true;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 180;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    const g = c.createGain();
    g.gain.value = 0.05;
    src.connect(hp).connect(lp).connect(g).connect(this.out);
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.09;
    const lg = c.createGain();
    lg.gain.value = 0.02;
    lfo.connect(lg).connect(g.gain);
    src.start(now, rng() * 1.5);
    lfo.start(now);
    this.srcs = [src, lfo];
  }
  private srcs: AudioScheduledSourceNode[];

  stop(now: number) {
    this.stopped = true;
    this.out.gain.setTargetAtTime(0, now, 0.5);
    this.dieAt = now + 4;
    for (const s of this.srcs) s.stop(this.dieAt);
  }
  dispose() {
    this.out.disconnect();
  }
}

export class MusicSystem {
  private tracks: Track[] = [];
  private air: Air | null = null;
  private cur: Name | null = null;
  private nextChirp = 0;
  private nextFrog = 0;
  private dying: Air[] = [];
  private readonly rng: Rng;

  constructor(private M: Synth, private dest: AudioNode, seed: number) {
    this.rng = mulberry32(seed);
  }

  get busy() {
    return this.tracks.length > 0 || this.air !== null || this.dying.length > 0;
  }

  set(name: Name | null, now: number) {
    if (name === this.cur) return;
    this.cur = name;
    for (const t of this.tracks) {
      if (t.stopped) continue;
      t.stopped = true;
      t.out.gain.setTargetAtTime(0, now, FADE_TAU);
      t.dieAt = now + 3;
    }
    if (!name) {
      if (this.air) {
        this.air.stop(now);
        this.dying.push(this.air);
        this.air = null;
      }
      return;
    }
    this.tracks.push(new Track(this.M, name, this.dest, now, this.rng));
    if (!this.air) {
      this.air = new Air(this.M, this.dest, now, this.rng);
      this.nextChirp = now + 2 + this.rng() * 4;
      this.nextFrog = now + 6 + this.rng() * 8;
    }
  }

  tick(h: number, now: number) {
    for (const t of this.tracks) if (!t.stopped) t.tick(h, now);
    this.tracks = this.tracks.filter((t) => {
      if (t.stopped && now >= t.dieAt) {
        t.out.disconnect();
        return false;
      }
      return true;
    });
    this.dying = this.dying.filter((a) => {
      if (now >= a.dieAt) {
        a.dispose();
        return false;
      }
      return true;
    });
    const air = this.air;
    if (!air) return;
    const { rng, M } = this;
    if (this.nextChirp < now) this.nextChirp = now + 1;
    while (this.nextChirp < h) {
      const t = this.nextChirp;
      const f = 4100 + rng() * 500;
      const n = 5 + Math.floor(rng() * 4);
      for (let j = 0; j < n; j++) M.tone(air.out, t + j * 0.034, f, { vel: 0.05, atk: 0.003, dec: 0.016 });
      this.nextChirp += 3 + rng() * 6;
    }
    if (this.nextFrog < now) this.nextFrog = now + 1;
    while (this.nextFrog < h) {
      const t = this.nextFrog;
      const f = 240 + rng() * 60;
      M.tone(air.out, t, f, { vel: 0.07, atk: 0.02, dec: 0.08, glideTo: 1.25 });
      M.tone(air.out, t + 0.14, f * 1.05, { vel: 0.05, atk: 0.02, dec: 0.08, glideTo: 1.2 });
      this.nextFrog += 12 + rng() * 13;
    }
  }
}
