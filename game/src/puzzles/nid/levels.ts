// Typed access to the generated levels (scripts/gen-levels.ts) and the seed → level mapping.
import { hashSeed } from '../../hub/rng';
import data from './levels.json';
import type { Level } from './types';

interface LevelData {
  worlds: { id: string; levels: Level[] }[];
  daily: Level[];
}

const LEVELS = data as LevelData;

export const WORLDS = LEVELS.worlds;
export const LEVELS_PER_WORLD = WORLDS[0].levels.length;

/** The daily pool is split in two: the first half has one predator, the second two. */
const DAILY_HALF = LEVELS.daily.length / 2;

/** `nid/<world>/<n>` or `nid/jour/<date>`; for a daily seed the difficulty picks the half of the pool. */
export function levelOf(seed: string, difficulty: string): Level {
  const [, part, rest] = seed.split('/');
  if (part === 'jour') {
    const base = difficulty === 'meute' ? DAILY_HALF : 0;
    return LEVELS.daily[base + (hashSeed(seed) % DAILY_HALF)];
  }
  const level = WORLDS.find((w) => w.id === part)?.levels[Number(rest)];
  if (!level) throw new Error(`Unknown level: ${seed}`);
  return level;
}
