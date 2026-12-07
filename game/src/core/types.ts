import type { Rand, RngBox } from './rng';

// ---------------------------------------------------------------- tiles

export type KindId = string;
export type ModId = string;

export interface Tile {
  /** Stable for the whole run: the UI keys its animations on it. */
  id: number;
  kind: KindId;
  mod?: ModId;
  /** Permanent extra Pulpe carried by this tile (Mûrissant, items). */
  bonus?: number;
  /** Board-only states set by predators; cleared when the tile leaves the board. */
  locked?: boolean;
  rotten?: boolean;
}

export interface KindDef {
  id: KindId;
  /** French singular, lowercase: "banane". */
  name: string;
  plural: string;
  gender: 'm' | 'f';
  color: string;
  art: string;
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
  /** Counts for this many extra tiles in the chain length. */
  extraLength?: number;
  /** Links with any kind. */
  wild?: boolean;
  /** Collects its 8 neighbours when chained. */
  blast?: boolean;
  /** Gains this much permanent Pulpe each time it is chained. */
  ripen?: number;
}

// ---------------------------------------------------------------- rules

export interface Rules {
  cols: number;
  rows: number;
  /** Cueillettes per branch. */
  moves: number;
  /** Balancers per branch. */
  tosses: number;
  /** Max tiles thrown by one Balancer. */
  tossSize: number;
  minChain: number;
  diagonals: boolean;
  /** How many times one chain may hop over a tile. */
  jumps: number;
  /** Tiles added to every chain's length. */
  extraLength: number;
}

// ---------------------------------------------------------------- scoring

export interface Fx {
  pulpe?: number;
  zeste?: number;
  xZeste?: number;
  noix?: number;
}

export interface ChainShape {
  /** Every step goes in the same direction (needs 3+ tiles). */
  straight: boolean;
  /** 6+ tiles and the last one touches the first. */
  loop: boolean;
  turns: number;
  diagSteps: number;
  orthoSteps: number;
  jumpSteps: number;
  rows: number[];
  cols: number[];
  corners: number;
  edgeTiles: number;
  allEdge: boolean;
  top: number;
  bottom: number;
  touchesLeft: boolean;
  touchesRight: boolean;
}

export interface ScoreCtx {
  run: Readonly<RunState>;
  branch: Readonly<BranchState>;
  rules: Readonly<Rules>;
  path: number[];
  tiles: Tile[];
  kind: KindId;
  /** Tiles in the chain. */
  count: number;
  /** Scoring length: count + Jumeau tiles + rule bonuses. */
  length: number;
  shape: ChainShape;
  /** Tiles collected by explosions, outside the chain. */
  blasted: { cell: number; tile: Tile; from: number }[];
  /** 0 for the first Cueillette of the branch. */
  moveIndex: number;
  /** Cueillettes left, this one included. */
  movesLeft: number;
  isFirst: boolean;
  isLast: boolean;
  tossesLeft: number;
  tossesUsed: number;
  /** The chain takes every tile of its kind present on the board. */
  sweep: boolean;
  /** Tiles of the chain's kind left on the board afterwards. */
  sameKindLeft: number;
  prev: ChainRecord | null;
  /** Null while previewing: random effects must then count as not triggered. */
  rand: Rand | null;
  /** Running totals, readable by totems that depend on them. */
  pulpe: number;
  zeste: number;
}

export interface ChainRecord {
  kind: KindId;
  count: number;
  length: number;
  score: number;
}

export type ScoreSource =
  | { by: 'tile' }
  | { by: 'totem'; slot: number }
  | { by: 'boss' }
  | { by: 'kind' };

export type GameEvent =
  | { t: 'base'; label: string; pulpe: number; zeste: number; p: number; z: number }
  | { t: 'tile'; index: number; cell: number; tileId: number; fx: Fx; src: ScoreSource; again: boolean; dead?: boolean; p: number; z: number }
  | { t: 'blast'; cell: number; tileId: number; from: number; fx: Fx; p: number; z: number }
  | { t: 'totem'; slot: number; fx: Fx; p: number; z: number }
  | { t: 'boss'; fx: Fx; p: number; z: number }
  | { t: 'bonus'; label: string; fx: Fx; p: number; z: number }
  | { t: 'totemGone'; slot: number; totem: TotemId }
  | { t: 'total'; pulpe: number; zeste: number; score: number; branchScore: number; quota: number; kind: KindId; count: number; length: number }
  | { t: 'noix'; delta: number; slot?: number }
  | { t: 'totemChange'; slot: number }
  | { t: 'bossAct'; boss: BossId; cells: number[]; what: string; tileIds?: number[] }
  | { t: 'reshuffle' }
  | { t: 'tossed'; cells: number[] }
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
  /** Values for the placeholders of `desc`, and the live badge on the card. */
  vars?(inst: TotemInst, run: RunState): Record<string, string | number>;
  /** Short live value shown on the card ("+12", "×1.4"). */
  badge?(inst: TotemInst, run: RunState): string;
  /** Achievement that unlocks it; absent = available from the start. */
  unlock?: string;
  init?(run: RunState, rand: Rand): Record<string, number | string>;
  /** Only offered when the orchard grows this kind. */
  kind?: KindId;
  /** Uses the scoring hooks of the totem to its right. */
  copyRight?: boolean;

  // Scoring hooks: pure, they only return effects.
  onTile?(c: ScoreCtx, tile: Tile, index: number, inst: TotemInst): Fx | void;
  /** Extra triggers of a tile. */
  retrigger?(c: ScoreCtx, tile: Tile, index: number, inst: TotemInst): number;
  onScore?(c: ScoreCtx, inst: TotemInst): Fx | void;

  // Rule hooks.
  rules?(rules: Rules, inst: TotemInst, run: RunState): void;
  link?(a: KindId, b: KindId, inst: TotemInst): boolean;

  // Lifecycle hooks: may mutate the run and their instance.
  afterChain?(run: RunState, c: ScoreCtx, inst: TotemInst): TotemOutcome | void;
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
  /** Fruit mods lose their scoring effects (a Caméléon still links). */
  noMods?: boolean;
  /** Every kind scores as level 1. */
  flatLevels?: boolean;
  /** True = this totem slot stays silent for the chain. Pure: decide from `c` and `c.branch.bossData`. */
  totemMuted?(c: ScoreCtx, slot: number): boolean;
  rules?(rules: Rules, run: RunState): void;
  onBranchStart?(run: RunState, b: BranchState, rand: Rand): GameEvent[] | void;
  afterChain?(run: RunState, b: BranchState, c: ScoreCtx, rand: Rand): GameEvent[] | void;
  afterToss?(run: RunState, b: BranchState, rand: Rand): GameEvent[] | void;
  /** False = the tile cannot start or join a chain. */
  usable?(tile: Tile, cell: number, b: BranchState, path: number[]): boolean;
  /** False = the tile is muted: no Pulpe, no tile effects (it still counts for the length). */
  tileScores?(c: ScoreCtx, tile: Tile, index: number): boolean;
  onScore?(c: ScoreCtx): Fx | void;
}

// ---------------------------------------------------------------- items, upgrades, packs

export type ItemId = string;
export type ItemTarget = 'none' | 'kind' | 'tiles' | 'totem';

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
  /** For `tiles`: how many board tiles may be chosen. */
  maxTiles?: number;
  /** `branch` items need a board. */
  where: 'any' | 'branch';
  canUse?(run: RunState): boolean;
  use(run: RunState, target: ItemUse, rand: Rand): void;
}

export interface ItemUse {
  kind?: KindId;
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
  movesLeft: number;
  tossesLeft: number;
  tossesUsed: number;
  moveIndex: number;
  rules: Rules;
  /** cols × rows, row 0 at the top. */
  board: (Tile | null)[];
  bag: Tile[];
  discard: Tile[];
  boss: BossId | null;
  /** Free state for the predator. */
  bossData: Record<string, number | string>;
  last: ChainRecord | null;
  /** Kinds chained so far in this branch, in order. */
  kindsPlayed: KindId[];
  best: number;
  /** Multiplies the next chain, then goes back to 1 (items). */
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
  chains: number;
  bestChain: number;
  longestChain: number;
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
  | { a: 'chain'; path: number[] }
  | { a: 'toss'; cells: number[] }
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
