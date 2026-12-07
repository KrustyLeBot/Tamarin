// Balance simulator CLI.
//   npx tsx sim/run.ts --runs 300 --profile solid --troupe empereur --altitude 0 [--seed-prefix x] [--json out.json]
//   flags: --starter (only what a new profile has unlocked)  --matrix [troupes|altitudes|both]  --report short|full|totems
//          --workers N  --quota-mult x  --no-measure
import { writeFileSync } from 'node:fs';
import '../src/core';
import { REG } from '../src/core/registry';
import { defaultProfile, lockedIds } from '../src/meta/profile';
import { runParallel, specsFor } from './campaign';
import { fullReport, matrixLine, overview, deathTable, predatorTable, totemTable } from './stats';
import type { RunRecord, RunSpec } from './types';

function arg(name: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0) return fallback;
  const v = process.argv[i + 1];
  return v === undefined || v.startsWith('--') ? 'true' : v;
}
const flag = (name: string): boolean => process.argv.includes(`--${name}`);

async function main(): Promise<void> {
  const runs = Number(arg('runs', '100'));
  const profile = arg('profile', 'solid')!;
  const troupe = arg('troupe', 'empereur')!;
  const altitude = Number(arg('altitude', '0'));
  const prefix = arg('seed-prefix', 'sim-')!;
  const workers = Number(arg('workers', '4'));
  const quotaMult = arg('quota-mult') ? Number(arg('quota-mult')) : undefined;
  const locked = flag('starter') ? lockedIds(defaultProfile()) : undefined;
  const set: Record<string, number | string> = {};
  for (const kv of (arg('set') ?? '').split(',').filter(Boolean)) {
    const [k, v] = kv.split('=');
    set[k] = Number.isNaN(Number(v)) ? v : Number(v);
  }
  const base = (t: string, a: number): Omit<RunSpec, 'seed'> => ({ troupe: t, altitude: a, profile, locked, quotaMult, measure: !flag('no-measure'), set });
  const t0 = Date.now();
  const tag = `${profile}${flag('starter') ? ' starter-unlocks' : ''}`;

  const play = (t: string, a: number): Promise<RunRecord[]> => runParallel(specsFor(base(t, a), runs, `${prefix}${t}-${a}-`), workers);

  const all: Record<string, RunRecord[]> = {};
  if (flag('matrix')) {
    const which = arg('matrix', 'both');
    const kind = which === 'true' ? 'both' : which;
    if (kind === 'both' || kind === 'troupes') {
      console.log(`-- troupes (${tag}, altitude ${altitude}, ${runs} runs each)`);
      for (const id of REG.troupes.keys()) {
        const recs = await play(id, altitude);
        all[`troupe:${id}`] = recs;
        console.log(matrixLine(id, recs));
      }
    }
    if (kind === 'both' || kind === 'altitudes') {
      console.log(`-- altitudes (${tag}, troupe ${troupe}, ${runs} runs each)`);
      for (let a = 0; a <= REG.altitudes.length; a++) {
        const recs = await play(troupe, a);
        all[`altitude:${a}`] = recs;
        console.log(matrixLine(`altitude ${a}`, recs));
      }
    }
  } else {
    const recs = await play(troupe, altitude);
    all.main = recs;
    const title = `${tag} troupe ${troupe} altitude ${altitude}`;
    const report = arg('report', 'full');
    if (report === 'short') console.log(overview(recs, title));
    else if (report === 'totems') console.log(overview(recs, title) + '\n\n' + deathTable(recs) + '\n\n' + predatorTable(recs) + '\n\n' + totemTable(recs));
    else console.log(fullReport(recs, title));
  }
  console.log(`(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  const out = arg('json');
  if (out) writeFileSync(out, JSON.stringify(all));
}

void main().then(() => process.exit(0));
