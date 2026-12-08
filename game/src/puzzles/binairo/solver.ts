// Logical solver: human techniques only, cheapest first. A step is sound under the rules alone,
// so a grid it finishes has exactly one solution.
import { cellIndex, lineCells, validLines } from './lines';
import { other, TECHNIQUES, type Axis, type LineRef, type Mark, type Step, type Technique } from './types';

const AXES: Axis[] = ['row', 'col'];

function read(cells: ArrayLike<number>, n: number, axis: Axis, k: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(cells[cellIndex(n, axis, k, i)]);
  return out;
}

function pairSteps(cells: ArrayLike<number>, n: number): Step[] {
  const steps: Step[] = [];
  for (const axis of AXES)
    for (let k = 0; k < n; k++) {
      const v = read(cells, n, axis, k);
      for (let i = 0; i + 1 < n; i++) {
        if (v[i] === 0 || v[i] !== v[i + 1]) continue;
        const sets: Step['sets'] = [];
        for (const j of [i - 1, i + 2]) if (j >= 0 && j < n && v[j] === 0) sets.push({ idx: cellIndex(n, axis, k, j), v: other(v[i] as Mark) });
        if (sets.length) steps.push({ technique: 'pair', sets, evidence: [cellIndex(n, axis, k, i), cellIndex(n, axis, k, i + 1)], line: { axis, k } });
      }
    }
  return steps;
}

function sandwichSteps(cells: ArrayLike<number>, n: number): Step[] {
  const steps: Step[] = [];
  for (const axis of AXES)
    for (let k = 0; k < n; k++) {
      const v = read(cells, n, axis, k);
      for (let i = 0; i + 2 < n; i++)
        if (v[i] !== 0 && v[i] === v[i + 2] && v[i + 1] === 0)
          steps.push({
            technique: 'sandwich',
            sets: [{ idx: cellIndex(n, axis, k, i + 1), v: other(v[i] as Mark) }],
            evidence: [cellIndex(n, axis, k, i), cellIndex(n, axis, k, i + 2)],
            line: { axis, k },
          });
    }
  return steps;
}

function countSteps(cells: ArrayLike<number>, n: number): Step[] {
  const steps: Step[] = [];
  for (const axis of AXES)
    for (let k = 0; k < n; k++) {
      let suns = 0;
      let moons = 0;
      for (let i = 0; i < n; i++) {
        const c = cells[cellIndex(n, axis, k, i)];
        if (c === 1) suns++;
        else if (c === 2) moons++;
      }
      if (suns + moons === n) continue;
      for (const sym of [1, 2] as const) {
        if ((sym === 1 ? suns : moons) !== n / 2) continue;
        const all = lineCells(n, axis, k);
        steps.push({
          technique: 'count',
          sets: all.filter((idx) => cells[idx] === 0).map((idx) => ({ idx, v: other(sym) })),
          evidence: all.filter((idx) => cells[idx] === sym),
          line: { axis, k },
        });
      }
    }
  return steps;
}

const memo = new Map<number, [number, number]>();

/** AND / OR of every legal line matching the known cells; the same partial lines recur constantly. */
function completions(all: number[], n: number, sun: number, moon: number): [number, number] {
  const key = sun + moon * 0x1000 + n * 0x1000000;
  let hit = memo.get(key);
  if (hit) return hit;
  let and = (1 << n) - 1;
  let or = 0;
  for (const m of all) {
    if ((m & sun) !== sun || (m & moon) !== 0) continue;
    and &= m;
    or |= m;
  }
  hit = [and, or];
  if (memo.size > 100000) memo.clear();
  memo.set(key, hit);
  return hit;
}

/** Cells a line can only fill one way, over every completion that keeps the line legal. */
function forceSteps(cells: ArrayLike<number>, n: number): Step[] {
  const steps: Step[] = [];
  const all = validLines(n);
  const full = (1 << n) - 1;
  for (const axis of AXES)
    for (let k = 0; k < n; k++) {
      const v = read(cells, n, axis, k);
      let sun = 0;
      let moon = 0;
      for (let i = 0; i < n; i++) {
        if (v[i] === 1) sun |= 1 << i;
        else if (v[i] === 2) moon |= 1 << i;
      }
      if ((sun | moon) === full) continue;
      const [and, or] = completions(all, n, sun, moon);
      for (let i = 0; i < n; i++) {
        if (v[i] !== 0) continue;
        const forcedSun = (and >> i) & 1;
        const forcedMoon = ((or >> i) & 1) === 0;
        if (forcedSun || forcedMoon)
          steps.push({
            technique: 'force',
            sets: [{ idx: cellIndex(n, axis, k, i), v: forcedSun ? 1 : 2 }],
            evidence: lineCells(n, axis, k).filter((_, j) => v[j] !== 0),
            line: { axis, k },
          });
      }
    }
  return steps;
}

/** A line with two cells left that otherwise copies a finished line must differ from it. */
function uniqueSteps(cells: ArrayLike<number>, n: number): Step[] {
  const steps: Step[] = [];
  for (const axis of AXES) {
    const lines = Array.from({ length: n }, (_, k) => read(cells, n, axis, k));
    for (let a = 0; a < n; a++) {
      if (lines[a].includes(0)) continue;
      for (let b = 0; b < n; b++) {
        if (a === b) continue;
        const empties: number[] = [];
        let same = true;
        for (let i = 0; i < n && same; i++) {
          if (lines[b][i] === 0) empties.push(i);
          else if (lines[b][i] !== lines[a][i]) same = false;
        }
        if (!same || empties.length !== 2) continue;
        const [p, q] = empties;
        if (lines[a][p] === lines[a][q]) continue;
        steps.push({
          technique: 'unique',
          sets: [
            { idx: cellIndex(n, axis, b, p), v: lines[a][q] as 1 | 2 },
            { idx: cellIndex(n, axis, b, q), v: lines[a][p] as 1 | 2 },
          ],
          evidence: lineCells(n, axis, a),
          line: { axis, k: b },
          twin: { axis, k: a } as LineRef,
        });
      }
    }
  }
  return steps;
}

const FINDERS: Record<Technique, (cells: ArrayLike<number>, n: number) => Step[]> = {
  pair: pairSteps,
  sandwich: sandwichSteps,
  count: countSteps,
  force: forceSteps,
  unique: uniqueSteps,
};

/** Every deduction one technique can make on the grid. */
export const stepsOf = (t: Technique, cells: ArrayLike<number>, n: number): Step[] => FINDERS[t](cells, n);

export const levelOf = (t: Technique): number => TECHNIQUES.indexOf(t);

/** The cheapest next deduction, or null. Only techniques up to `maxLevel` are tried. */
export function nextStep(cells: ArrayLike<number>, n: number, maxLevel = TECHNIQUES.length - 1): Step | null {
  for (let l = 0; l <= maxLevel; l++) {
    const steps = FINDERS[TECHNIQUES[l]](cells, n);
    if (steps.length) return steps[0];
  }
  return null;
}

export interface SolveResult {
  cells: Int8Array;
  solved: boolean;
  /** Highest technique level used (-1 when nothing was needed). */
  hardest: number;
  uses: Record<Technique, number>;
  /** Passes of deduction, a proxy for how long the grid takes. */
  passes: number;
}

export function solve(givens: ArrayLike<number>, n: number, maxLevel = TECHNIQUES.length - 1): SolveResult {
  const cells = Int8Array.from(givens);
  const uses: Record<Technique, number> = { pair: 0, sandwich: 0, count: 0, force: 0, unique: 0 };
  let hardest = -1;
  let passes = 0;
  let empty = 0;
  for (let i = 0; i < cells.length; i++) if (cells[i] === 0) empty++;
  while (empty > 0) {
    let progressed = false;
    for (let l = 0; l <= maxLevel && !progressed; l++) {
      const steps = FINDERS[TECHNIQUES[l]](cells, n);
      for (const s of steps)
        for (const { idx, v } of s.sets)
          if (cells[idx] === 0) {
            cells[idx] = v;
            empty--;
            progressed = true;
            uses[s.technique]++;
            if (l > hardest) hardest = l;
          }
    }
    if (!progressed) break;
    passes++;
  }
  return { cells, solved: empty === 0, hardest, uses, passes };
}
