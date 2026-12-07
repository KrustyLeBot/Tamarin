// The run state machine. `act` is the only way the game changes: it clones the run, applies one
// action and returns the new run with the events the UI animates.
import {
  BASE_RULES, BRANCH_REWARD, ETAGES, INTEREST_CAP, INTEREST_STEP, ITEM_SLOTS, NOIX_PER_MOVE_LEFT, REROLL_BASE,
  SAVE_VERSION, SHOP_SLOTS, START_NOIX, TILES_PER_KIND, TOTEM_SLOTS, quotaFor,
} from './balance';
import { cleanTile, hasAnyChain, validatePath } from './board';
import { editTile, refill, removeCells, reshuffleBoard } from './ops';
import { REG, bossDef, itemDef, modDef, totemDef, troupeDef } from './registry';
import { makeRng, pick, shuffle, stream } from './rng';
import { scoreChain, scoringTotems, type ScoreResult } from './scoring';
import { buy, itemSellValue, openShop, pickFromPack, reroll, totemSellValue } from './shop';
import type {
  ActResult, Action, BossId, BranchState, GameEvent, NewRunOptions, RewardLine, Rules, RunState, Tile, TotemDef, TotemInst,
  TotemOutcome,
} from './types';

export const DEFAULT_KINDS = 5;

export function newRun(opts: NewRunOptions): RunState {
  const kinds = [...REG.kinds.keys()].slice(0, DEFAULT_KINDS);
  const run: RunState = {
    v: SAVE_VERSION,
    seed: opts.seed,
    mode: opts.mode,
    troupe: opts.troupe,
    altitude: opts.altitude,
    rng: makeRng(opts.seed),
    etage: 1,
    branch: 0,
    phase: 'map',
    endless: false,
    noix: START_NOIX,
    deck: [],
    nextId: 1,
    kinds,
    kindLevels: {},
    totems: [],
    totemSlots: TOTEM_SLOTS,
    items: [],
    itemSlots: ITEM_SLOTS,
    upgrades: [],
    base: { ...BASE_RULES },
    boss: '',
    bossesSeen: [],
    b: null,
    shop: null,
    reward: null,
    eco: { interestCap: INTEREST_CAP, rerollBase: REROLL_BASE, shopSlots: SHOP_SLOTS, discount: 0, freeRerolls: 0 },
    stats: { chains: 0, bestChain: 0, longestChain: 0, totalScore: 0, tosses: 0, noixEarned: 0, branchesWon: 0, kindCounts: {} },
    flags: {},
    locked: opts.locked ?? [],
  };
  for (const kind of kinds) {
    run.kindLevels[kind] = 1;
    for (let i = 0; i < TILES_PER_KIND; i++) run.deck.push({ id: run.nextId++, kind });
  }
  troupeDef(opts.troupe).setup(run, stream(run.rng, 'misc'));
  for (const alt of REG.altitudes.slice(0, opts.altitude)) alt.apply?.(run);
  run.boss = pickBoss(run);
  return run;
}

export const isFinalEtage = (etage: number): boolean => etage % ETAGES === 0;

function pickBoss(run: RunState): BossId {
  const final = isFinalEtage(run.etage);
  const fits = [...REG.bosses.values()].filter(
    (d) => !!d.final === final && (d.minEtage ?? 1) <= run.etage && !run.locked.includes(d.id),
  );
  const fresh = fits.filter((d) => !run.bossesSeen.includes(d.id));
  const pool = fresh.length ? fresh : fits;
  if (pool.length === 0) throw new Error(`No predator available for étage ${run.etage}`);
  return pick(stream(run.rng, 'boss'), pool).id;
}

export function resolveRules(run: RunState, boss: BossId | null): Rules {
  const rules: Rules = { ...run.base };
  // A copy (Miroir d’eau) applies the rules of the totem it imitates.
  for (const { def, inst } of scoringTotems(run)) def.rules?.(rules, inst, run);
  if (boss) bossDef(boss).rules?.(rules, run);
  rules.moves = Math.max(1, rules.moves);
  rules.tosses = Math.max(0, rules.tosses);
  rules.tossSize = Math.max(1, rules.tossSize);
  rules.minChain = Math.max(2, rules.minChain);
  return rules;
}

export function altitudeQuotaMult(altitude: number): number {
  let mult = 1;
  for (const alt of REG.altitudes.slice(0, altitude)) mult *= alt.quotaMult ?? 1;
  return mult;
}

/** Quota of a branch of the current étage, as shown on the map. */
export function branchQuota(run: RunState, branch: number): number {
  const bossMult = branch === 2 ? (bossDef(run.boss).quotaMult ?? 1) * (run.flags.bossQuotaMult ?? 1) : 1;
  return quotaFor(run.etage, branch, altitudeQuotaMult(run.altitude) * bossMult * (run.flags.quotaMult ?? 1));
}

export const branchReward = (run: RunState, branch: number): number => Math.max(0, BRANCH_REWARD[branch] + (run.flags.rewardBonus ?? 0));

function startBranch(run: RunState, events: GameEvent[]): void {
  const boss = run.branch === 2 ? run.boss : null;
  const rules = resolveRules(run, boss);
  const b: BranchState = {
    quota: branchQuota(run, run.branch),
    score: 0,
    movesLeft: rules.moves,
    tossesLeft: rules.tosses,
    tossesUsed: 0,
    moveIndex: 0,
    rules,
    board: new Array<Tile | null>(rules.cols * rules.rows).fill(null),
    bag: shuffle(stream(run.rng, 'deck'), run.deck.map((t) => cleanTile({ ...t }))),
    discard: [],
    boss,
    bossData: {},
    last: null,
    kindsPlayed: [],
    best: 0,
    nextX: 1,
  };
  run.b = b;
  run.phase = 'branch';
  refill(run);
  if (boss) pushAll(events, bossDef(boss).onBranchStart?.(run, b, stream(run.rng, 'boss')));
  for (const inst of run.totems) totemDef(inst.id).onBranchStart?.(run, inst, stream(run.rng, 'misc'));
  ensurePlayable(run, events);
}

function pushAll(events: GameEvent[], more: GameEvent[] | void): void {
  if (more) events.push(...more);
}

/** Predator events name cells of the board after the refill; the UI needs the tiles themselves. */
function tagBossEvents(run: RunState, events: GameEvent[]): void {
  const board = run.b?.board;
  if (!board) return;
  for (const e of events) {
    if (e.t === 'bossAct' && !e.tileIds && e.what !== 'mute') e.tileIds = e.cells.map((c) => board[c]?.id ?? -1);
  }
}

/** A board without any legal chain is dealt again for free; a deck that cannot make one loses. */
function ensurePlayable(run: RunState, events: GameEvent[]): void {
  for (let i = 0; i < 12; i++) {
    if (hasAnyChain(run)) return;
    reshuffleBoard(run);
    events.push({ t: 'reshuffle' });
  }
  if (!hasAnyChain(run)) lose(run, events);
}

/** Runs a lifecycle hook on every totem in slot order and applies what each reports. */
function runTotems(
  run: RunState,
  events: GameEvent[],
  hook: (def: TotemDef, inst: TotemInst, slot: number) => TotemOutcome | void,
  onNoix?: (def: TotemDef, noix: number, slot: number) => boolean,
): void {
  const gone: TotemInst[] = [];
  run.totems.slice().forEach((inst, slot) => {
    const def = totemDef(inst.id);
    const out = hook(def, inst, slot);
    if (!out) return;
    if (out.noix && !onNoix?.(def, out.noix, slot)) {
      run.noix = Math.max(0, run.noix + out.noix);
      run.stats.noixEarned += Math.max(0, out.noix);
      events.push({ t: 'noix', delta: out.noix, slot });
    }
    if (out.changed) events.push({ t: 'totemChange', slot });
    if (out.destroy) gone.push(inst);
  });
  for (const inst of gone) {
    const slot = run.totems.indexOf(inst);
    if (slot < 0) continue;
    run.totems.splice(slot, 1);
    events.push({ t: 'totemGone', slot, totem: inst.id });
  }
}

function lose(run: RunState, events: GameEvent[]): void {
  run.phase = 'lost';
  events.push({ t: 'branchLost' });
}

function playChain(run: RunState, path: number[], events: GameEvent[]): void {
  const b = run.b!;
  const err = validatePath(run, path);
  if (err) throw new Error(err);
  const res: ScoreResult = scoreChain(run, path, stream(run.rng, 'misc'));
  events.push(...res.events);
  const c = res.ctx;

  b.score += res.score;
  b.best = Math.max(b.best, res.score);
  if (res.noix) {
    run.noix += res.noix;
    run.stats.noixEarned += res.noix;
    events.push({ t: 'noix', delta: res.noix });
  }
  run.stats.chains++;
  run.stats.bestChain = Math.max(run.stats.bestChain, res.score);
  run.stats.longestChain = Math.max(run.stats.longestChain, c.count);
  run.stats.totalScore += res.score;
  run.stats.kindCounts[c.kind] = (run.stats.kindCounts[c.kind] ?? 0) + c.count;

  for (const tile of c.tiles) {
    const ripen = tile.mod && !(b.boss && bossDef(b.boss).noMods) ? modDef(tile.mod).ripen : 0;
    if (ripen) editTile(run, tile.id, (t) => (t.bonus = (t.bonus ?? 0) + ripen));
  }
  removeCells(run, [...path, ...c.blasted.map((h) => h.cell)]);
  b.movesLeft--;
  b.moveIndex++;
  b.last = { kind: c.kind, count: c.count, length: c.length, score: res.score };
  b.kindsPlayed.push(c.kind);
  b.nextX = 1;
  refill(run);

  runTotems(run, events, (def, inst) => def.afterChain?.(run, c, inst));
  if (b.boss) pushAll(events, bossDef(b.boss).afterChain?.(run, b, c, stream(run.rng, 'boss')));

  if (b.score >= b.quota) winBranch(run, events);
  else if (b.movesLeft <= 0) lose(run, events);
  else ensurePlayable(run, events);
}

function toss(run: RunState, cells: number[], events: GameEvent[]): void {
  const b = run.b!;
  if (b.tossesLeft <= 0) throw new Error('Plus de Balancer');
  const unique = [...new Set(cells)];
  if (unique.length === 0 || unique.length > b.rules.tossSize) throw new Error(`Choisis 1 à ${b.rules.tossSize} fruits`);
  for (const cell of unique) {
    const t = b.board[cell];
    if (!t || t.locked) throw new Error('Fruit impossible à balancer');
  }
  const tiles = removeCells(run, unique);
  b.tossesLeft--;
  b.tossesUsed++;
  run.stats.tosses++;
  events.push({ t: 'tossed', cells: unique });
  refill(run);
  runTotems(run, events, (def, inst) => def.onToss?.(run, tiles, inst));
  if (b.boss) pushAll(events, bossDef(b.boss).afterToss?.(run, b, stream(run.rng, 'boss')));
  ensurePlayable(run, events);
}

function winBranch(run: RunState, events: GameEvent[]): void {
  const b = run.b!;
  const wasBoss = run.branch === 2;
  const lines: RewardLine[] = [{ label: wasBoss ? 'Prédateur repoussé' : 'Branche franchie', noix: branchReward(run, run.branch) }];
  if (b.movesLeft > 0) lines.push({ label: `Cueillettes restantes (${b.movesLeft})`, noix: b.movesLeft * NOIX_PER_MOVE_LEFT });
  const interest = Math.min(run.eco.interestCap, Math.floor(run.noix / INTEREST_STEP));
  if (interest > 0) lines.push({ label: `Intérêts (1 par ${INTEREST_STEP} noix)`, noix: interest });
  runTotems(run, events, (def, inst) => def.onBranchEnd?.(run, inst, wasBoss), (def, noix, slot) => {
    // Paid with the rest of the reward, not on the spot.
    lines.push({ label: def.name, noix, slot });
    return true;
  });
  run.reward = { lines, total: lines.reduce((sum, l) => sum + l.noix, 0) };
  run.phase = 'reward';
  run.stats.branchesWon++;
  events.push({ t: 'branchWon' });
}

function collect(run: RunState): void {
  const reward = run.reward!;
  run.noix += reward.total;
  run.stats.noixEarned += Math.max(0, reward.total);
  run.reward = null;
  run.b = null;
  if (run.branch < 2) {
    run.branch++;
  } else {
    run.bossesSeen.push(run.boss);
    const climbed = isFinalEtage(run.etage) && !run.endless;
    run.etage++;
    run.branch = 0;
    run.boss = pickBoss(run);
    if (climbed) {
      run.phase = 'won';
      return;
    }
  }
  openShop(run);
  run.phase = 'shop';
}

function useItem(run: RunState, index: number, use: Action & { a: 'item' }, events: GameEvent[]): void {
  const id = run.items[index];
  if (!id) throw new Error('Objet introuvable');
  const def = itemDef(id);
  if (def.where === 'branch' && run.phase !== 'branch') throw new Error('À utiliser pendant une branche');
  if (def.canUse && !def.canUse(run)) throw new Error('Inutilisable maintenant');
  run.items.splice(index, 1);
  def.use(run, use.use ?? {}, stream(run.rng, 'misc'));
  events.push({ t: 'item', item: id });
  if (run.phase === 'branch' && run.b) {
    refill(run);
    if (run.b.score >= run.b.quota) winBranch(run, events);
    else ensurePlayable(run, events);
  }
}

function sellTotem(run: RunState, slot: number): void {
  const inst = run.totems[slot];
  if (!inst) throw new Error('Totem introuvable');
  run.noix += totemSellValue(run, inst);
  totemDef(inst.id).onSell?.(run, inst);
  run.totems.splice(slot, 1);
  if (run.b) {
    // Counts already spent stay spent; only the linking rules follow the sale.
    const fresh = resolveRules(run, run.b.boss);
    run.b.rules = { ...fresh, cols: run.b.rules.cols, rows: run.b.rules.rows };
  }
}

const PHASES: Record<Action['a'], RunState['phase'][]> = {
  start: ['map'],
  chain: ['branch'],
  toss: ['branch'],
  item: ['branch', 'shop', 'map'],
  collect: ['reward'],
  buy: ['shop'],
  sellTotem: ['branch', 'shop', 'map'],
  sellItem: ['branch', 'shop', 'map'],
  moveTotem: ['branch', 'shop', 'map', 'reward'],
  reroll: ['shop'],
  pick: ['shop'],
  skipPack: ['shop'],
  leaveShop: ['shop'],
  continue: ['won'],
};

export function act(current: RunState, action: Action): ActResult {
  if (!PHASES[action.a].includes(current.phase)) throw new Error(`Action ${action.a} impossible (${current.phase})`);
  const run = structuredClone(current);
  const events: GameEvent[] = [];
  switch (action.a) {
    case 'start':
      startBranch(run, events);
      break;
    case 'chain':
      playChain(run, action.path, events);
      break;
    case 'toss':
      toss(run, action.cells, events);
      break;
    case 'item':
      useItem(run, action.index, action, events);
      break;
    case 'collect':
      collect(run);
      break;
    case 'buy':
      buy(run, action.uid);
      break;
    case 'sellTotem':
      sellTotem(run, action.slot);
      break;
    case 'sellItem': {
      const id = run.items[action.index];
      if (!id) throw new Error('Objet introuvable');
      run.noix += itemSellValue(id);
      run.items.splice(action.index, 1);
      break;
    }
    case 'moveTotem': {
      const [inst] = run.totems.splice(action.from, 1);
      if (!inst) throw new Error('Totem introuvable');
      run.totems.splice(Math.max(0, Math.min(run.totems.length, action.to)), 0, inst);
      break;
    }
    case 'reroll':
      reroll(run);
      break;
    case 'pick':
      pickFromPack(run, action.index);
      break;
    case 'skipPack':
      if (run.shop) run.shop.open = null;
      break;
    case 'leaveShop':
      if (run.shop?.open) throw new Error('Choisis d’abord dans le paquet ouvert');
      run.shop = null;
      run.phase = 'map';
      break;
    case 'continue':
      run.endless = true;
      openShop(run);
      run.phase = 'shop';
      break;
  }
  tagBossEvents(run, events);
  return { run, events };
}

/** Score the chain would make, without random effects. */
export function preview(run: RunState, path: number[]): { pulpe: number; zeste: number; score: number; label: string; length: number } | null {
  if (!run.b || path.length < run.b.rules.minChain) return null;
  const res = scoreChain(run, path, null);
  const base = res.events[0];
  return { pulpe: res.pulpe, zeste: res.zeste, score: res.score, label: base.t === 'base' ? base.label : '', length: res.ctx.length };
}
