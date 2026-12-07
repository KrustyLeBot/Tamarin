// The run state machine. `act` is the only way the game changes: it clones the run, applies one
// action and returns the new run with the events the UI animates.
import {
  BASE_RULES, BRANCH_REWARD, ETAGES, INTEREST_CAP, INTEREST_STEP, ITEM_SLOTS, NOIX_PER_DAY_LEFT, REROLL_BASE,
  SAVE_VERSION, SHOP_SLOTS, START_NOIX, TILES_PER_KIND, TOTEM_SLOTS, festinLabel, quotaFor,
} from './balance';
import { SCARE_DAYS, dealRocks, hunterSpawn, placeError, planHunts, planMoves, ripenOf, troupeCells, type HuntIntent } from './field';
import { hex } from './hex';
import { cleanTile, editTile, fillHand, removeFruit } from './ops';
import { REG, bossDef, itemDef, modDef, totemDef, troupeDef } from './registry';
import { makeRng, pick, shuffle, stream } from './rng';
import { fruitPulpe, scoreFeast, scoringTotems } from './scoring';
import { buy, itemSellValue, openShop, pickFromPack, reroll, totemSellValue } from './shop';
import type {
  ActResult, Action, BossId, BranchState, DayCtx, Eaten, GameEvent, Intent, NewRunOptions, RewardLine, Rules, RunState, Tile,
  TotemDef, TotemInst, TotemOutcome,
} from './types';

/** Kinds of the default verger, in registry order. */
export const DEFAULT_KINDS = 4;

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
    stats: { feasts: 0, bestFeast: 0, mostEaters: 0, fruitsEaten: 0, totalScore: 0, tosses: 0, noixEarned: 0, branchesWon: 0, kindCounts: {} },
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
  rules.radius = Math.max(2, Math.min(4, rules.radius));
  rules.days = Math.max(1, rules.days);
  rules.tosses = Math.max(0, rules.tosses);
  rules.hand = Math.max(1, rules.hand);
  rules.sight = Math.max(1, rules.sight);
  rules.troupe = Math.max(1, Math.min(6, rules.troupe));
  rules.rocks = Math.max(0, rules.rocks);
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
  const n = hex(rules.radius).cells.length;
  const b: BranchState = {
    quota: branchQuota(run, run.branch),
    score: 0,
    daysLeft: rules.days,
    day: 0,
    tossesLeft: rules.tosses,
    tossesUsed: 0,
    rules,
    fruits: new Array(n).fill(null),
    rocks: new Array(n).fill(false),
    tamarins: troupeCells(rules.radius, rules.troupe).map((cell, id) => ({ id, cell, scared: 0 })),
    hunters: [],
    hand: [],
    bag: shuffle(stream(run.rng, 'deck'), run.deck.map(cleanTile)),
    discard: [],
    boss,
    bossData: {},
    last: null,
    best: 0,
    nextX: 1,
  };
  run.b = b;
  run.phase = 'branch';
  dealRocks(b, rules.rocks, stream(run.rng, 'deck'));
  if (boss) {
    for (let i = 0; i < (bossDef(boss).hunters ?? 0); i++) {
      const cell = hunterSpawn(b);
      if (cell !== null) b.hunters.push({ id: i, cell, rest: 0 });
    }
    pushAll(events, bossDef(boss).onBranchStart?.(run, b, stream(run.rng, 'boss')));
  }
  for (const inst of run.totems) totemDef(inst.id).onBranchStart?.(run, inst, stream(run.rng, 'misc'));
  const drawn = fillHand(run);
  if (drawn.length) events.push({ t: 'draw', tileIds: drawn });
}

function pushAll(events: GameEvent[], more: GameEvent[] | void): void {
  if (more) events.push(...more);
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

/** Pulpe that decides which fruit a tamarin prefers: what the fruit itself is worth. */
export function attraction(run: RunState): (tile: Tile) => number {
  const b = run.b!;
  const mods = !(b.boss && bossDef(b.boss).noMods);
  return (tile) => fruitPulpe(run, tile) + (mods && tile.mod ? modDef(tile.mod).pulpe ?? 0 : 0);
}

/** The troupe moves and eats; returns what was eaten, in tamarin order. */
function troupeMoves(run: RunState, events: GameEvent[]): Eaten[] {
  const b = run.b!;
  const eaten: Eaten[] = [];
  for (const it of planMoves(b, attraction(run))) {
    const tam = b.tamarins.find((t) => t.id === it.tamarin)!;
    if (it.to !== it.from) {
      tam.cell = it.to;
      events.push({ t: 'move', tamarin: it.tamarin, from: it.from, to: it.to });
    }
    if (it.eats) {
      const f = b.fruits[it.to]!;
      eaten.push({ tamarin: it.tamarin, cell: it.to, tile: f.tile });
      events.push({ t: 'eat', tamarin: it.tamarin, cell: it.to, tileId: f.tile.id });
    }
  }
  return eaten;
}

function hunt(run: RunState, events: GameEvent[]): void {
  const b = run.b!;
  const scare = (b.boss && bossDef(b.boss).scare) || SCARE_DAYS;
  for (const it of planHunts(b)) {
    const hunter = b.hunters.find((h) => h.id === it.hunter)!;
    if (hunter.rest > 0) hunter.rest--;
    if (it.to !== it.from) {
      hunter.cell = it.to;
      events.push({ t: 'hunt', hunter: it.hunter, from: it.from, to: it.to });
    }
    if (it.pounce !== null) {
      b.tamarins.find((t) => t.id === it.pounce)!.scared = scare;
      hunter.rest = 1;
      events.push({ t: 'scare', hunter: it.hunter, tamarin: it.pounce, days: scare });
    }
  }
}

/** Everything that happens once the player is done for the day. */
function endDay(run: RunState, placed: DayCtx['placed'], events: GameEvent[]): void {
  const b = run.b!;
  const mods = !(b.boss && bossDef(b.boss).noMods);
  const eaten = troupeMoves(run, events);

  // Explosive fruits ripen their neighbours before anything leaves the clearing.
  const h = hex(b.rules.radius);
  const burst: number[] = [];
  for (const e of eaten) {
    if (!(mods && e.tile.mod && modDef(e.tile.mod).burst)) continue;
    for (const n of h.nb[e.cell]) {
      const f = b.fruits[n];
      if (f && f.wait > 0 && !eaten.some((x) => x.cell === n)) {
        f.wait = 0;
        burst.push(n);
      }
    }
  }
  if (burst.length) events.push({ t: 'ripen', cells: burst });

  let score = 0;
  let feast: DayCtx['feast'] = null;
  if (eaten.length) {
    const res = scoreFeast(run, eaten, placed, stream(run.rng, 'misc'));
    events.push(...res.events);
    feast = res.ctx;
    score = res.score;
    b.score += res.score;
    b.best = Math.max(b.best, res.score);
    b.last = { eaters: res.ctx.eaters, kinds: res.ctx.kinds, score: res.score, day: b.day };
    b.nextX = 1;
    if (res.noix) {
      run.noix += res.noix;
      run.stats.noixEarned += res.noix;
      events.push({ t: 'noix', delta: res.noix });
    }
    run.stats.feasts++;
    run.stats.bestFeast = Math.max(run.stats.bestFeast, res.score);
    run.stats.mostEaters = Math.max(run.stats.mostEaters, res.ctx.eaters);
    run.stats.fruitsEaten += eaten.length;
    run.stats.totalScore += res.score;
    for (const e of eaten) run.stats.kindCounts[e.tile.kind] = (run.stats.kindCounts[e.tile.kind] ?? 0) + 1;
  }
  for (const e of eaten) {
    removeFruit(run, e.cell);
    const grow = mods && e.tile.mod ? modDef(e.tile.mod).grow : 0;
    if (grow) editTile(run, e.tile.id, (t) => (t.bonus = (t.bonus ?? 0) + grow));
  }

  // A tamarin frozen today has served one day of its fright.
  for (const t of b.tamarins) if (t.scared > 0) t.scared--;
  hunt(run, events);

  const ripened: number[] = [];
  b.fruits.forEach((f, cell) => {
    if (!f || f.wait === 0) return;
    f.wait--;
    if (f.wait === 0) ripened.push(cell);
  });
  if (ripened.length) events.push({ t: 'ripen', cells: ripened });

  b.day++;
  b.daysLeft--;
  const drawn = fillHand(run);
  if (drawn.length) events.push({ t: 'draw', tileIds: drawn });

  const day: DayCtx = { placed, eaten, feast, score };
  runTotems(run, events, (def, inst) => def.afterDay?.(run, day, inst));
  if (b.boss) pushAll(events, bossDef(b.boss).afterDay?.(run, b, day, stream(run.rng, 'boss')));

  if (b.score >= b.quota) winBranch(run, events);
  else if (b.daysLeft <= 0) lose(run, events);
}

function place(run: RunState, handIndex: number, cell: number, events: GameEvent[]): void {
  const b = run.b!;
  const tile = b.hand[handIndex];
  if (!tile) throw new Error('Fruit introuvable');
  const err = placeError(b, cell, tile);
  if (err) throw new Error(err);
  b.hand.splice(handIndex, 1);
  const wait = ripenOf(run, tile);
  b.fruits[cell] = { tile, wait };
  events.push({ t: 'place', cell, tileId: tile.id, wait });
  endDay(run, { cell, tile }, events);
}

function rest(run: RunState, events: GameEvent[]): void {
  events.push({ t: 'rest' });
  endDay(run, null, events);
}

function toss(run: RunState, events: GameEvent[]): void {
  const b = run.b!;
  if (b.tossesLeft <= 0) throw new Error('Plus de Balancer');
  if (b.hand.length === 0) throw new Error('Main vide');
  const tiles = b.hand;
  b.hand = [];
  b.discard.push(...tiles.map(cleanTile));
  b.tossesLeft--;
  b.tossesUsed++;
  run.stats.tosses++;
  events.push({ t: 'tossed', tileIds: tiles.map((t) => t.id) });
  const drawn = fillHand(run);
  if (drawn.length) events.push({ t: 'draw', tileIds: drawn });
  runTotems(run, events, (def, inst) => def.onToss?.(run, tiles, inst));
  if (b.boss) pushAll(events, bossDef(b.boss).afterToss?.(run, b, stream(run.rng, 'boss')));
}

function winBranch(run: RunState, events: GameEvent[]): void {
  const b = run.b!;
  const wasBoss = run.branch === 2;
  const lines: RewardLine[] = [{ label: wasBoss ? 'Prédateur repoussé' : 'Branche franchie', noix: branchReward(run, run.branch) }];
  if (b.daysLeft > 0) lines.push({ label: `Jours restants (${b.daysLeft})`, noix: b.daysLeft * NOIX_PER_DAY_LEFT });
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
  events.push({ t: 'item', item: id });
  pushAll(events, def.use(run, use.use ?? {}, stream(run.rng, 'misc')));
  if (run.phase === 'branch' && run.b) {
    const drawn = fillHand(run);
    if (drawn.length) events.push({ t: 'draw', tileIds: drawn });
    if (run.b.score >= run.b.quota) winBranch(run, events);
  }
}

function sellTotem(run: RunState, slot: number): void {
  const inst = run.totems[slot];
  if (!inst) throw new Error('Totem introuvable');
  run.noix += totemSellValue(run, inst);
  totemDef(inst.id).onSell?.(run, inst);
  run.totems.splice(slot, 1);
  if (run.b) {
    // The clearing and the counts already dealt stay; only the ongoing rules follow the sale.
    const fresh = resolveRules(run, run.b.boss);
    const old = run.b.rules;
    run.b.rules = { ...fresh, radius: old.radius, troupe: old.troupe, days: old.days, tosses: old.tosses, rocks: old.rocks };
  }
}

const PHASES: Record<Action['a'], RunState['phase'][]> = {
  start: ['map'],
  place: ['branch'],
  rest: ['branch'],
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
    case 'place':
      place(run, action.hand, action.cell, events);
      break;
    case 'rest':
      rest(run, events);
      break;
    case 'toss':
      toss(run, events);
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
  return { run, events };
}

export interface DayPreview {
  /** Where each tamarin ends the day, and whether it eats. */
  intents: Intent[];
  /** What the hunters will do after the troupe. */
  hunts: HuntIntent[];
  eaten: Eaten[];
  eaters: number;
  label: string;
  pulpe: number;
  zeste: number;
  score: number;
  /** Days before the placed fruit is ripe. */
  wait: number | null;
}

/**
 * The end of the day if this fruit went on this cell (hand null: a day of rest), without random
 * effects. Null when the placement is illegal.
 */
export function previewDay(run: RunState, hand: number | null, cell: number | null): DayPreview | null {
  if (!run.b) return null;
  const sim = structuredClone(run);
  const b = sim.b!;
  let placed: DayCtx['placed'] = null;
  let wait: number | null = null;
  if (hand !== null && cell !== null) {
    const tile = b.hand[hand];
    if (!tile || placeError(b, cell, tile)) return null;
    wait = ripenOf(sim, tile);
    b.fruits[cell] = { tile, wait };
    b.hand.splice(hand, 1);
    placed = { cell, tile };
  }
  const intents = planMoves(b, attraction(sim));
  const eaten: Eaten[] = [];
  for (const it of intents) {
    const tam = b.tamarins.find((t) => t.id === it.tamarin)!;
    tam.cell = it.to;
    if (it.eats) eaten.push({ tamarin: it.tamarin, cell: it.to, tile: b.fruits[it.to]!.tile });
  }
  const res = eaten.length ? scoreFeast(sim, eaten, placed, null, true) : null;
  for (const e of eaten) b.fruits[e.cell] = null;
  for (const t of b.tamarins) if (t.scared > 0) t.scared--;
  return {
    intents,
    hunts: planHunts(b),
    eaten,
    eaters: res?.ctx.eaters ?? 0,
    label: res ? festinLabel(res.ctx.eaters) : '',
    pulpe: res?.pulpe ?? 0,
    zeste: res?.zeste ?? 0,
    score: res?.score ?? 0,
    wait,
  };
}
