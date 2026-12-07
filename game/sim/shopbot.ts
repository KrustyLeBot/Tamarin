// The shop brain of the solid and expert bots: every option is valued in "noix" by a quick Monte-Carlo
// estimate of what it does to the best chain of a few random boards (the same boards with and without it).
import { ETAGES, INTEREST_STEP } from '../src/core/balance';
import { act, resolveRules } from '../src/core/run';
import { itemDef, totemDef, upgradeDef } from '../src/core/registry';
import { hashSeed } from '../src/core/rng';
import { totemSellValue } from '../src/core/shop';
import type { Offer, PackChoice, RunState, TotemInst } from '../src/core/types';
import { engraisKind, mainKind, modOfItem, planBoardItem, rankedKinds } from './itemuse';
import { searchChains } from './search';
import type { BotState } from './types';
import { lite } from './util';

/** Totems whose effect is a multiplier: they go after the additive ones in the row. */
const MULT = new Set([
  'rafle', 'roulette', 'metronome', 'escalier', 'fil_a_plomb', 'liane', 'quatre_coins', 'funambule', 'dernier_souffle', 'tout_ou_rien',
  'fruit_defendu', 'vieux_sage', 'boa', 'horloger', 'usurier', 'arc_en_ciel', 'idee_fixe', 'jumelles',
]);

/** Noix per branch a totem earns outside of scoring. */
const ECON: Record<string, number> = { radin: 3, glaneur: 1.5, rentier: 1.2, marchand: 0.7, chercheur_dor: 0.5 };
/** Gain (1 = +100 %) of totems whose effect the one-chain estimate cannot see. */
const PRIOR_GAIN: Record<string, number> = {
  jardinier: 0.1, botaniste: 0.1, pollinisation: 0.15, alchimiste: 0.15, recycleur: 0.08, collectionneur: 0.1, glouton: 0.12, vieux_sage: 0.2,
  horloger: 0.2, balancoire: 0.04, petite_main: 0.05,
};
/** Parasite fades: it is worth a fraction of its current number. */
const FADING = new Set(['parasite']);

const remainingBranches = (run: RunState): number => (ETAGES - ((run.etage - 1) % ETAGES)) * 3 - run.branch;

export function orderTotems(st: BotState): void {
  const run = st.run;
  const rank = (inst: TotemInst): number => {
    if (inst.id === 'roi_jungle') return 4;
    if (inst.id === 'miroir') return 2.5;
    if (MULT.has(inst.id)) return 3;
    return 1;
  };
  const target = [...run.totems].sort((a, b) => rank(a) - rank(b));
  for (let i = 0; i < target.length; i++) {
    const from = st.run.totems.findIndex((t) => t.uid === target[i].uid);
    if (from !== i) {
      st.run = act(st.run, { a: 'moveTotem', from, to: i }).run;
      st.actions++;
    }
  }
}

// ---------------------------------------------------------------- Monte-Carlo samples

interface Sample {
  run: RunState;
  base: number;
}

interface Samples {
  list: Sample[];
  /** Marginal value of each owned totem, by uid (valid for this set of boards and this row). */
  owned: Map<number, number>;
  /** Values already computed for these boards, by option. */
  memo: Map<string, number>;
}

function memoised(samples: Samples, key: string, compute: () => number): number {
  let v = samples.memo.get(key);
  if (v === undefined) {
    v = compute();
    samples.memo.set(key, v);
  }
  return v;
}

function refreshRules(clone: RunState): void {
  const b = clone.b!;
  const rules = resolveRules(clone, b.boss);
  b.rules = rules;
  b.tossesLeft = Math.max(0, rules.tosses - b.tossesUsed);
  b.movesLeft = Math.max(1, rules.moves - b.moveIndex);
}

function proxy(st: BotState, clone: RunState): number {
  const best = searchChains(clone, { budget: st.profile.sampleBudget })[0]?.score ?? 1;
  const b = clone.b!;
  // One branch is roughly its Cueillettes times its typical best chain; Balancers add a little on top.
  return Math.max(1, best) * b.rules.moves * (1 + 0.04 * b.rules.tosses);
}

function makeSamples(st: BotState, owned: Map<number, number> = new Map()): Samples {
  const out: Sample[] = [];
  const n = st.profile.samples;
  for (let i = 0; i < n; i++) {
    const c = structuredClone(st.run);
    c.shop = null;
    c.phase = 'map';
    c.rng.deck = (hashSeed(`${c.seed}/s${i}/${c.noix}/${c.deck.length}`) ^ c.rng.deck) >>> 0;
    const started = act(c, { a: 'start' }).run;
    if (started.phase !== 'branch') continue;
    const b = started.b!;
    const moves = b.rules.moves;
    const order = [0, moves - 1, 1, moves - 2, 2, moves - 3];
    const k = Math.max(0, Math.min(moves - 1, order[i % order.length]));
    b.moveIndex = k;
    b.movesLeft = moves - k;
    if (k > 0) {
      b.tossesUsed = b.rules.tosses > 0 ? 1 : 0;
      b.tossesLeft = b.rules.tosses - b.tossesUsed;
      const len = Math.round(st.typicalLen);
      b.last = { kind: mainKind(started), count: len, length: len, score: Math.round(st.emaBest * 0.7) };
      b.kindsPlayed = Array.from({ length: k }, () => mainKind(started));
    }
    out.push({ run: started, base: proxy(st, started) });
  }
  return { list: out, owned, memo: new Map() };
}

/** Relative gain of a change applied to the sampled boards (0.2 = +20 % branch score). */
function gainOf(st: BotState, samples: Samples, mutate: (clone: RunState, k: number) => void): number {
  if (samples.list.length === 0) return 0;
  let sum = 0;
  for (const s of samples.list) {
    const clone = lite(s.run);
    mutate(clone, clone.b!.moveIndex);
    refreshRules(clone);
    sum += proxy(st, clone) / s.base;
  }
  return sum / samples.list.length - 1;
}

const withTotem = (clone: RunState, inst: TotemInst, replace?: number): TotemInst => {
  const copy: TotemInst = { ...inst, data: { ...inst.data } };
  if (replace !== undefined) clone.totems = clone.totems.filter((t) => t.uid !== replace);
  clone.totems = [...clone.totems, copy];
  totemDef(copy.id).onBuy?.(clone, copy);
  if (copy.id === 'horloger') copy.data.n = clone.b!.moveIndex % 3;
  return copy;
};

function totemValue(st: BotState, samples: Samples, inst: TotemInst, replace?: number): number {
  return memoised(samples, `t${inst.uid}/${replace ?? ''}`, () => totemValueRaw(st, samples, inst, replace));
}

function totemValueRaw(st: BotState, samples: Samples, inst: TotemInst, replace?: number): number {
  const id = inst.id;
  let gain = gainOf(st, samples, (clone) => {
    withTotem(clone, inst, replace);
  });
  if (PRIOR_GAIN[id] !== undefined) gain = Math.max(gain, PRIOR_GAIN[id]);
  let value = gain * st.profile.gainWeight;
  if (FADING.has(id)) value *= 0.5;
  value += (ECON[id] ?? 0) * Math.min(remainingBranches(st.run), 14) * 0.5;
  return value;
}

/** Marginal value of a totem the bot owns: what the row loses without it. */
function ownedValue(st: BotState, samples: Samples, inst: TotemInst): number {
  const cached = samples.owned.get(inst.uid);
  if (cached !== undefined) return cached;
  let loss = -gainOf(st, samples, (clone) => {
    const gone = clone.totems.find((t) => t.uid === inst.uid)!;
    clone.totems = clone.totems.filter((t) => t.uid !== inst.uid);
    totemDef(gone.id).onSell?.(clone, { ...gone, data: { ...gone.data, on: 1 } });
  });
  loss = Math.max(0, loss / (1 - Math.min(0.9, loss))) ;
  if (PRIOR_GAIN[inst.id] !== undefined) loss = Math.max(loss, PRIOR_GAIN[inst.id]);
  const value = loss * st.profile.gainWeight + (ECON[inst.id] ?? 0) * Math.min(remainingBranches(st.run), 14) * 0.5;
  samples.owned.set(inst.uid, value);
  return value;
}

// ---------------------------------------------------------------- options

const RUSE_VALUE: Record<string, number> = { sablier: 7, seve_doree: 6, lance_pierre: 3.5, tornade: 3 };
const GREFFE_VALUE: Record<string, number> = { bouture: 3.5, machette: 3, pinceau: 3, elagage: 3, clonage: 3.5 };
const MOD_VALUE: Record<string, number> = { epice: 6, givre: 6, jumeau: 5, juteux: 4, explosif: 4, murissant: 4, dore: 3, cameleon: 3 };

function itemValue(st: BotState, samples: Samples, id: string): number {
  return memoised(samples, `i${id}`, () => itemValueRaw(st, samples, id));
}

function itemValueRaw(st: BotState, samples: Samples, id: string): number {
  const run = st.run;
  const def = itemDef(id);
  const kind = engraisKind(id);
  if (kind) {
    if (!rankedKinds(run).slice(0, 2).includes(kind)) return 0;
    const g = gainOf(st, samples, (clone) => {
      clone.kindLevels[kind] = (clone.kindLevels[kind] ?? 1) + 1;
    });
    return g * st.profile.gainWeight;
  }
  if (RUSE_VALUE[id] !== undefined) return RUSE_VALUE[id];
  const mod = modOfItem(id);
  if (mod) {
    const ref = samples.list[0]?.run;
    if (!ref) return MOD_VALUE[mod];
    const use = planBoardItem(ref, id);
    if (!use?.cells) return 0;
    const cells = use.cells;
    const g = gainOf(st, samples, (clone) => {
      for (const c of cells) if (clone.b!.board[c]) clone.b!.board[c]!.mod = mod;
    });
    return Math.max(g * 0.6 * st.profile.gainWeight, MOD_VALUE[mod] * 0.5);
  }
  if (id === 'bouture' && run.deck.length >= 70) return 1;
  return GREFFE_VALUE[id] ?? def.cost;
}

function upgradeValue(st: BotState, id: string, weakestOwned: number): number {
  const run = st.run;
  const R = Math.min(remainingBranches(run), 12);
  const moves = resolveRules(run, null).moves;
  const full = run.totems.length >= run.totemSlots;
  switch (id) {
    case 'hamac':
    case 'hamac_double':
      return (1 / moves) * st.profile.gainWeight;
    case 'catapulte': return 3.5;
    case 'autel':
    case 'grand_autel': return full ? Math.max(14, weakestOwned + 6) : 4;
    case 'besace': return 3;
    case 'etal': return 3 + 0.2 * R;
    case 'grand_panier': return 3;
    case 'coffre_fort': return run.noix >= 20 ? 1.5 * R : 0.3 * R;
    case 'bon_reduction': return 0.7 * R;
    case 'relance_offerte': return 0.5 * R;
    default: return upgradeDef(id).cost * 0.6;
  }
}

const INTEREST_WEIGHT = 0.5;

/** Noix the purchase really costs: its price plus the interest it makes the bot lose. */
function effectiveCost(st: BotState, price: number): number {
  const run = st.run;
  const before = Math.min(run.eco.interestCap, Math.floor(run.noix / INTEREST_STEP));
  const after = Math.min(run.eco.interestCap, Math.floor((run.noix - price) / INTEREST_STEP));
  const horizon = Math.min(remainingBranches(run), 10);
  return price + (before - after) * horizon * INTEREST_WEIGHT;
}

interface Choice {
  kind: 'buy' | 'swap';
  offer: Offer;
  net: number;
  sell?: number;
}

function evaluateOffers(st: BotState, samples: Samples): { choices: Choice[]; weakest: { inst: TotemInst; value: number } | null } {
  const run = st.run;
  const shop = run.shop!;
  const choices: Choice[] = [];
  const full = run.totems.length >= run.totemSlots;
  const weakest = full ? weakestOwned(st, samples) : null;
  const slotsFree = !full;
  const itemRoom = run.items.length < run.itemSlots;
  const all = [...shop.offers, ...shop.packs, ...(shop.upgrade ? [shop.upgrade] : [])];
  for (const offer of all) {
    if (offer.sold) continue;
    if (offer.type === 'totem') {
      if (slotsFree) {
        if (offer.cost > run.noix) continue;
        choices.push({ kind: 'buy', offer, net: totemValue(st, samples, offer.totem) - effectiveCost(st, offer.cost) });
      } else if (weakest) {
        const sell = totemSellValue(run, weakest.inst);
        if (offer.cost > run.noix + sell) continue;
        // The estimate already includes losing the weakest totem; only its noix income is left to take off.
        const econLost = (ECON[weakest.inst.id] ?? 0) * Math.min(remainingBranches(run), 14) * 0.5;
        const v = totemValue(st, samples, offer.totem, weakest.inst.uid) - econLost;
        choices.push({ kind: 'swap', offer, net: v - effectiveCost(st, Math.max(0, offer.cost - sell)), sell: weakest.inst.uid });
      }
      continue;
    }
    if (offer.cost > run.noix) continue;
    if (offer.type === 'item') {
      if (!itemRoom) continue;
      choices.push({ kind: 'buy', offer, net: itemValue(st, samples, offer.item) - effectiveCost(st, offer.cost) });
    } else if (offer.type === 'upgrade') {
      choices.push({ kind: 'buy', offer, net: upgradeValue(st, offer.upgrade, weakest?.value ?? 0) - effectiveCost(st, offer.cost) });
    } else {
      let value = 3;
      if (offer.pack === 'pack_totem') value = slotsFree ? 10 : 3;
      else if (offer.pack === 'pack_engrais') value = Math.max(2, itemValue(st, samples, `engrais_${mainKind(run)}`) * 0.9);
      else if (offer.pack === 'pack_greffe') value = 3.5;
      choices.push({ kind: 'buy', offer, net: value - effectiveCost(st, offer.cost) });
    }
  }
  return { choices, weakest };
}

function doAct(st: BotState, action: Parameters<typeof act>[1]): void {
  st.run = act(st.run, action).run;
  st.actions++;
}

function weakestOwned(st: BotState, samples: Samples): { inst: TotemInst; value: number } | null {
  let weakest: { inst: TotemInst; value: number } | null = null;
  for (const inst of st.run.totems) {
    const value = ownedValue(st, samples, inst);
    if (!weakest || value < weakest.value) weakest = { inst, value };
  }
  return weakest;
}

function openPack(st: BotState, owned: Map<number, number>): void {
  const open = st.run.shop!.open;
  if (!open) return;
  const samples = makeSamples(st, owned);
  const run = st.run;
  let best = -Infinity;
  let bestIndex = -1;
  let sellFirst: number | undefined;
  const weakest = run.totems.length >= run.totemSlots ? weakestOwned(st, samples) : null;
  open.choices.forEach((choice: PackChoice, index) => {
    let v = -Infinity;
    let sell: number | undefined;
    if (choice.type === 'totem') {
      if (run.totems.length < run.totemSlots) v = totemValue(st, samples, choice.totem);
      else if (weakest) {
        v = totemValue(st, samples, choice.totem, weakest.inst.uid) - weakest.value;
        sell = weakest.inst.uid;
      }
    } else if (choice.type === 'item') {
      const def = itemDef(choice.item);
      if (def.family === 'engrais' || run.items.length < run.itemSlots) v = itemValue(st, samples, choice.item);
    } else {
      v = (MOD_VALUE[choice.mod] ?? 3) * (choice.kind === mainKind(run) ? 1.3 : 0.7);
    }
    if (v > best) {
      best = v;
      bestIndex = index;
      sellFirst = sell;
    }
  });
  if (bestIndex < 0 || best < 1) {
    doAct(st, { a: 'skipPack' });
    return;
  }
  if (sellFirst !== undefined) {
    const slot = st.run.totems.findIndex((t) => t.uid === sellFirst);
    doAct(st, { a: 'sellTotem', slot });
  }
  doAct(st, { a: 'pick', index: bestIndex });
}

export function runShop(st: BotState): void {
  const prof = st.profile;
  let rerolled = 0;
  let samples: Samples | null = null;
  // Marginal values of owned totems barely move within one shop: kept across fresh boards.
  const owned = new Map<number, number>();
  for (let guard = 0; guard < 24; guard++) {
    const shop = st.run.shop!;
    if (shop.open) {
      openPack(st, owned);
      samples = null;
      continue;
    }
    samples ??= makeSamples(st, owned);
    const { choices } = evaluateOffers(st, samples);
    choices.sort((a, b) => b.net - a.net);
    const top = choices[0];
    if (top && top.net > 0.5) {
      if (top.kind === 'swap') {
        const slot = st.run.totems.findIndex((t) => t.uid === top.sell);
        doAct(st, { a: 'sellTotem', slot });
      }
      doAct(st, { a: 'buy', uid: top.offer.uid });
      if (top.offer.type === 'totem') orderTotems(st);
      // Only what changes the boards' score needs fresh ones.
      const scoring = top.offer.type === 'totem' || top.offer.type === 'pack' || (top.offer.type === 'item' && !!engraisKind(top.offer.item));
      if (scoring) samples = null;
      continue;
    }
    // Spending above the interest cap costs nothing: only that surplus pays for rerolls.
    const spare = st.run.noix - shop.rerollCost - st.run.eco.interestCap * INTEREST_STEP;
    const free = shop.freeRerolls > 0;
    const want = st.run.totems.length < st.run.totemSlots || (top && top.net > -3);
    if (rerolled < prof.rerolls && (free || (spare >= 0 && want))) {
      rerolled++;
      doAct(st, { a: 'reroll' });
      continue;
    }
    break;
  }
}

/** The novice: the first totem on the shelf it can pay for, nothing else. */
export function novice(st: BotState): void {
  const shop = st.run.shop!;
  for (const offer of shop.offers) {
    if (offer.type !== 'totem' || offer.sold || offer.cost > st.run.noix || st.run.totems.length >= st.run.totemSlots) continue;
    doAct(st, { a: 'buy', uid: offer.uid });
    break;
  }
}
