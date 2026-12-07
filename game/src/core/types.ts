import type { Rand, RngBox } from './rng';

// ---------------------------------------------------------------- fruits

export type KindId = string;
export type ModId = string;

/** A fruit card of the verger. */
export interface Tile {
  /** Stable for the whole run: the UI keys its animations on it. */
  id: number;
  kind: KindId;
  mod?: ModId;
  /** Permanent extra Pulpe carried by this fruit (Mûrissant, items). */
  bonus?: number;
}

export interface KindDef {
  id: KindId;
  /** French singular, lowercase: "banane". */
  name: string;
  plural: string;
  gender: 'm' | 'f';
  color: string;
  art: string;
  /** Days on the clearing before the fruit is ripe; 0 = ripe as soon as it is placed. */
  ripen: number;
  /** Pulpe at kind level 1. */
  pulpe: number;
}

export interface ModDef {
  id: ModId;
  name: string;
  desc: string;
  art: string;
  pulpe?: number;
  zeste?: number;
  xZeste?: number;
  noix?: number;
  /** Added to the ripening time (−1: ripens a day sooner). */
  ripen?: number;
  /** Counts as this many extra eaters for the festin. */
  feeds?: number;
  /** Counts as every kind for the same-kind bonus. */
  wild?: boolean;
  /** When eaten, every fruit next to it becomes ripe at once. */
  burst?: boolean;
  /** Gains this much permanent Pulpe each time it is eaten. */
  grow?: number;
}

/** A fruit on the clearing. */
export interface Placed {
  tile: Tile;
  /** Days left before it is ripe; 0 = ripe, tamarins go for it. */
  wait: number;
  /** Set by predators; cleared when the fruit leaves the clearing. */
  rotten?: boolean;
}

// ---------------------------------------------------------------- rules

export interface Rules {
  /** Radius of the hexagonal clearing: 3 gives 37 cells. */
  radius: number;
  /** Days (turns) per branch: one fruit is placed each day. */
  days: number;
  /** Balancers per branch: throw the hand away and draw a new one. */
  tosses: number;
  /** Fruits in hand. */
  hand: number;
  /** How far (in cells) a tamarin sees a ripe fruit. */
  sight: number;
  /** Tamarins of the troupe on the clearing. */
  troupe: number;
  /** Rocks dealt on the clearing at the start of a branch. */
  rocks: number;
  /** Added to every fruit's ripening time (never below 0). */
  ripen: number;
}

// ---------------------------------------------------------------- the clearing

export interface Tamarin {
  /** 0-based, also the order in which tamarins move. */
  id: number;
  cell: number;
  /** Days it stays frozen (scared by a predator): no move, no meal. */
  scared: number;
}

export interface Hunter {
  id: number;
  cell: number;
  /** Days it waits before moving again (it just pounced). */
  rest: number;
}

/** What one tamarin will do at the end of the day, for the intent arrows. */
export interface Intent {
  tamarin: number;
  from: number;
  to: number;
  /** Cell of the fruit it goes for, or null when it sees no ripe fruit. */
  target: number | null;
  eats: boolean;
}

export interface Eaten {
  tamarin: number;
  cell: number;
  tile: Tile;
}

// ---------------------------------------------------------------- scoring

export interface Fx {
  pulpe?: number;
  zeste?: number;
  xZeste?: number;
  noix?: number;
}

/** Context of one festin: the fruits the troupe ate at the end of one day. */
export interface FeastCtx {
  run: Readonly<RunState>;
  branch: Readonly<BranchState>;
  rules: Readonly<Rules>;
  eaten: Eaten[];
  /** Eaters for the festin: one per fruit eaten, plus mod bonuses. */
  eaters: number;
  /** Every fruit eaten is of the same kind (Caméléon counts as any), with 2 eaters or more. */
  sameKind: boolean;
  /** Distinct kinds eaten. */
  kinds: KindId[];
  /** The fruit placed today, null on a day of rest. */
  placed: { cell: number; tile: Tile } | null;
  /** 0 for the first day of the branch. */
  day: number;
  /** Days left, today included. */
  daysLeft: number;
  isFirst: boolean;
  isLast: boolean;
  tossesLeft: number;
  tossesUsed: number;
  prev: FeastRecord | null;
  /** Null while previewing: random effects must then count as not triggered. */
  rand: Rand | null;
  /** Running totals, readable by totems that depend on them. */
  pulpe: number;
  zeste: number;
}

export interface FeastRecord {
  eaters: number;
  kinds: KindId[];
  score: number;
  /** Day it happened. */
  day: number;
}

/** What happened during one day, for lifecycle hooks. */
export interface DayCtx {
  placed: { cell: number; tile: Tile } | null;
  eaten: Eaten[];
  /** Null when nobody ate. */
  feast: FeastCtx | null;
  score: number;
}

export type ScoreSource = { by: 'fruit' } | { by: 'totem'; slot: number } | { by: 'boss' };

export type GameEvent =
  // The day
  | { t: 'place'; cell: number; tileId: number; wait: number }
  | { t: 'rest' }
  | { t: 'move'; tamarin: number; from: number; to: number }
  | { t: 'eat'; tamarin: number; cell: number; tileId: number }
  | { t: 'ripen'; cells: number[] }
  | { t: 'hunt'; hunter: number; from: number; to: number }
  | { t: 'scare'; hunter: number; tamarin: number; days: number }
  | { t: 'draw'; tileIds: number[] }
  | { t: 'tossed'; tileIds: number[] }
  // The festin, in scoring order
  | { t: 'base'; label: string; eaters: number; pulpe: number; zeste: number; p: number; z: number }
  | { t: 'fruit'; index: number; cell: number; tileId: number; fx: Fx; src: ScoreSource; again: boolean; dead?: boolean; p: number; z: number }
  | { t: 'totem'; slot: number; fx: Fx; p: number; z: number }
  | { t: 'boss'; fx: Fx; p: number; z: number }
  | { t: 'bonus'; label: string; fx: Fx; p: number; z: number }
  | { t: 'total'; pulpe: number; zeste: number; score: number; branchScore: number; quota: number; eaters: number }
  // Bookkeeping
  | { t: 'noix'; delta: number; slot?: number }
  | { t: 'totemChange'; slot: number }
  | { t: 'totemGone'; slot: number; totem: TotemId }
  | { t: 'bossAct'; boss: BossId; cells: number[]; what: string }
  | { t: 'branchWon' }
  | { t: 'branchLost' }
  | { t: 'item'; item: ItemId };

// ---------------------------------------------------------------- totems

export type TotemId = string;
export type Rarity = 'commun' | 'peu_commun' | 'rare' | 'legendaire';

export interface TotemInst {
  id: TotemId;
  /** Unique per instance: the UI keys on it. */
  uid: number;
  /** Per-instance state (scaling counters, bound kinds). */
  data: Record<string, number | string>;
}

/** What a lifecycle hook reports back to the engine. */
export interface TotemOutcome {
  noix?: number;
  /** The card's live value changed: the UI pulses it. */
  changed?: boolean;
  /** The totem is used up and leaves the row. */
  destroy?: boolean;
}

export interface TotemDef {
  id: TotemId;
  name: string;
  rarity: Rarity;
  cost: number;
  art: string;
  /** French rules text. `{name}` placeholders are filled from `vars`. Use **bold** for keywords. */
  desc: string;
  /** Values for the placeholders of `desc`. */
  vars?(inst: TotemInst, run: RunState): Record<string, string | number>;
  /** Short live value shown on the card ("+12", "×1.4"). */
  badge?(inst: TotemInst, run: RunState): string;
  /** Achievement that unlocks it; absent = available from the start. */
  unlock?: string;
  init?(run: RunState, rand: Rand): Record<string, number | string>;
  /** Only offered when the verger grows this kind. */
  kind?: KindId;
  /** Uses the scoring hooks of the totem to its right. */
  copyRight?: boolean;

  // Scoring hooks: pure, they only return effects.
  onFruit?(c: FeastCtx, eaten: Eaten, index: number, inst: TotemInst): Fx | void;
  /** Extra triggers of one eaten fruit. */
  retrigger?(c: FeastCtx, eaten: Eaten, index: number, inst: TotemInst): number;
  onFeast?(c: FeastCtx, inst: TotemInst): Fx | void;

  // Rule hooks.
  rules?(rules: Rules, inst: TotemInst, run: RunState): void;
  /** Ripening time of a fruit as it is placed (after the kind and the mod). */
  ripen?(days: number, tile: Tile, inst: TotemInst, run: RunState): number;

  // Lifecycle hooks: may mutate the run and their instance.
  afterDay?(run: RunState, day: DayCtx, inst: TotemInst): TotemOutcome | void;
  onToss?(run: RunState, tiles: Tile[], inst: TotemInst): TotemOutcome | void;
  onBranchStart?(run: RunState, inst: TotemInst, rand: Rand): void;
  /** Payout line of the reward screen. */
  onBranchEnd?(run: RunState, inst: TotemInst, wasBoss: boolean): TotemOutcome | void;
  onBuy?(run: RunState, inst: TotemInst): void;
  onSell?(run: RunState, inst: TotemInst): void;
  /** Sell value override. */
  sellValue?(inst: TotemInst, run: RunState): number;
}

// ---------------------------------------------------------------- predators

export type BossId = string;

export interface BossDef {
  id: BossId;
  name: string;
  desc: string;
  art: string;
  /** First étage it may appear at. */
  minEtage?: number;
  /** Only guards the last étage of a climb. */
  final?: boolean;
  /** Achievement that unlocks it; absent = available from the start. */
  unlock?: string;
  quotaMult?: number;
  /** Hunters it puts on the clearing: they stalk the nearest tamarin and scare it. */
  hunters?: number;
  /** Days a caught tamarin stays frozen (default 2). */
  scare?: number;
  /** Fruit mods lose their scoring effects. */
  noMods?: boolean;
  /** Every kind scores as level 1. */
  flatLevels?: boolean;
  /** True = this totem slot stays silent for the festin. Pure. */
  totemMuted?(c: FeastCtx, slot: number): boolean;
  rules?(rules: Rules, run: RunState): void;
  onBranchStart?(run: RunState, b: BranchState, rand: Rand): GameEvent[] | void;
  afterDay?(run: RunState, b: BranchState, day: DayCtx, rand: Rand): GameEvent[] | void;
  afterToss?(run: RunState, b: BranchState, rand: Rand): GameEvent[] | void;
  /** False = no fruit may be placed on this cell. */
  canPlace?(b: BranchState, cell: number, tile: Tile): boolean;
  /** False = tamarins ignore this ripe fruit. */
  attracts?(b: BranchState, cell: number, fruit: Placed): boolean;
  /** False = the fruit is eaten but gives nothing (it still counts as an eater). */
  fruitScores?(c: FeastCtx, eaten: Eaten, index: number): boolean;
  onScore?(c: FeastCtx): Fx | void;
}

// ---------------------------------------------------------------- items, upgrades, packs

export type ItemId = string;
/** `hand`: fruits of the hand; `cells`: cells of the clearing. */
export type ItemTarget = 'none' | 'kind' | 'hand' | 'cells' | 'totem';

export interface ItemDef {
  id: ItemId;
  name: string;
  desc: string;
  art: string;
  family: 'engrais' | 'greffe' | 'ruse';
  /** Achievement that unlocks it; absent = available from the start. */
  unlock?: string;
  cost: number;
  target: ItemTarget;
  /** For `hand` and `cells`: how many may be chosen. */
  maxTargets?: number;
  /** `branch` items need a clearing. */
  where: 'any' | 'branch';
  canUse?(run: RunState): boolean;
  use(run: RunState, target: ItemUse, rand: Rand): GameEvent[] | void;
}

export interface ItemUse {
  kind?: KindId;
  /** Indices in the hand. */
  hand?: number[];
  cells?: number[];
  slot?: number;
}

export type UpgradeId = string;

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  desc: string;
  art: string;
  cost: number;
  /** Needs this upgrade first. */
  requires?: UpgradeId;
  /** Achievement that unlocks it; absent = available from the start. */
  unlock?: string;
  apply(run: RunState): void;
}

export type PackId = 'pack_totem' | 'pack_engrais' | 'pack_fruit' | 'pack_greffe';

export interface PackDef {
  id: PackId;
  name: string;
  desc: string;
  art: string;
  cost: number;
  choices: number;
}

export type PackChoice =
  | { type: 'totem'; totem: TotemInst }
  | { type: 'item'; item: ItemId }
  | { type: 'tile'; kind: KindId; mod: ModId };

// ---------------------------------------------------------------- troupes

export type TroupeId = string;

export interface TroupeDef {
  id: TroupeId;
  name: string;
  /** Latin or common species name, shown under the name. */
  species: string;
  desc: string;
  art: string;
  unlock?: string;
  setup(run: RunState, rand: Rand): void;
}

// ---------------------------------------------------------------- run state

export type Phase = 'map' | 'branch' | 'reward' | 'shop' | 'won' | 'lost';
export type RunMode = 'normal' | 'daily';

export interface BranchState {
  quota: number;
  score: number;
  daysLeft: number;
  /** Days already played. */
  day: number;
  tossesLeft: number;
  tossesUsed: number;
  rules: Rules;
  /** One entry per cell of the clearing (see core/hex.ts for the layout). */
  fruits: (Placed | null)[];
  rocks: boolean[];
  tamarins: Tamarin[];
  hunters: Hunter[];
  hand: Tile[];
  bag: Tile[];
  discard: Tile[];
  boss: BossId | null;
  /** Free state for the predator. */
  bossData: Record<string, number | string>;
  last: FeastRecord | null;
  best: number;
  /** Multiplies the next festin, then goes back to 1 (items). */
  nextX: number;
}

export type Offer = {
  uid: number;
  cost: number;
  sold?: boolean;
} & (
  | { type: 'totem'; totem: TotemInst }
  | { type: 'item'; item: ItemId }
  | { type: 'pack'; pack: PackId }
  | { type: 'upgrade'; upgrade: UpgradeId }
);

export interface ShopState {
  offers: Offer[];
  packs: Offer[];
  upgrade: Offer | null;
  rerollCost: number;
  /** Rerolls still free in this shop. */
  freeRerolls: number;
  /** An opened pack waiting for a choice. */
  open: { pack: PackId; choices: PackChoice[] } | null;
}

export interface RewardLine {
  label: string;
  noix: number;
  slot?: number;
}

export interface RunStats {
  /** Days with at least one fruit eaten. */
  feasts: number;
  bestFeast: number;
  /** Most eaters in one festin. */
  mostEaters: number;
  fruitsEaten: number;
  totalScore: number;
  tosses: number;
  noixEarned: number;
  branchesWon: number;
  kindCounts: Record<KindId, number>;
}

export interface RunState {
  v: number;
  seed: string;
  mode: RunMode;
  troupe: TroupeId;
  altitude: number;
  rng: RngBox;
  /** 1-based. */
  etage: number;
  /** 0 and 1: plain branches, 2: the predator. */
  branch: number;
  phase: Phase;
  /** True once the climb is won and the player keeps going. */
  endless: boolean;
  noix: number;
  deck: Tile[];
  nextId: number;
  kinds: KindId[];
  kindLevels: Record<KindId, number>;
  totems: TotemInst[];
  totemSlots: number;
  items: ItemId[];
  itemSlots: number;
  upgrades: UpgradeId[];
  base: Rules;
  /** Predator of the current étage, known from its first branch. */
  boss: BossId;
  bossesSeen: BossId[];
  b: BranchState | null;
  shop: ShopState | null;
  reward: { lines: RewardLine[]; total: number } | null;
  /** Shop tuning, changed by upgrades and totems. */
  eco: { interestCap: number; rerollBase: number; shopSlots: number; discount: number; freeRerolls: number };
  stats: RunStats;
  /** Free flags for content (troupes, upgrades). */
  flags: Record<string, number>;
  /** Content ids the profile has not unlocked yet: never offered in this run. */
  locked: string[];
}

export interface AltitudeDef {
  /** French one-liner shown when choosing the altitude. */
  desc: string;
  quotaMult?: number;
  apply?(run: RunState): void;
}

export interface NewRunOptions {
  seed: string;
  mode: RunMode;
  troupe: TroupeId;
  altitude: number;
  locked?: string[];
}

export type Action =
  | { a: 'start' }
  /** Place the fruit `hand` (index in the hand) on `cell`, then the day ends. */
  | { a: 'place'; hand: number; cell: number }
  /** Let a day pass without placing anything. */
  | { a: 'rest' }
  | { a: 'toss' }
  | { a: 'item'; index: number; use?: ItemUse }
  | { a: 'collect' }
  | { a: 'buy'; uid: number }
  | { a: 'sellTotem'; slot: number }
  | { a: 'sellItem'; index: number }
  | { a: 'moveTotem'; from: number; to: number }
  | { a: 'reroll' }
  | { a: 'pick'; index: number }
  | { a: 'skipPack' }
  | { a: 'leaveShop' }
  | { a: 'continue' };

export interface ActResult {
  run: RunState;
  events: GameEvent[];
}
