// Breadth-first search over turns. Used offline to build and grade levels, and in the game for hints.
import { hex } from './hex';
import { canPlace, start, step } from './rules';
import { WAIT, type Level, type Move, type State } from './types';

export interface Solution {
  /** Fruits used. */
  fruits: number;
  moves: Move[];
}

interface Node {
  s: State;
  parent: Node | null;
  move: Move;
}

const key = (s: State): string => `${s.tamarin}|${s.hunters.join(',')}|${s.fruits.join(',')}|${s.left}`;

/**
 * The solution using the fewest fruits (then the fewest turns), or null. `from` continues an
 * attempt; `maxNodes` bounds the work (null is then "not found", not "impossible").
 */
export function solve(level: Level, from: State = start(level), maxTurns = 16, maxNodes = 4_000_000): Solution | null {
  const cells = hex(level.radius).cells.length;
  let frontier: Node[] = [{ s: from, parent: null, move: WAIT }];
  const seen = new Set<string>([key(from)]);
  let best: Node | null = null;
  let nodes = 0;
  for (let t = 0; t < maxTurns && frontier.length; t++) {
    const next: Node[] = [];
    for (const node of frontier) {
      // A solution with no more fruit than this node already used cannot be beaten from here.
      if (best && node.s.left <= best.s.left) continue;
      for (let move = WAIT; move < cells; move++) {
        if (move !== WAIT && !canPlace(level, node.s, move)) continue;
        if (++nodes > maxNodes) return best ? unwind(level, from, best) : null;
        const { state } = step(level, node.s, move);
        if (state.status === 'won') {
          if (!best || state.left > best.s.left) best = { s: state, parent: node, move };
          continue;
        }
        if (state.status !== 'play') continue;
        const k = key(state);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push({ s: state, parent: node, move });
      }
    }
    frontier = next;
  }
  return best ? unwind(level, from, best) : null;
}

function unwind(level: Level, from: State, end: Node): Solution {
  const moves: Move[] = [];
  for (let n: Node | null = end; n && n.parent; n = n.parent) moves.unshift(n.move);
  return { fruits: from.left - end.s.left, moves };
}
