// Browser side of audio-check.mjs: renders the engine offline and measures the result.
import { createEngine } from '../src/audio/core';
import { mulberry32 } from '../src/audio/voices';
import type { Music, Sfx, SfxOptions } from '../src/audio/index';

const SR = 44100;
const T0 = 0.1;

function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

function spectrum(x: Float32Array, from: number, size: number): Float64Array {
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const n = Math.min(size, x.length - from);
  for (let i = 0; i < n; i++) re[i] = x[from + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / Math.max(1, n - 1)));
  fft(re, im);
  const p = new Float64Array(size / 2);
  for (let i = 0; i < p.length; i++) p[i] = re[i] * re[i] + im[i] * im[i];
  return p;
}

const db = (x: number) => 20 * Math.log10(Math.max(x, 1e-9));

async function render(secs: number, setup: (eng: ReturnType<typeof createEngine>, ctx: OfflineAudioContext) => void) {
  const ctx = new OfflineAudioContext(2, Math.floor(SR * secs), SR);
  const eng = createEngine(ctx, { rng: mulberry32(42), seed: 99 });
  setup(eng, ctx);
  const buf = await ctx.startRendering();
  return [buf.getChannelData(0), buf.getChannelData(1)];
}

function stats(ch: Float32Array[], start = 0) {
  const n = ch[0].length;
  let peak = 0;
  let clips = 0;
  let maxDiff = 0;
  for (const x of ch) {
    for (let i = 0; i < n; i++) {
      const a = Math.abs(x[i]);
      if (a > peak) peak = a;
      if (a >= 1) clips++;
      if (i) maxDiff = Math.max(maxDiff, Math.abs(x[i] - x[i - 1]));
    }
  }
  // end: last 5 ms window whose peak is above -60 dBFS
  const win = Math.floor(SR * 0.005);
  let last = 0;
  for (let w = Math.floor(n / win) - 1; w >= 0; w--) {
    let m = 0;
    for (const x of ch) for (let i = w * win; i < (w + 1) * win; i++) m = Math.max(m, Math.abs(x[i]));
    if (m > 0.001) {
      last = (w + 1) * win;
      break;
    }
  }
  const s0 = Math.floor(start * SR);
  const end = Math.max(last, s0 + win);
  let sq = 0;
  for (const x of ch) for (let i = s0; i < end; i++) sq += x[i] * x[i];
  const rms = Math.sqrt(sq / (2 * (end - s0)));
  // spectral centroid over the active part, mono mix
  const mono = new Float32Array(n);
  for (let i = 0; i < n; i++) mono[i] = (ch[0][i] + ch[1][i]) / 2;
  const F = 2048;
  const acc = new Float64Array(F / 2);
  for (let p = s0; p < end; p += F / 2) {
    const sp = spectrum(mono, p, F);
    for (let i = 0; i < sp.length; i++) acc[i] += sp[i];
  }
  let num = 0;
  let den = 0;
  for (let i = 1; i < acc.length; i++) {
    num += ((i * SR) / F) * acc[i];
    den += acc[i];
  }
  return {
    dur: +(last / SR - start).toFixed(3),
    peakDb: +db(peak).toFixed(1),
    rmsDb: +db(rms).toFixed(1),
    centroid: Math.round(num / Math.max(den, 1e-12)),
    clips,
    maxDiff: +maxDiff.toFixed(3),
  };
}

function dominant(x: Float32Array, from: number): number {
  const size = 32768;
  const len = Math.floor(0.25 * SR);
  const seg = x.slice(from, from + len);
  const p = spectrum(seg, 0, size);
  let k = 1;
  for (let i = 1; i < p.length; i++) if (p[i] > p[k]) k = i;
  const a = Math.log(p[k - 1] + 1e-30);
  const b = Math.log(p[k] + 1e-30);
  const c = Math.log(p[k + 1] + 1e-30);
  const d = (a - c) / (2 * (a - 2 * b + c));
  return ((k + d) * SR) / size;
}

const api = {
  async sfx(name: Sfx, o: SfxOptions = {}) {
    const ch = await render(5, (e) => e.sfx(name, o, T0));
    return stats(ch, T0);
  },
  async burst(kind: 'tiles' | 'stress') {
    const ch = await render(6, (e) => {
      if (kind === 'tiles') {
        for (let k = 0; k < 12; k++) e.sfx('tile', { step: k }, T0 + k * 0.04);
        e.sfx('mult', {}, T0 + 0.48);
        e.sfx('total', { intensity: 1 }, T0 + 0.52);
      } else {
        const names: Sfx[] = ['link', 'tile', 'totem', 'mult', 'total', 'noix', 'fall', 'reshuffle', 'win', 'climbWon', 'buy', 'toss'];
        const r = mulberry32(5);
        for (let k = 0; k < 60; k++) e.sfx(names[Math.floor(r() * names.length)], { step: k % 14, intensity: r() }, T0 + k * 0.03);
      }
    });
    return stats(ch, T0);
  },
  async music(track: Exclude<Music, null>, secs = 20) {
    const ch = await render(secs, (e) => {
      e.setMusic(track);
      e.advance(secs + 0.5);
    });
    return stats(ch, 0);
  },
  async linkFreqs(n = 12) {
    const out: number[] = [];
    for (let s = 0; s < n; s++) {
      const ch = await render(1, (e) => e.sfx('link', { step: s }, T0));
      out.push(dominant(ch[0], Math.floor(T0 * SR)));
    }
    return out;
  },
  async plot() {
    const gap = 0.15;
    const ch = await render(3, (e) => {
      for (let s = 0; s < 12; s++) e.sfx('link', { step: s }, T0 + s * gap);
    });
    const x = ch[0];
    const cv = document.getElementById('c') as HTMLCanvasElement;
    const g = cv.getContext('2d')!;
    g.fillStyle = '#111';
    g.fillRect(0, 0, 1600, 900);
    const n = Math.floor(2.1 * SR);
    // A: waveform
    g.fillStyle = '#7fd';
    for (let px = 0; px < 1600; px++) {
      let lo = 0;
      let hi = 0;
      for (let i = Math.floor((px / 1600) * n); i < Math.floor(((px + 1) / 1600) * n); i++) {
        lo = Math.min(lo, x[i]);
        hi = Math.max(hi, x[i]);
      }
      g.fillRect(px, 150 - hi * 140 * 3, 1, Math.max(1, (hi - lo) * 140 * 3));
    }
    // B: spectrogram 0..4 kHz
    const F = 1024;
    const hop = Math.floor(n / 1600);
    for (let px = 0; px < 1600; px++) {
      const sp = spectrum(x, px * hop, F);
      for (let b = 0; b < 4000 / (SR / F); b++) {
        const v = Math.min(1, Math.max(0, (db(Math.sqrt(sp[b]) / F) + 100) / 60));
        g.fillStyle = `rgb(${Math.floor(255 * v ** 1.5)},${Math.floor(200 * v ** 3)},${Math.floor(120 * (1 - v) * v * 4)})`;
        g.fillRect(px, 600 - b * (SR / F) * (300 / 4000), 1, 2);
      }
    }
    // C: a single pluck, rendered alone: zoom 0..150 ms (left) and dB envelope 0..600 ms (right)
    const y = (await render(1, (e) => e.sfx('link', { step: 0 }, T0)))[0];
    const z0 = Math.floor(T0 * SR);
    const zn = Math.floor(0.15 * SR);
    g.fillStyle = '#fd7';
    for (let px = 0; px < 780; px++) {
      let lo = 0;
      let hi = 0;
      for (let i = z0 + Math.floor((px / 780) * zn); i < z0 + Math.floor(((px + 1) / 780) * zn); i++) {
        lo = Math.min(lo, y[i]);
        hi = Math.max(hi, y[i]);
      }
      g.fillRect(px, 750 - hi * 140 * 4, 1, Math.max(1, (hi - lo) * 140 * 4));
    }
    g.strokeStyle = '#f77';
    g.beginPath();
    const w = Math.floor(0.01 * SR);
    for (let px = 0; px < 780; px++) {
      const a = z0 + Math.floor((px / 780) * 0.15 * SR * 2 * 2);
      let m = 0;
      for (let i = a; i < a + w; i++) m = Math.max(m, Math.abs(y[i]));
      const yy = 610 + (-db(m) / 80) * 280;
      if (px) g.lineTo(820 + px, yy);
      else g.moveTo(820, yy);
    }
    g.stroke();
    // envelope numbers for step 0, 5 ms windows
    const w5 = Math.floor(0.005 * SR);
    const env: number[] = [];
    for (let i = z0; i < z0 + Math.floor(0.6 * SR); i += w5) {
      let m = 0;
      for (let j = i; j < i + w5; j++) m = Math.max(m, Math.abs(y[j]));
      env.push(db(m));
    }
    const pk = env.indexOf(Math.max(...env));
    const seg = env.slice(pk).filter((v) => v > env[pk] - 45);
    const mx = seg.length;
    const mean = seg.reduce((a, b) => a + b, 0) / mx;
    const tm = (mx - 1) / 2;
    let sxy = 0;
    let sxx = 0;
    let syy = 0;
    seg.forEach((v, i) => {
      sxy += (i - tm) * (v - mean);
      sxx += (i - tm) ** 2;
      syy += (v - mean) ** 2;
    });
    return {
      png: cv.toDataURL('image/png'),
      attackMs: pk * 5,
      decayDbPerSec: +((sxy / sxx) * 200).toFixed(1),
      decayR2: +((sxy * sxy) / (sxx * syy)).toFixed(3),
    };
  },
};

declare global {
  interface Window {
    __audio: typeof api;
  }
}
window.__audio = api;
