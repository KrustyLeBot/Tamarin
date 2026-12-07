// Balance simulator: plays whole expeditions with the planning bot and a plain shop policy, and
// prints how far they get and how each branch's score compares with its quota.
import { act, newRun, totemDef, type RunState } from '../src/core';
import { bestMove } from './bot';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const RUNS = Number(args.runs ?? 12);
const DEPTH = Number(args.depth ?? 2);
const TROUPE = args.troupe ?? 'empereur';
const ALT = Number(args.alt ?? 0);

/** Buys totems by rarity then price while there is room and noix, nothing else. */
function shop(run: RunState): RunState {
  for (let guard = 0; guard < 10; guard++) {
    const s = run.shop!;
    if (s.open) {
      run = act(run, { a: 'pick', index: 0 }).run;
      continue;
    }
    const offer = s.offers
      .filter((o) => !o.sold && o.type === 'totem' && o.cost <= run.noix && run.totems.length < run.totemSlots)
      .sort((a, b) => b.cost - a.cost)[0];
    if (!offer) break;
    run = act(run, { a: 'buy', uid: offer.uid }).run;
  }
  return act(run, { a: 'leaveShop' }).run;
}

interface Line { etage: number; branch: number; ratio: number; boss: string | null }

function play(seed: string): { etage: number; won: boolean; lines: Line[]; totems: string[] } {
  let run = newRun({ seed, mode: 'normal', troupe: TROUPE, altitude: ALT });
  const lines: Line[] = [];
  for (let guard = 0; guard < 2000; guard++) {
    if (run.phase === 'map') run = act(run, { a: 'start' }).run;
    else if (run.phase === 'branch') {
      const b = run.b!;
      const next = act(run, bestMove(run, DEPTH)).run;
      if (next.phase !== 'branch') lines.push({ etage: run.etage, branch: run.branch, ratio: (next.b?.score ?? b.score) / b.quota, boss: b.boss });
      run = next;
    } else if (run.phase === 'reward') run = act(run, { a: 'collect' }).run;
    else if (run.phase === 'shop') run = shop(run);
    else break;
  }
  return { etage: run.etage, won: run.phase === 'won', lines, totems: run.totems.map((t) => totemDef(t.id).name) };
}

const results = [];
const t0 = Date.now();
for (let i = 0; i < RUNS; i++) {
  const r = play(`sim-${i}`);
  results.push(r);
  console.log(`run ${i}: étage ${r.etage}${r.won ? ' (gagné)' : ''} · ${r.totems.join(', ')}`);
}
const deaths: Record<number, number> = {};
for (const r of results) if (!r.won) deaths[r.etage] = (deaths[r.etage] ?? 0) + 1;
console.log(`\n${RUNS} runs, depth ${DEPTH}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
console.log('won', results.filter((r) => r.won).length, 'deaths by étage', JSON.stringify(deaths));
const byBranch: Record<string, number[]> = {};
for (const r of results) for (const l of r.lines) (byBranch[`${l.etage}.${l.branch}`] ??= []).push(l.ratio);
for (const [k, v] of Object.entries(byBranch)) {
  const s = [...v].sort((a, b) => a - b);
  console.log(`${k}  n=${v.length}  médiane score/quota ${s[Math.floor(s.length / 2)].toFixed(2)}  min ${s[0].toFixed(2)}`);
}
const byBoss: Record<string, number[]> = {};
for (const r of results) for (const l of r.lines) if (l.boss) (byBoss[l.boss] ??= []).push(l.ratio);
console.log('\nprédateurs (score/quota):');
for (const [k, v] of Object.entries(byBoss).sort()) console.log(`  ${k.padEnd(16)} ${v.map((x) => x.toFixed(2)).join(' ')}`);
