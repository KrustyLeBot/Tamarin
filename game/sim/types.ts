// Shapes shared by the bot, the runner and the report: everything a worker sends back is plain JSON.
import type { Rand } from '../src/core/rng';
import type { RunState } from '../src/core/types';

export interface Profile {
  name: string;
  /** Scored chains per board search. */
  budget: number;
  /** Candidate chains kept for the quota and lookahead decisions. */
  keep: number;
  toss: 'never' | 'smart';
  tossCands: number;
  tossSamples: number;
  tossBudget: number;
  /** Top chains re-judged by the board they leave behind (0 = off). */
  lookahead: number;
  shop: 'first' | 'mc';
  /** Random boards per shop valuation. */
  samples: number;
  sampleBudget: number;
  items: boolean;
  /** Noix a +100 % branch score is worth to the bot. */
  gainWeight: number;
  /** Most rerolls bought per shop. */
  rerolls: number;
  /** Share of the best chain the bot still takes a random good one instead (human slips). */
  slip: number;
}

export interface RunSpec {
  seed: string;
  troupe: string;
  altitude: number;
  profile: string;
  locked?: string[];
  /** Multiplies every quota (experiments only). */
  quotaMult?: number;
  measure?: boolean;
  /** Profile fields to override (experiments on the bot itself). */
  set?: Record<string, number | string>;
}

export interface BranchRecord {
  etage: number;
  branch: number;
  boss: string | null;
  quota: number;
  score: number;
  moves: number;
  movesUsed: number;
  tossesUsed: number;
  won: boolean;
  totems: number;
}

export interface ShopRecord {
  /** Number of branches won so far. */
  index: number;
  noixOpen: number;
  noixLeave: number;
  bought: string[];
  offered: string[];
}

export interface RunRecord {
  seed: string;
  troupe: string;
  altitude: number;
  profile: string;
  won: boolean;
  etage: number;
  branch: number;
  killedBy: string | null;
  chains: number;
  actions: number;
  totalScore: number;
  branches: BranchRecord[];
  shops: ShopRecord[];
  /** Totem ids offered (shelf or pack), first offer only. */
  offered: Record<string, number>;
  bought: Record<string, number>;
  /** Totems ever held. */
  held: string[];
  heldAtEnd: string[];
  /** Per held totem: sum of (score with / score without) over the chains played, and the chain count. */
  mult: Record<string, [number, number]>;
  upgrades: string[];
  items: Record<string, number>;
}

export interface BotState {
  run: RunState;
  rand: Rand;
  profile: Profile;
  rec: RunRecord;
  /** Running mean of the best chain of each board seen. */
  emaBest: number;
  /** Length of the chains played lately (what Métronome and Escalier compare with). */
  typicalLen: number;
  actions: number;
  measure: boolean;
}
