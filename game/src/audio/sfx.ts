import type { Sfx, SfxOptions } from './index';
import { C_MAJOR, scaleNote, type Synth } from './voices';

// Per-sound level trims, set from the peaks measured by sim/audio-check.mjs (target about -12 dBFS).
const TRIM: Partial<Record<Sfx, number>> = { toss: 3, reshuffle: 1.5 };

const LINK_TOP = 12;
const OVER = [1, 0, 2, 0];
// Past the top of the range the pitch dances around it instead of getting shrill.
function chainIdx(step: number): number {
  const s = Math.max(0, Math.floor(step));
  return s <= LINK_TOP ? s : LINK_TOP - OVER[(s - LINK_TOP - 1) % 4];
}

const N = (idx: number) => scaleNote(C_MAJOR, idx);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const CHORD = [-5, 0, 3, 5, 7, 10, 12];

export function playSfx(S: Synth, dest: AudioNode, name: Sfx, o: SfxOptions, t: number): void {
  const r = S.rng;
  const k = TRIM[name] ?? 1;
  const jit = () => 1 + (r() - 0.5) * 0.1;
  const cents = (c = 10) => 2 ** (((r() * 2 - 1) * c) / 1200);
  const pan = () => (r() - 0.5) * 0.25;

  const mar = (at: number, idx: number, dec: number, vel: number, x: Partial<Parameters<Synth['pluck']>[3]> = {}) =>
    S.pluck(dest, t + at, N(idx) * cents(), { dec, vel: vel * k * jit(), ratio: 3.93, partial: 0.3, click: 0.35, pan: pan(), ...x });
  const kal = (at: number, idx: number, dec: number, vel: number, x: Partial<Parameters<Synth['pluck']>[3]> = {}) =>
    S.pluck(dest, t + at, N(idx) * cents(), { dec, vel: vel * k * jit(), ratio: 5.4, partial: 0.2, click: 0.3, pan: pan(), ...x });
  const wood = (at: number, f: number, dec: number, vel: number, x: Partial<Parameters<Synth['pluck']>[3]> = {}) =>
    S.pluck(dest, t + at, f * cents(15), { dec, vel: vel * k * jit(), ratio: 2.4, partial: 0.4, click: 0.8, glide: 1.25, ...x });
  const nz = (at: number, x: Parameters<Synth['noiseBurst']>[2]) =>
    S.noiseBurst(dest, t + at, { ...x, vel: x.vel * k * jit() });
  const th = (at: number, f0: number, f1: number, dec: number, vel: number) =>
    S.thump(dest, t + at, f0 * cents(), f1, dec, vel * k * jit());
  const shake = (at: number, vel: number, dur = 0.12) =>
    nz(at, { dur, type: 'highpass', f0: 5000, q: 0.7, atk: 0.01, vel });

  switch (name) {
    case 'link':
      mar(0, chainIdx(o.step ?? 0), 0.42, 0.55);
      break;
    case 'tile':
      kal(0, chainIdx(o.step ?? 0), 0.3, 0.5);
      break;
    case 'unlink':
      mar(0, chainIdx(o.step ?? 0), 0.22, 0.4, { glide: 1.07, partial: 0.15 });
      break;
    case 'release': {
      const idx = [3, 5, 7, 8];
      idx.forEach((i, j) => kal(j * 0.04, i, 0.22, 0.4 + j * 0.05));
      mar(0.16, 10, 0.5, 0.6);
      break;
    }
    case 'invalid':
      wood(0, 190, 0.09, 0.6, { ratio: 1.9, partial: 0.15, click: 0.5, clickFreq: 500, glide: 1.3 });
      wood(0.11, 160, 0.09, 0.5, { ratio: 1.9, partial: 0.15, click: 0.5, clickFreq: 500, glide: 1.3 });
      break;
    case 'error':
      wood(0, 150, 0.12, 0.65, { ratio: 1.9, partial: 0.15, click: 0.5, clickFreq: 450, glide: 1.3 });
      wood(0.13, 118, 0.14, 0.55, { ratio: 1.9, partial: 0.15, click: 0.5, clickFreq: 450, glide: 1.3 });
      break;
    case 'totem':
      wood(0, N(8), 0.13, 0.7);
      break;
    case 'mult':
      th(0, 120, 52, 0.38, 0.9);
      shake(0.02, 0.35, 0.16);
      shake(0.09, 0.3, 0.12);
      mar(0, -5, 0.45, 0.45);
      break;
    case 'total': {
      const i = clamp01(o.intensity ?? 0.5);
      const n = Math.round(3 + 4 * i);
      const dec = 0.5 + 0.9 * i;
      const vel = (0.6 / Math.sqrt(n)) * (0.7 + 0.3 * i);
      for (let j = 0; j < n; j++) mar(j * 0.012, CHORD[j], dec * (1 - j * 0.04), vel, { partial: 0.15 + 0.45 * i, click: 0.2 + 0.4 * i });
      if (i > 0.4) th(0, 100, 48, 0.3 + 0.2 * i, 0.2 + 0.5 * i);
      if (i > 0.75) shake(0.02, 0.25, 0.2);
      break;
    }
    case 'noix':
      kal(0, 10, 0.2, 0.55, { partial: 0.5 });
      kal(0.06, 12, 0.26, 0.55, { partial: 0.5 });
      break;
    case 'toss':
      nz(0, { dur: 0.34, type: 'bandpass', f0: 350, f1: 2600, q: 1.1, atk: 0.12, vel: 0.5 });
      break;
    case 'fall':
      for (let j = 0; j < 3; j++) {
        const at = j * (0.05 + r() * 0.04);
        th(at, 150 + r() * 30, 70, 0.1, 0.45);
        nz(at, { dur: 0.02, type: 'lowpass', f0: 600, atk: 0.002, vel: 0.2 });
      }
      break;
    case 'reshuffle':
      for (let j = 0; j < 10; j++)
        nz(j * 0.03 + r() * 0.01, { dur: 0.04, type: 'bandpass', f0: 1800 + r() * 1500, q: 3, atk: 0.003, vel: 0.35 * (1 - j / 14) });
      for (let j = 0; j < 3; j++) wood(j * 0.07, 600 + r() * 400, 0.05, 0.2);
      break;
    case 'bossAct': {
      const sw = { vel: 0.4 * k, atk: 0.6, dec: 0.55 };
      S.tone(dest, t, 110, sw);
      S.tone(dest, t, 110 * 1.006, sw);
      S.tone(dest, t, 164.8, { ...sw, vel: 0.2 * k });
      nz(0, { dur: 1.05, type: 'lowpass', f0: 300, f1: 900, q: 0.8, atk: 0.55, vel: 0.25 });
      th(0.6, 70, 40, 0.4, 0.6);
      break;
    }
    case 'win': {
      [0, 2, 3, 5, 7, 8, 10].forEach((i, j) => (j % 2 ? kal : mar)(j * 0.085, i, 0.3, 0.5));
      mar(0.66, 5, 1.4, 0.5);
      mar(0.66, 10, 1.4, 0.4);
      mar(0.66, -5, 1.4, 0.5);
      break;
    }
    case 'lose': {
      const d = [0, 0.18, 0.4, 0.68, 1.05];
      [8, 6, 5, 3, 0].forEach((i, j) => mar(d[j], i, [0.3, 0.35, 0.45, 0.6, 1.1][j], 0.5 - j * 0.04, { partial: 0.1, click: 0.15 }));
      break;
    }
    case 'climbWon': {
      [[0, 5], [0.14, 7], [0.28, 8], [0.42, 10]].forEach(([a, i]) => mar(a, i, a === 0.42 ? 0.6 : 0.3, 0.5));
      [[0.8, 8], [0.94, 9], [1.08, 10], [1.22, 12]].forEach(([a, i]) => kal(a, i, a === 1.22 ? 0.7 : 0.3, 0.5));
      CHORD.forEach((i, j) => mar(1.7 + j * 0.015, i, 1.6 - j * 0.05, 0.3));
      th(1.7, 100, 48, 0.5, 0.6);
      shake(1.72, 0.3, 0.25);
      break;
    }
    case 'buy':
      mar(0, 7, 0.22, 0.5);
      mar(0.07, 10, 0.3, 0.55);
      break;
    case 'sell':
      mar(0, 10, 0.2, 0.45);
      mar(0.07, 6, 0.28, 0.4);
      break;
    case 'reroll':
      shake(0, 0.3);
      shake(0.06, 0.25, 0.1);
      for (let j = 0; j < 3; j++) kal(j * 0.05, 5 + Math.floor(r() * 5), 0.12, 0.35);
      break;
    case 'pack':
      nz(0, { dur: 0.3, type: 'bandpass', f0: 800, f1: 4500, q: 1.5, atk: 0.2, vel: 0.3 });
      kal(0.18, 7, 0.35, 0.45);
      kal(0.24, 9, 0.35, 0.45);
      kal(0.3, 12, 0.35, 0.45);
      break;
    case 'levelUp':
      [3, 5, 7, 10].forEach((i, j) => mar(j * 0.07, i, j === 3 ? 0.6 : 0.25, 0.5));
      mar(0.21, 5, 0.6, 0.4);
      break;
    case 'unlock':
      wood(0, 520, 0.06, 0.5);
      mar(0.08, 7, 0.5, 0.5);
      kal(0.08, 10, 0.5, 0.4);
      kal(0.16, 12, 0.35, 0.3);
      break;
    case 'click':
      wood(0, 1250, 0.035, 0.4, { click: 0.5 });
      break;
    case 'place':
      th(0, 190, 80, 0.12, 0.5);
      nz(0, { dur: 0.03, type: 'lowpass', f0: 900, atk: 0.003, vel: 0.22 });
      break;
    case 'hop':
      kal(0, 4 + 2 * Math.min(3, Math.max(0, Math.floor(o.step ?? 0))), 0.16, 0.38, { glide: 1.12 });
      break;
    case 'crunch':
      nz(0, { dur: 0.05, type: 'bandpass', f0: 2400, q: 2, atk: 0.002, vel: 0.5 });
      nz(0.05, { dur: 0.04, type: 'bandpass', f0: 1700, q: 2, atk: 0.002, vel: 0.4 });
      wood(0, 520, 0.07, 0.5, { click: 0.9 });
      break;
    case 'ice':
      kal(0, 15, 0.5, 0.4, { partial: 0.6 });
      kal(0.05, 12, 0.5, 0.35, { partial: 0.6 });
      shake(0, 0.35, 0.18);
      break;
    case 'prowl':
      th(0, 90, 55, 0.2, 0.4);
      nz(0.02, { dur: 0.12, type: 'lowpass', f0: 380, f1: 200, q: 0.8, atk: 0.04, vel: 0.2 });
      break;
    case 'ripen':
      [2, 4, 6].forEach((i, j) => mar(j * 0.06, i, 0.3, 0.38, { partial: 0.4 }));
      break;
  }
}
