// A planning bot for the branch: searches a few days ahead through the real engine (`act`), so
// what it measures is the game as shipped. Used by the simulator, the tests and the debug hook.
import { isEmpty, placeError } from '../src/core/field';
import { act } from '../src/core/run';
import type { Action, RunState } from '../src/core/types';

/** Every distinct move of the day: one per (distinct fruit of the hand, legal cell), plus resting. */
export function dayMoves(run: RunState): Action[] {
  const b = run.b!;
  const out: Action[] = [{ a: 'rest' }];
  const seen = new Set<string>();
  b.hand.forEach((tile, hand) => {
    const key = `${tile.kind}/${tile.mod ?? ''}/${tile.bonus ?? 0}`;
    if (seen.has(key)) return;
    seen.add(key);
    for (let cell = 0; cell < b.fruits.length; cell++) {
      if (isEmpty(b, cell) && !placeError(b, cell, tile)) out.push({ a: 'place', hand, cell });
    }
  });
  return out;
}

function value(run: RunState): number {
  const b = run.b;
  if (!b) return run.phase === 'lost' ? -1 : 1e12;
  // A ripe or ripening fruit near a tamarin is a festin in the making: worth a little now.
  let pending = 0;
  for (const f of b.fruits) if (f) pending += 1;
  return b.score + pending * 0.5;
}

function step(run: RunState, a: Action): RunState | null {
  try {
    return act(run, a).run;
  } catch {
    return null;
  }
}

/**
 * Best move for today: every move is tried, the `beam` best by score after the day are explored
 * `depth − 1` more days (always with the hand as drawn by the real engine).
 */
export function bestMove(run: RunState, depth = 2, beam = 6): Action {
  const moves = dayMoves(run);
  const first = moves
    .map((a) => ({ a, next: step(run, a) }))
    .filter((m): m is { a: Action; next: RunState } => m.next !== null)
    .map((m) => ({ ...m, v: value(m.next) }))
    .sort((x, y) => y.v - x.v);
  if (depth <= 1 || first.length === 0) return first[0]?.a ?? { a: 'rest' };
  let best = first[0];
  let bestV = -Infinity;
  for (const m of first.slice(0, beam)) {
    const v = m.next.phase === 'branch' ? look(m.next, depth - 1, beam) : value(m.next);
    if (v > bestV) {
      bestV = v;
      best = m;
    }
  }
  return best.a;
}

function look(run: RunState, depth: number, beam: number): number {
  let best = value(run);
  const next = dayMoves(run)
    .map((a) => step(run, a))
    .filter((r): r is RunState => r !== null)
    .map((r) => ({ r, v: value(r) }))
    .sort((x, y) => y.v - x.v);
  if (depth <= 1) return next[0]?.v ?? best;
  for (const n of next.slice(0, beam)) best = Math.max(best, n.r.phase === 'branch' ? look(n.r, depth - 1, beam) : n.v);
  return best;
}
