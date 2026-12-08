// Seeded generation: grow a random connected layout, derive the numbers, keep it only if the
// logical solver finishes it (which also proves the solution is unique) at the wanted grade.
import { makeRand, randInt, shuffle, type Rand } from '../../hub/rng';
import { buildEdges } from './graph';
import { solve } from './solver';
import type { Grade, Island, Puzzle } from './types';

export interface Spec {
  w: number;
  h: number;
  islands: number;
  /** Fraction of extra bridges closing loops once the layout is grown. */
  loops: number;
  /** Accepted grades, inclusive. */
  min: Grade;
  max: Grade;
  /** Fewest deductions of tier 3 or more the solution must need. */
  hard: number;
}

export const hardSteps = (steps: { tier: number }[]): number => steps.filter((s) => s.tier >= 3).length;

export const SPECS: Record<string, Spec> = {
  facile: { w: 7, h: 7, islands: 9, loops: 0.15, min: 1, max: 2, hard: 0 },
  moyen: { w: 9, h: 9, islands: 15, loops: 0.25, min: 2, max: 3, hard: 0 },
  difficile: { w: 11, h: 11, islands: 24, loops: 0.3, min: 3, max: 4, hard: 2 },
  expert: { w: 11, h: 15, islands: 36, loops: 0.3, min: 3, max: 4, hard: 3 },
};

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

interface Layout {
  islands: Island[];
  counts: Map<string, number>;
}

function grow(rand: Rand, spec: Spec): Layout {
  const { w, h } = spec;
  const cell = new Array<number>(w * h).fill(-1);
  const covered = new Array<boolean>(w * h).fill(false);
  const pos: { x: number; y: number }[] = [];
  const counts = new Map<string, number>();
  const key = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);
  const free = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && cell[y * w + x] < 0 && !covered[y * w + x];
  const touchesIsland = (x: number, y: number) => DIRS.some(([dx, dy]) => {
    const nx = x + dx;
    const ny = y + dy;
    return nx >= 0 && ny >= 0 && nx < w && ny < h && cell[ny * w + nx] >= 0;
  });
  const addIsland = (x: number, y: number) => {
    cell[y * w + x] = pos.length;
    pos.push({ x, y });
    return pos.length - 1;
  };
  const cover = (a: number, b: number) => {
    const dx = Math.sign(pos[b].x - pos[a].x);
    const dy = Math.sign(pos[b].y - pos[a].y);
    for (let x = pos[a].x + dx, y = pos[a].y + dy; x !== pos[b].x || y !== pos[b].y; x += dx, y += dy) covered[y * w + x] = true;
  };
  const bridge = (a: number, b: number) => {
    const k = key(a, b);
    if (!counts.has(k)) cover(a, b);
    counts.set(k, rand() < 0.4 ? 2 : 1);
  };
  /** Free cells reachable from island a in a direction, and the island that blocks the line (or -1). */
  const ray = (a: number, dx: number, dy: number) => {
    const out: { x: number; y: number }[] = [];
    let x = pos[a].x + dx;
    let y = pos[a].y + dy;
    while (free(x, y)) { out.push({ x, y }); x += dx; y += dy; }
    const hit = x >= 0 && y >= 0 && x < w && y < h ? cell[y * w + x] : -1;
    return { out, hit };
  };

  addIsland(randInt(rand, w), randInt(rand, h));
  for (let tries = 0; pos.length < spec.islands && tries < 400; tries++) {
    const a = randInt(rand, pos.length);
    const [dx, dy] = DIRS[randInt(rand, 4)];
    const { out } = ray(a, dx, dy);
    const spots = out.map((c, i) => ({ c, i })).filter(({ c, i }) => i >= 1 && !touchesIsland(c.x, c.y));
    if (!spots.length) continue;
    const { c } = spots[randInt(rand, spots.length)];
    bridge(a, addIsland(c.x, c.y));
  }
  const order = shuffle(rand, pos.map((_, i) => i));
  for (const a of order) {
    if (rand() >= spec.loops) continue;
    const [dx, dy] = DIRS[randInt(rand, 4)];
    const { out, hit } = ray(a, dx, dy);
    if (hit >= 0 && out.length >= 1 && !counts.has(key(a, hit))) bridge(a, hit);
  }
  const islands = pos.map((s, i) => {
    let n = 0;
    for (const [k, v] of counts) {
      const [p, q] = k.split(',').map(Number);
      if (p === i || q === i) n += v;
    }
    return { x: s.x, y: s.y, n };
  });
  return { islands, counts };
}

export function generate(seed: string, difficulty: string): Puzzle {
  const spec = SPECS[difficulty];
  if (!spec) throw new Error(`Unknown difficulty ${difficulty}`);
  const rand = makeRand(`ponts:${seed}`);
  let best: Puzzle | null = null;
  let bestScore = -1;
  for (let attempt = 0; attempt < 600; attempt++) {
    const { islands: raw, counts } = grow(rand, spec);
    if (raw.length < spec.islands * 0.85) continue;
    const order = raw.map((_, i) => i).sort((p, q) => raw[p].y - raw[q].y || raw[p].x - raw[q].x);
    const islands = order.map((old) => raw[old]);
    const edges = buildEdges(spec.w, spec.h, islands);
    const solution = edges.map((e) => {
      const a = order[e.a];
      const b = order[e.b];
      return counts.get(a < b ? `${a},${b}` : `${b},${a}`) ?? 0;
    });
    const puzzle: Puzzle = { w: spec.w, h: spec.h, islands, edges, solution };
    const r = solve(puzzle);
    if (!r.solved) continue;
    const hard = hardSteps(r.steps);
    if (r.grade >= spec.min && r.grade <= spec.max && hard >= spec.hard) return puzzle;
    const score = 10 - Math.abs(r.grade - (spec.min + spec.max) / 2) - Math.max(0, spec.hard - hard);
    if (score > bestScore) { best = puzzle; bestScore = score; }
  }
  if (!best) throw new Error(`No ponts puzzle for ${seed}`);
  return best;
}
