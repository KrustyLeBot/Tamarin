// The simulated players. `playRun` drives a whole expedition through `act` only (like the UI does);
// what differs between novice, solid and expert is in `profiles.ts`.
import '../src/core';
import { ETAGES } from '../src/core/balance';
import { act, newRun } from '../src/core/run';
import { itemDef, totemDef } from '../src/core/registry';
import { refill, removeCells } from '../src/core/ops';
import { hashSeed } from '../src/core/rng';
import { scoreChain } from '../src/core/scoring';
import type { RunState, TotemInst } from '../src/core/types';
import { clusters, engraisKind, mainKind, planBoardItem, planKindItem, rankedKinds } from './itemuse';
import { PROFILES } from './profiles';
import { searchChains, type Cand } from './search';
import { novice, orderTotems, runShop } from './shopbot';
import type { BotState, BranchRecord, RunRecord, RunSpec } from './types';
import { botRand, lite, whatIf } from './util';

import { neighbours } from '../src/core/board';

/** Best chain by bounded search: the helper the content tests use. */
export function bestChain(run: RunState, budget = 4000): { path: number[]; score: number } | null {
  const c = searchChains(run, { budget })[0];
  return c ? { path: c.path, score: c.score } : null;
}

function doAct(st: BotState, action: Parameters<typeof act>[1]): void {
  st.run = act(st.run, action).run;
  st.actions++;
}

// ---------------------------------------------------------------- measuring

/** How much each held totem is worth on this chain: score with it over score without it. */
function measureTotems(st: BotState, path: number[], score: number): void {
  const run = st.run;
  if (!st.measure || run.totems.length === 0 || score <= 0) return;
  const c = lite(run);
  for (const inst of run.totems) {
    c.totems = run.totems.filter((t) => t.uid !== inst.uid);
    // Random totems are valued at their expectation: one third of the time triggered.
    let without: number;
    if (inst.id === 'roulette') without = score;
    else without = scoreChain(c, path, null, true).score;
    const ratio = without > 0 ? score / without : 1;
    const slot = (st.rec.mult[inst.id] ??= [0, 0]);
    slot[0] += Math.min(ratio, 50);
    slot[1] += 1;
  }
}

// ---------------------------------------------------------------- tossing

function tossCandidates(st: BotState, best: Cand): number[][] {
  const run = st.run;
  const b = run.b!;
  const size = b.rules.tossSize;
  const free = (cell: number): boolean => !!b.board[cell] && !b.board[cell]!.locked;
  const kindsToTry = new Set<string>();
  const bestKind = b.board[best.path[0]]?.kind;
  if (bestKind) kindsToTry.add(bestKind);
  const ranked = rankedKinds(run);
  kindsToTry.add(ranked[0]);
  if (st.profile.tossCands > 5) kindsToTry.add(ranked[1]);
  const out: number[][] = [];
  for (const kind of kindsToTry) {
    const group = clusters(run, kind)[0] ?? [];
    const inGroup = new Set(group);
    const adjacency = new Map<number, number>();
    for (const c of group) for (const n of neighbours(c, b.rules)) if (!inGroup.has(n) && free(n) && b.board[n]!.kind !== kind) adjacency.set(n, (adjacency.get(n) ?? 0) + 1);
    const blockers = [...adjacency.entries()].sort((x, y) => y[1] - x[1]).map((e) => e[0]);
    if (blockers.length) out.push(blockers.slice(0, size));
    if (blockers.length > 3) out.push(blockers.slice(0, 3));
  }
  // Fruits that cannot join anything: throwing them costs nothing.
  const lonely: number[] = [];
  for (let cell = 0; cell < b.board.length; cell++) {
    const t = b.board[cell];
    if (!t || !free(cell)) continue;
    if (!neighbours(cell, b.rules).some((n) => b.board[n]?.kind === t.kind)) lonely.push(cell);
  }
  if (lonely.length >= 2) out.push(lonely.slice(0, size));
  // The kinds the bot builds on the least.
  const weak = rankedKinds(run).slice(-2);
  const weakCells = b.board.flatMap((t, cell) => (t && free(cell) && weak.includes(t.kind) ? [cell] : []));
  if (weakCells.length >= 2) out.push(weakCells.slice(0, size));
  return out.slice(0, st.profile.tossCands);
}

/** Expected best chain after throwing `cells`, over a few refills of the bag in a random order. */
function afterToss(st: BotState, cells: number[], seed: number): number {
  let sum = 0;
  const n = st.profile.tossSamples;
  for (let i = 0; i < n; i++) {
    const c = whatIf(st.run, seed + i);
    removeCells(c, cells);
    refill(c);
    sum += searchChains(c, { budget: st.profile.tossBudget })[0]?.score ?? 0;
  }
  return sum / n;
}

function tryToss(st: BotState, best: Cand, need: number): boolean {
  const run = st.run;
  const b = run.b!;
  if (b.tossesLeft <= 0 || best.score >= need) return false;
  const pace = need / b.movesLeft;
  const keepForEconome = run.totems.some((t) => t.id === 'econome');
  const hungry = best.score < pace * (keepForEconome ? 0.8 : 1.25);
  if (!hungry) return false;
  let top: { cells: number[]; value: number } | null = null;
  const seed = Math.floor(st.rand() * 1e9);
  for (const cells of tossCandidates(st, best)) {
    const value = afterToss(st, cells, seed);
    if (!top || value > top.value) top = { cells, value };
  }
  if (!top || top.value < best.score * 1.08) return false;
  doAct(st, { a: 'toss', cells: top.cells });
  return true;
}

// ---------------------------------------------------------------- items

function useAt(st: BotState, index: number): void {
  const id = st.run.items[index];
  const def = itemDef(id);
  let use;
  if (def.target === 'kind') {
    const kind = engraisKind(id);
    use = kind ? undefined : planKindItem(st.run, id) ?? undefined;
  } else if (def.target === 'tiles') use = planBoardItem(st.run, id) ?? undefined;
  doAct(st, { a: 'item', index, use });
  st.rec.items[id] = (st.rec.items[id] ?? 0) + 1;
}

/** Items that do not need a board: Engrais on a kind worth building on, Bouture, Machette. */
function useFreeItems(st: BotState): void {
  if (!st.profile.items) return;
  for (let guard = 0; guard < 8; guard++) {
    const run = st.run;
    let used = false;
    for (let i = 0; i < run.items.length; i++) {
      const id = run.items[i];
      const def = itemDef(id);
      const kind = engraisKind(id);
      if (kind && rankedKinds(run).slice(0, 2).includes(kind)) {
        useAt(st, i);
        used = true;
      } else if (id === 'bouture' && run.deck.length < 70) {
        useAt(st, i);
        used = true;
      } else if (id === 'machette' && def.canUse!(run) && run.deck.length > 40) {
        useAt(st, i);
        used = true;
      }
      if (used) break;
    }
    if (!used) return;
  }
}

/** Items that act on the board are used as soon as the branch starts. */
function useBoardItems(st: BotState): void {
  if (!st.profile.items) return;
  for (let guard = 0; guard < 8 && st.run.phase === 'branch'; guard++) {
    const run = st.run;
    let used = false;
    for (let i = 0; i < run.items.length; i++) {
      const id = run.items[i];
      const def = itemDef(id);
      if (def.target !== 'tiles' || def.family !== 'greffe') continue;
      if (def.canUse && !def.canUse(run)) continue;
      if (!planBoardItem(run, id)) continue;
      useAt(st, i);
      used = true;
      break;
    }
    if (!used) return;
  }
}

/** Ruses are saved for when the branch is going badly. True when one was used. */
function useRuse(st: BotState, best: Cand, need: number): boolean {
  if (!st.profile.items) return false;
  const run = st.run;
  const b = run.b!;
  const m = b.movesLeft;
  const behind = need / m > best.score * 1.05;
  for (let i = 0; i < run.items.length; i++) {
    const id = run.items[i];
    let use = false;
    if (id === 'seve_doree') use = (best.score * 2 >= need && best.score < need) || (behind && m <= 2);
    else if (id === 'sablier') use = m === 1 && best.score < need;
    else if (id === 'lance_pierre') use = b.tossesLeft === 0 && behind && m >= 2;
    else if (id === 'tornade') use = behind && best.score < 0.5 * st.emaBest && m >= 2;
    if (use) {
      useAt(st, i);
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------- chains

/** The chain to play: a winner when there is one, else the best, judged by the board it leaves when the profile looks ahead. */
function choose(st: BotState, cands: Cand[], need: number): Cand {
  const winners = cands.filter((c) => c.score >= need);
  if (winners.length) return winners.sort((a, b) => b.noix - a.noix || b.score - a.score)[0];
  const b = st.run.b!;
  if (st.profile.lookahead > 0 && b.movesLeft > 1) {
    let top: { c: Cand; v: number } | null = null;
    const seed = Math.floor(st.rand() * 1e9);
    for (const cand of cands.slice(0, st.profile.lookahead)) {
      if (cand.score < 0.7 * cands[0].score) break;
      const c = whatIf(st.run, seed);
      const res = scoreChain(c, cand.path, null);
      removeCells(c, [...cand.path, ...res.ctx.blasted.map((h) => h.cell)]);
      c.b!.movesLeft--;
      c.b!.moveIndex++;
      refill(c);
      const after = searchChains(c, { budget: st.profile.tossBudget })[0]?.score ?? 0;
      const v = cand.score + 0.85 * after;
      if (!top || v > top.v) top = { c: cand, v };
    }
    if (top) return top.c;
  }
  if (st.profile.slip > 0 && cands.length > 1 && st.rand() < st.profile.slip) return cands[1 + Math.floor(st.rand() * (cands.length - 1))];
  return cands[0];
}

function endBranch(st: BotState, won: boolean, startMoves: number, tossesUsed: number): void {
  const b = st.run.b!;
  const rec: BranchRecord = {
    etage: st.run.etage, branch: st.run.branch, boss: b.boss, quota: b.quota, score: b.score, moves: startMoves,
    movesUsed: b.moveIndex, tossesUsed, won, totems: st.run.totems.length,
  };
  st.rec.branches.push(rec);
}

function playBranch(st: BotState): void {
  const start = st.run.b!;
  const startMoves = start.movesLeft;
  useBoardItems(st);
  for (let guard = 0; guard < 80 && st.run.phase === 'branch'; guard++) {
    const run = st.run;
    const b = run.b!;
    const need = b.quota - b.score;
    const cands = searchChains(run, { budget: st.profile.budget, keep: st.profile.keep });
    if (cands.length === 0) throw new Error('no chain on a playable board');
    const best = cands[0];
    st.emaBest = st.emaBest === 0 ? best.score : st.emaBest * 0.9 + best.score * 0.1;
    if (useRuse(st, best, need)) continue;
    if (st.profile.toss === 'smart' && tryToss(st, best, need)) continue;
    const pick = choose(st, cands, need);
    measureTotems(st, pick.path, pick.score);
    const len = pick.path.length;
    st.typicalLen = st.typicalLen * 0.8 + len * 0.2;
    doAct(st, { a: 'chain', path: pick.path });
    st.rec.chains++;
  }
  endBranch(st, st.run.phase === 'reward', startMoves, st.run.b!.tossesUsed);
}

// ---------------------------------------------------------------- the run

function noteOffers(st: BotState, ids: string[]): void {
  for (const id of ids) {
    if (st.rec.offered[id] === undefined) st.rec.offered[id] = st.rec.branches.length;
  }
}

function noteHeld(st: BotState): void {
  for (const inst of st.run.totems) if (!st.rec.held.includes(inst.id)) st.rec.held.push(inst.id);
}

function shopTurn(st: BotState): void {
  const run = st.run;
  const shop = run.shop!;
  const before = new Set(run.totems.map((t: TotemInst) => t.uid));
  const offered = shop.offers.flatMap((o) => (o.type === 'totem' ? [o.totem.id] : []));
  noteOffers(st, offered);
  const noixOpen = run.noix;
  if (st.profile.shop === 'mc') runShop(st);
  else novice(st);
  useFreeItems(st);
  const boughtTotems = st.run.totems.filter((t) => !before.has(t.uid)).map((t) => t.id);
  for (const id of boughtTotems) st.rec.bought[id] = (st.rec.bought[id] ?? 0) + 1;
  noteHeld(st);
  st.rec.shops.push({ index: st.rec.branches.filter((b) => b.won).length, noixOpen, noixLeave: st.run.noix, bought: boughtTotems, offered });
  doAct(st, { a: 'leaveShop' });
}

export function playRun(spec: RunSpec): RunRecord {
  const preset = PROFILES[spec.profile];
  if (!preset) throw new Error(`Unknown profile ${spec.profile}`);
  const profile = { ...preset, ...spec.set };
  let run = newRun({ seed: spec.seed, mode: 'normal', troupe: spec.troupe, altitude: spec.altitude, locked: spec.locked });
  if (spec.quotaMult) run.flags.quotaMult = (run.flags.quotaMult ?? 1) * spec.quotaMult;
  const rec: RunRecord = {
    seed: spec.seed, troupe: spec.troupe, altitude: spec.altitude, profile: spec.profile, won: false, etage: 1, branch: 0, killedBy: null,
    chains: 0, actions: 0, totalScore: 0, branches: [], shops: [], offered: {}, bought: {}, held: [], heldAtEnd: [], mult: {}, upgrades: [], items: {},
  };
  const st: BotState = { run, rand: botRand(spec.seed), profile, rec, emaBest: 0, typicalLen: 4, actions: 0, measure: spec.measure ?? true };
  noteHeld(st);
  for (let guard = 0; guard < 4000; guard++) {
    const phase = st.run.phase;
    if (phase === 'won' || phase === 'lost') break;
    if (phase === 'map') {
      useFreeItems(st);
      doAct(st, { a: 'start' });
      if (st.run.phase === 'branch') playBranch(st);
    } else if (phase === 'reward') doAct(st, { a: 'collect' });
    else if (phase === 'shop') shopTurn(st);
    else throw new Error(`unexpected phase ${phase}`);
  }
  run = st.run;
  rec.won = run.phase === 'won';
  rec.etage = rec.won ? ETAGES : run.etage;
  rec.branch = rec.won ? 2 : run.branch;
  rec.killedBy = rec.won ? null : run.b?.boss ?? null;
  rec.actions = st.actions;
  rec.totalScore = run.stats.totalScore;
  rec.heldAtEnd = run.totems.map((t) => t.id);
  rec.upgrades = [...run.upgrades];
  void hashSeed;
  void totemDef;
  return rec;
}

export { mainKind };
