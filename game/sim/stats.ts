// Turns run records into the tables the balance work reads.
import { ETAGES } from '../src/core/balance';
import type { RunRecord } from './types';

const pct = (x: number, digits = 1): string => `${(100 * x).toFixed(digits)}%`;
const pad = (s: string | number, n: number): string => String(s).padStart(n);
const padR = (s: string | number, n: number): string => String(s).padEnd(n);
const avg = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export const winRate = (recs: RunRecord[]): number => (recs.length ? recs.filter((r) => r.won).length / recs.length : 0);

/** Half-width of the 95 % interval of a proportion. */
export const ci = (p: number, n: number): number => (n ? 1.96 * Math.sqrt((p * (1 - p)) / n) : 0);

export interface Summary {
  runs: number;
  winRate: number;
  ci: number;
  deathByEtage: number[];
  maxEtageShare: number;
  etage1Loss: number;
  avgChains: number;
  avgChainsWon: number;
  avgActions: number;
}

export function summarize(recs: RunRecord[]): Summary {
  const wr = winRate(recs);
  const deaths = new Array<number>(ETAGES + 1).fill(0);
  for (const r of recs) if (!r.won) deaths[r.etage]++;
  const share = deaths.map((d) => d / Math.max(1, recs.length));
  const won = recs.filter((r) => r.won);
  return {
    runs: recs.length,
    winRate: wr,
    ci: ci(wr, recs.length),
    deathByEtage: share,
    maxEtageShare: Math.max(...share),
    etage1Loss: share[1],
    avgChains: avg(recs.map((r) => r.chains)),
    avgChainsWon: avg(won.map((r) => r.chains)),
    avgActions: avg(recs.map((r) => r.actions)),
  };
}

export function overview(recs: RunRecord[], title: string): string {
  const s = summarize(recs);
  const lines: string[] = [];
  lines.push(`== ${title}`);
  lines.push(`runs ${s.runs}  win ${pct(s.winRate)} (±${pct(s.ci)})  chains/run ${s.avgChains.toFixed(1)} (won: ${s.avgChainsWon.toFixed(1)})  actions/run ${s.avgActions.toFixed(1)}`);
  lines.push('deaths by étage: ' + s.deathByEtage.slice(1).map((d, i) => `${i + 1}:${pct(d, 0)}`).join(' ') + `   (max ${pct(s.maxEtageShare, 0)})`);
  return lines.join('\n');
}

export function deathTable(recs: RunRecord[]): string {
  const rows: string[] = ['death by étage.branch (share of all runs):'];
  const count: Record<string, number> = {};
  for (const r of recs) if (!r.won) count[`${r.etage}.${r.branch}`] = (count[`${r.etage}.${r.branch}`] ?? 0) + 1;
  for (let e = 1; e <= ETAGES; e++) {
    rows.push(`  étage ${e}: ` + [0, 1, 2].map((b) => `${e}.${b}=${pad(pct((count[`${e}.${b}`] ?? 0) / recs.length), 6)}`).join('  '));
  }
  return rows.join('\n');
}

export function branchTable(recs: RunRecord[]): string {
  const rows = ['per branch: reached / pass rate / mean score÷quota (final) / Cueillettes used / Balancers used'];
  for (let e = 1; e <= ETAGES; e++) {
    for (let b = 0; b < 3; b++) {
      const rs = recs.flatMap((r) => r.branches.filter((x) => x.etage === e && x.branch === b));
      if (rs.length === 0) continue;
      const won = rs.filter((x) => x.won).length;
      rows.push(
        `  ${e}.${b}  n=${pad(rs.length, 5)}  pass ${pad(pct(won / rs.length), 6)}  ratio ${avg(rs.map((x) => x.score / x.quota)).toFixed(2)}  moves ${avg(rs.map((x) => x.movesUsed)).toFixed(1)}/${avg(rs.map((x) => x.moves)).toFixed(1)}  tosses ${avg(rs.map((x) => x.tossesUsed)).toFixed(1)}  totems ${avg(rs.map((x) => x.totems)).toFixed(1)}`,
      );
    }
  }
  return rows.join('\n');
}

export function shopTable(recs: RunRecord[]): string {
  const rows = ['noix at each shop (after the reward): mean on opening / on leaving / purchases (totems)'];
  const maxIndex = Math.max(0, ...recs.map((r) => r.shops.length));
  for (let i = 0; i < maxIndex; i++) {
    const shops = recs.flatMap((r) => (r.shops[i] ? [r.shops[i]] : []));
    if (shops.length < 5) break;
    rows.push(`  shop ${pad(i + 1, 2)}  n=${pad(shops.length, 5)}  open ${avg(shops.map((s) => s.noixOpen)).toFixed(1)}  leave ${avg(shops.map((s) => s.noixLeave)).toFixed(1)}  totems bought ${avg(shops.map((s) => s.bought.length)).toFixed(2)}`);
  }
  return rows.join('\n');
}

export interface PredatorRow {
  id: string;
  n: number;
  lost: number;
  kill: number;
  ratio: number;
}

export function predatorRows(recs: RunRecord[]): PredatorRow[] {
  const map = new Map<string, { n: number; lost: number; ratio: number[] }>();
  for (const r of recs) {
    for (const b of r.branches) {
      if (!b.boss) continue;
      const m = map.get(b.boss) ?? { n: 0, lost: 0, ratio: [] };
      m.n++;
      if (!b.won) m.lost++;
      m.ratio.push(b.score / b.quota);
      map.set(b.boss, m);
    }
  }
  return [...map.entries()]
    .map(([id, m]) => ({ id, n: m.n, lost: m.lost, kill: m.lost / m.n, ratio: avg(m.ratio) }))
    .sort((a, b) => b.kill - a.kill);
}

export function predatorTable(recs: RunRecord[]): string {
  const rows = ['predators: encounters / kills / kill rate per encounter / mean score÷quota'];
  for (const p of predatorRows(recs)) rows.push(`  ${padR(p.id, 14)} n=${pad(p.n, 5)}  kills ${pad(p.lost, 4)}  ${pad(pct(p.kill), 6)}  ratio ${p.ratio.toFixed(2)}`);
  return rows.join('\n');
}

export interface TotemRow {
  id: string;
  offered: number;
  held: number;
  pick: number;
  wrHeld: number;
  wrNot: number;
  /** Win rate of the runs that took it minus that of the runs offered it that left it: both survived to the same shop. */
  adjusted: number;
  mult: number;
  heldEnd: number;
}

export function totemRows(recs: RunRecord[], minOffered = 8): TotemRow[] {
  const ids = new Set<string>();
  for (const r of recs) for (const id of Object.keys(r.offered)) ids.add(id);
  const rows: TotemRow[] = [];
  for (const id of ids) {
    const offered = recs.filter((r) => r.offered[id] !== undefined);
    if (offered.length < minOffered) continue;
    const held = offered.filter((r) => r.held.includes(id));
    const skipped = offered.filter((r) => !r.held.includes(id));
    const wrHeld = winRate(held);
    const wrNot = winRate(skipped);
    let sum = 0;
    let n = 0;
    for (const r of recs) {
      const m = r.mult[id];
      if (m) {
        sum += m[0];
        n += m[1];
      }
    }
    rows.push({
      id,
      offered: offered.length,
      held: held.length,
      pick: held.length / offered.length,
      wrHeld,
      wrNot,
      adjusted: held.length >= 3 && skipped.length >= 3 ? wrHeld - wrNot : NaN,
      mult: n ? sum / n : NaN,
      heldEnd: recs.filter((r) => r.heldAtEnd.includes(id)).length,
    });
  }
  return rows.sort((a, b) => (b.adjusted || -9) - (a.adjusted || -9));
}

export function totemTable(recs: RunRecord[], top = 0): string {
  const rows = totemRows(recs);
  const shown = top > 0 ? [...rows.slice(0, top), ...(rows.length > top * 2 ? ['…' as const] : []), ...rows.slice(Math.max(top, rows.length - top))] : rows;
  const out = ['totems: offered runs / taken / pick rate / win% taken vs left / adjusted Δ / mean score multiplier when held (chains)'];
  for (const r of shown) {
    if (r === '…') {
      out.push('  …');
      continue;
    }
    out.push(
      `  ${padR(r.id, 18)} off ${pad(r.offered, 4)}  taken ${pad(r.held, 4)} (${pad(pct(r.pick, 0), 4)})  win ${pad(pct(r.wrHeld, 0), 4)} vs ${pad(pct(r.wrNot, 0), 4)}  Δ ${pad(Number.isNaN(r.adjusted) ? '—' : (100 * r.adjusted).toFixed(0), 4)}  ×${Number.isNaN(r.mult) ? '—' : r.mult.toFixed(2)}`,
    );
  }
  return out.join('\n');
}

export function purchaseTable(recs: RunRecord[]): string {
  const upgrades: Record<string, number> = {};
  const items: Record<string, number> = {};
  for (const r of recs) {
    for (const u of r.upgrades) upgrades[u] = (upgrades[u] ?? 0) + 1;
    for (const [k, v] of Object.entries(r.items)) items[k] = (items[k] ?? 0) + v;
  }
  const fmt = (m: Record<string, number>, per: number): string =>
    Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / per).toFixed(2)}`).join(', ');
  return `upgrades owned at the end (per run): ${fmt(upgrades, recs.length)}\nitems used (per run): ${fmt(items, recs.length)}`;
}

export function fullReport(recs: RunRecord[], title: string): string {
  return [overview(recs, title), deathTable(recs), branchTable(recs), shopTable(recs), predatorTable(recs), purchaseTable(recs), totemTable(recs)].join('\n\n');
}

/** One line per cell of a matrix. */
export function matrixLine(label: string, recs: RunRecord[]): string {
  const s = summarize(recs);
  const deaths = s.deathByEtage.slice(1).map((d) => pad(Math.round(100 * d), 3)).join('');
  return `  ${padR(label, 14)} win ${pad(pct(s.winRate), 6)} ±${pct(s.ci, 0).padStart(3)}  chains ${pad(s.avgChains.toFixed(0), 4)}  deaths% by étage [${deaths} ]  etage1 loss ${pct(s.etage1Loss)}`;
}
