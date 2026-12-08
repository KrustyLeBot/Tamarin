// The solver can need seconds on a hard level: it runs off the main thread so the screen stays alive.
import { solve } from './solver';
import type { Level, Move, State } from './types';

export interface HintRequest {
  level: Level;
  state: State;
}
/** The next move of the cheapest solution, or null when none was found within the node budget. */
export type HintReply = Move | null;

const MAX_NODES = 4_000_000;

self.onmessage = (e: MessageEvent<HintRequest>) => {
  const { level, state } = e.data;
  // Searching with only the fruits par allows is far cheaper, and its answer is valid with more in hand.
  const cheap = Math.min(state.left, level.par - (level.fruits - state.left));
  const sol = (cheap > 0 && cheap < state.left ? solve(level, { ...state, left: cheap }, 16, MAX_NODES) : null) ?? solve(level, state, 16, MAX_NODES);
  (self as unknown as Worker).postMessage(sol && sol.moves.length ? sol.moves[0] : null);
};
