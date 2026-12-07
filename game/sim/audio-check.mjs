// Offline measurement of the audio engine. Run from game/: node sim/audio-check.mjs
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const OUT = '/tmp/claude-0/s/284124522245/scratchpad';
const PORT = 5199;
const URL = `http://127.0.0.1:${PORT}/sim/audio-check.html`;
mkdirSync(OUT, { recursive: true });

const SFX = ['link', 'unlink', 'invalid', 'release', 'tile', 'totem', 'mult', 'total', 'noix', 'toss', 'fall', 'reshuffle',
  'bossAct', 'win', 'lose', 'climbWon', 'buy', 'sell', 'reroll', 'pack', 'levelUp', 'unlock', 'click', 'error'];
const LONG = new Set(['win', 'lose', 'climbWon', 'total']);
const MUSIC = ['menu', 'run', 'shop', 'boss'];

const vite = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };

try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(URL)).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => { console.error('page error', e); fails.push('page error'); });
  await page.goto(URL);
  await page.waitForFunction(() => window.__audio);
  const A = (fn, ...args) => page.evaluate(([f, a]) => window.__audio[f](...a), [fn, args]);

  const rows = [];
  for (const n of SFX) {
    const variants = n === 'total' ? [0, 0.5, 1] : n === 'link' || n === 'tile' || n === 'unlink' ? [0, 5, 11] : [undefined];
    for (const v of variants) {
      const o = n === 'total' ? { intensity: v } : v === undefined ? {} : { step: v };
      const s = await A('sfx', n, o);
      const label = v === undefined ? n : `${n}(${n === 'total' ? 'i=' : 's='}${v})`;
      rows.push({ label, ...s });
      check(s.peakDb >= -18 && s.peakDb <= -6, `${label} peak ${s.peakDb}`);
      check(s.clips === 0, `${label} clips`);
      check(s.maxDiff <= 0.3, `${label} click ${s.maxDiff}`);
      check(LONG.has(n) || s.dur < 1.5, `${label} too long ${s.dur}`);
    }
  }
  console.log('\nSFX');
  console.table(rows);

  const bursts = {};
  for (const k of ['tiles', 'stress']) {
    bursts[k] = await A('burst', k);
    check(bursts[k].clips === 0, `burst ${k} clips`);
    check(bursts[k].maxDiff <= 0.3, `burst ${k} click`);
  }
  console.log('\nBURSTS');
  console.table(bursts);

  const music = {};
  for (const m of MUSIC) {
    music[m] = await A('music', m, 20);
    check(music[m].peakDb < -14, `music ${m} peak ${music[m].peakDb}`);
    check(music[m].clips === 0, `music ${m} clips`);
    check(music[m].maxDiff <= 0.3, `music ${m} click`);
  }
  console.log('\nMUSIC (20 s)');
  console.table(music);

  const freqs = await A('linkFreqs', 12);
  console.log('\nlink fundamentals (Hz):', freqs.map((f) => f.toFixed(1)).join(' '));
  freqs.forEach((f, i) => i && check(f > freqs[i - 1], `link step ${i} not above step ${i - 1}`));

  const p = await A('plot');
  writeFileSync(`${OUT}/link-sequence.png`, Buffer.from(p.png.split(',')[1], 'base64'));
  console.log(`\npluck envelope: attack ${p.attackMs} ms, decay ${p.decayDbPerSec} dB/s, R2 of linear-in-dB fit ${p.decayR2}`);
  console.log(`png: ${OUT}/link-sequence.png`);
  writeFileSync(`${OUT}/audio-report.json`, JSON.stringify({ rows, bursts, music, freqs, p: { ...p, png: undefined } }, null, 1));
  await browser.close();
} finally {
  vite.kill();
}
console.log(fails.length ? `\nFAIL (${fails.length}):\n - ${fails.join('\n - ')}` : '\nALL TARGETS MET');
process.exit(fails.length ? 1 : 0);
