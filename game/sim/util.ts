// Small helpers shared by the bot files: a seeded random stream and a cheap copy of a run for what-if searches.
import { hashSeed } from '../src/core/rng';
import type { Rand } from '../src/core/rng';
import type { RunState, Tile } from '../src/core/types';

export function botRand(seed: string): Rand {
  return streamFrom(hashSeed(`${seed}/bot`));
}

/** A random stream from a number: two what-ifs given the same one see the same refill. */
export function streamFrom(start: number): Rand {
  let s = start >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const copyTile = (t: Tile | null): Tile | null => (t ? { ...t } : null);

/**
 * A copy cheap enough for thousands of what-ifs: the branch (board, bag, discard, rules) and the mutable
 * run scalars are copied, the deck and the totem instances are shared (read-only for the caller).
 */
export function lite(run: RunState): RunState {
  const b = run.b;
  return {
    ...run,
    rng: { ...run.rng },
    kindLevels: { ...run.kindLevels },
    eco: { ...run.eco },
    flags: { ...run.flags },
    base: { ...run.base },
    totems: [...run.totems],
    items: [...run.items],
    upgrades: [...run.upgrades],
    stats: { ...run.stats, kindCounts: { ...run.stats.kindCounts } },
    b: b
      ? {
          ...b,
          rules: { ...b.rules },
          board: b.board.map(copyTile),
          bag: b.bag.map((t) => ({ ...t })),
          discard: b.discard.map((t) => ({ ...t })),
          bossData: { ...b.bossData },
          kindsPlayed: [...b.kindsPlayed],
          last: b.last ? { ...b.last } : null,
        }
      : null,
  };
}

/** A what-if copy whose bag is drawn in the order given by `seed`. */
export function whatIf(run: RunState, seed: number): RunState {
  const c = lite(run);
  c.rng.deck = (seed * 2654435761) >>> 0;
  const rand = streamFrom(seed);
  const bag = c.b!.bag;
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return c;
}

export const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
