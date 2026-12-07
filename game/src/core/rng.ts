// Deterministic, serialisable randomness: every stream is one uint32 stored in the run, so a save
// resumes the exact same sequence and a daily seed gives everyone the same run.

export type RngStream = 'deck' | 'shop' | 'boss' | 'misc';
export type RngBox = Record<RngStream, number>;

export function hashSeed(text: string): number {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export function makeRng(seed: string): RngBox {
  return {
    deck: hashSeed(`${seed}/deck`),
    shop: hashSeed(`${seed}/shop`),
    boss: hashSeed(`${seed}/boss`),
    misc: hashSeed(`${seed}/misc`),
  };
}

/** mulberry32 step: advances the stream in place and returns a float in [0, 1). */
export function rnd(box: RngBox, stream: RngStream): number {
  const s = (box[stream] + 0x6d2b79f5) >>> 0;
  box[stream] = s;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export type Rand = () => number;

export const stream = (box: RngBox, name: RngStream): Rand => () => rnd(box, name);

export const randInt = (rand: Rand, n: number): number => Math.floor(rand() * n);

export function pick<T>(rand: Rand, items: readonly T[]): T {
  return items[randInt(rand, items.length)];
}

export function shuffle<T>(rand: Rand, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randInt(rand, i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function pickWeighted<T>(rand: Rand, items: readonly T[], weight: (item: T) => number): T {
  let total = 0;
  for (const it of items) total += weight(it);
  let roll = rand() * total;
  for (const it of items) {
    roll -= weight(it);
    if (roll < 0) return it;
  }
  return items[items.length - 1];
}
