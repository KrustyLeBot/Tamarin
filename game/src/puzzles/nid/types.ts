// A puzzle level and the state of one attempt. Everything is deterministic: no randomness in play.

export interface Level {
  id: string;
  /** Radius of the hexagonal clearing (see hex.ts for the cell layout). */
  radius: number;
  rocks: number[];
  /** Deadly cells: the tamarin walks into them if nothing lures it away. */
  traps: number[];
  tamarin: number;
  nest: number;
  /** Starting cells of the predators that chase the tamarin. */
  hunters: number[];
  /** Fruits the player may place. */
  fruits: number;
  /** Fewest fruits that solve the level (from the solver): 3 stars. */
  par: number;
}

export type Status = 'play' | 'won' | 'trapped' | 'caught';

export interface State {
  tamarin: number;
  hunters: number[];
  /** Cells holding a fruit, ascending. */
  fruits: number[];
  /** Fruits still in hand. */
  left: number;
  turn: number;
  status: Status;
}

/** One turn: place a fruit on a cell, or wait (cell −1). */
export type Move = number;
export const WAIT: Move = -1;

export type GameEvent =
  | { t: 'place'; cell: number }
  | { t: 'move'; from: number; to: number }
  | { t: 'eat'; cell: number }
  | { t: 'hunt'; hunter: number; from: number; to: number }
  | { t: 'won' }
  | { t: 'trapped'; cell: number }
  | { t: 'caught'; hunter: number };

/** Where everyone goes at the end of the turn, for the arrows. */
export interface Intent {
  /** Cell the tamarin is drawn to: a fruit, or the nest. */
  target: number;
  tamarinTo: number;
  huntersTo: number[];
}
