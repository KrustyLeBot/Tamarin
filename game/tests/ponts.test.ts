import { describe, expect, it } from 'vitest';
import { generate, hardSteps, SPECS } from '../src/puzzles/ponts/generate';
import { buildEdges } from '../src/puzzles/ponts/graph';
import { nextHint } from '../src/puzzles/ponts/hint';
import { solve } from '../src/puzzles/ponts/solver';
import { cycle, islandSums, status } from '../src/puzzles/ponts/state';
import type { Island, Puzzle } from '../src/puzzles/ponts/types';
import def from '../src/puzzles/ponts/index';

const DIFFS = Object.keys(SPECS);
const seed = (d: string, i: number) => `ponts/${d}/${i}`;

function craft(w: number, h: number, islands: Island[]): Puzzle {
  const sorted = [...islands].sort((a, b) => a.y - b.y || a.x - b.x);
  return { w, h, islands: sorted, edges: buildEdges(w, h, sorted), solution: [] };
}

/** Independent exhaustive count of the solutions (sums, crossings, connectivity), capped at 2. */
function countSolutions(p: Puzzle): number {
  const counts = p.edges.map(() => 0);
  const left = p.islands.map((s) => s.n);
  const incident = p.islands.map(() => 0);
  p.edges.forEach((e) => { incident[e.a]++; incident[e.b]++; });
  const seen = incident.map(() => 0);
  let found = 0;
  const rec = (i: number): void => {
    if (found > 1) return;
    if (i === p.edges.length) {
      if (left.every((v) => v === 0) && status(p, counts).connected) found++;
      return;
    }
    const e = p.edges[i];
    seen[e.a]++; seen[e.b]++;
    for (let c = 0; c <= 2; c++) {
      if (c > left[e.a] || c > left[e.b]) break;
      if (c > 0 && e.crosses.some((x) => x < i && counts[x] > 0)) break;
      left[e.a] -= c; left[e.b] -= c; counts[i] = c;
      // An island whose last edge is decided must be exactly satisfied.
      const ok = (seen[e.a] < incident[e.a] || left[e.a] === 0) && (seen[e.b] < incident[e.b] || left[e.b] === 0);
      if (ok) rec(i + 1);
      left[e.a] += c; left[e.b] += c; counts[i] = 0;
    }
    seen[e.a]--; seen[e.b]--;
  };
  rec(0);
  return found;
}

describe('ponts generation', () => {
  it('is deterministic for a seed', () => {
    for (const d of DIFFS) expect(generate(seed(d, 3), d)).toEqual(generate(seed(d, 3), d));
    expect(generate(seed('moyen', 1), 'moyen')).not.toEqual(generate(seed('moyen', 2), 'moyen'));
  });

  for (const d of DIFFS) {
    it(`${d}: 30 seeds give a valid, logically solved, graded puzzle`, () => {
      const spec = SPECS[d];
      for (let i = 0; i < 30; i++) {
        const p = generate(seed(d, i), d);
        expect(p.w).toBe(spec.w);
        expect(p.h).toBe(spec.h);
        const r = solve(p);
        expect(r.solved).toBe(true);
        expect(r.lo).toEqual(p.solution);
        // The solution satisfies every number, never crosses, and is one group.
        expect(islandSums(p, p.solution)).toEqual(p.islands.map((s) => s.n));
        p.edges.forEach((e, k) => { if (p.solution[k] > 0) expect(e.crosses.every((c) => p.solution[c] === 0)).toBe(true); });
        expect(status(p, p.solution).won).toBe(true);
        expect(r.grade).toBeGreaterThanOrEqual(spec.min);
        expect(r.grade).toBeLessThanOrEqual(spec.max);
        expect(hardSteps(r.steps)).toBeGreaterThanOrEqual(spec.hard);
      }
    });
  }

  it('has exactly one solution (exhaustive check on the smaller grids)', () => {
    for (let i = 0; i < 12; i++) expect(countSolutions(generate(seed('facile', i), 'facile'))).toBe(1);
    for (let i = 0; i < 6; i++) expect(countSolutions(generate(seed('moyen', i), 'moyen'))).toBe(1);
  });

  it('grades by technique, not size', () => {
    const grades = (d: string) => Array.from({ length: 30 }, (_, i) => solve(generate(seed(d, i), d)).grade);
    expect(Math.max(...grades('facile'))).toBeLessThanOrEqual(2);
    expect(Math.min(...grades('difficile'))).toBeGreaterThanOrEqual(3);
    expect(Math.min(...grades('expert'))).toBeGreaterThanOrEqual(3);
  });

  it('daily difficulty follows the week', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(def.dailyDifficulty)).toEqual(['expert', 'facile', 'facile', 'moyen', 'moyen', 'difficile', 'difficile']);
  });
});

describe('ponts solver techniques', () => {
  it('saturation: a 4 with two neighbours gets two bridges to each', () => {
    const p = craft(3, 3, [{ x: 0, y: 0, n: 4 }, { x: 2, y: 0, n: 2 }, { x: 0, y: 2, n: 2 }]);
    const r = solve(p);
    expect(r.solved).toBe(true);
    expect(r.lo).toEqual([2, 2]);
    expect(r.grade).toBe(1);
    expect(r.steps[0].text).toBe('Ce 4 n’a que deux voisines : deux ponts vers chacune.');
  });

  it('bounds: a 3 with two neighbours needs at least one bridge to each (tier 2)', () => {
    const p = craft(3, 3, [{ x: 0, y: 0, n: 3 }, { x: 2, y: 0, n: 2 }, { x: 0, y: 2, n: 2 }, { x: 2, y: 2, n: 1 }]);
    const r = solve(p);
    expect(r.steps.some((s) => s.tier === 2 && s.text.includes('au moins un pont'))).toBe(true);
    expect(r.lo.slice(0, 2)).toEqual([1, 1]);
  });

  it('crossings: a forced bridge closes the edge that would cross it', () => {
    const p = craft(5, 5, [{ x: 0, y: 2, n: 2 }, { x: 4, y: 2, n: 2 }, { x: 2, y: 0, n: 1 }, { x: 2, y: 4, n: 1 }]);
    const cross = p.edges.findIndex((e) => !e.horizontal);
    const r = solve(p);
    expect(r.hi[cross]).toBe(0);
    expect(r.steps.some((s) => s.edge === cross && s.text.startsWith('Un pont déjà posé'))).toBe(true);
  });

  it('isolation: a 1 never joins another 1 when that would close a group', () => {
    const p = craft(3, 3, [{ x: 0, y: 0, n: 1 }, { x: 2, y: 0, n: 1 }, { x: 0, y: 2, n: 2 }, { x: 2, y: 2, n: 2 }]);
    const r = solve(p);
    expect(r.solved).toBe(true);
    expect(r.lo).toEqual([0, 1, 1, 1]);
    expect(r.grade).toBe(3);
    expect(r.steps.some((s) => s.tier === 3 && s.text.includes('fermerait un groupe'))).toBe(true);
  });

  it('connectivity: a group left with a single way out takes it', () => {
    const islands = [
      { x: 8, y: 0, n: 2 }, { x: 0, y: 1, n: 4 }, { x: 2, y: 1, n: 5 }, { x: 7, y: 1, n: 3 }, { x: 3, y: 2, n: 2 }, { x: 5, y: 2, n: 3 }, { x: 5, y: 4, n: 3 },
      { x: 7, y: 4, n: 2 }, { x: 3, y: 6, n: 2 }, { x: 5, y: 6, n: 3 }, { x: 2, y: 7, n: 2 }, { x: 7, y: 7, n: 1 }, { x: 0, y: 8, n: 4 }, { x: 8, y: 8, n: 4 },
    ];
    const r = solve(craft(9, 9, islands));
    expect(r.solved).toBe(true);
    expect(r.grade).toBe(4);
    expect(r.steps.some((s) => s.tier === 4 && s.text.includes('une issue'))).toBe(true);
  });

  it('an ambiguous layout is not marked solved', () => {
    const p = craft(3, 3, [{ x: 0, y: 0, n: 3 }, { x: 2, y: 0, n: 3 }, { x: 0, y: 2, n: 3 }, { x: 2, y: 2, n: 3 }]);
    expect(solve(p).solved).toBe(false);
    expect(countSolutions(p)).toBe(2);
  });
});

describe('ponts play state', () => {
  it('cycles 0 -> 1 -> 2 -> 0 and refuses to cross a bridge', () => {
    const p = generate(seed('expert', 2), 'expert');
    const k = p.edges.findIndex((e) => e.crosses.length);
    const counts = p.edges.map(() => 0);
    expect([cycle(p, counts, k), cycle(p, { ...counts, [k]: 1 } as unknown as number[], k)]).toEqual([1, 2]);
    expect(cycle(p, Object.assign([...counts], { [k]: 2 }), k)).toBe(0);
    const c2 = [...counts];
    c2[p.edges[k].crosses[0]] = 1;
    expect(cycle(p, c2, k)).toBeNull();
  });

  it('hints, applied one after the other, solve the puzzle without ever stalling', () => {
    for (const d of DIFFS) {
      const p = generate(seed(d, 5), d);
      const counts = p.edges.map(() => 0);
      for (let guard = 0; guard < 500; guard++) {
        const s = nextHint(p, counts);
        if (!s) break;
        counts[s.edge] = s.value;
      }
      expect(counts).toEqual(p.solution);
    }
  });

  it('hints repair a wrong bridge', () => {
    const p = generate(seed('moyen', 4), 'moyen');
    const counts = [...p.solution];
    const k = p.solution.findIndex((v) => v === 0 && p.edges[p.edges.length - 1] !== undefined);
    counts[k] = 1;
    const s = nextHint(p, counts)!;
    expect(s.kind).toBe('lower');
    expect(s.edge).toBe(k);
  });

  it('flags a complete but split layout and survives a JSON round trip', () => {
    const p = craft(7, 3, [
      { x: 0, y: 0, n: 1 }, { x: 2, y: 0, n: 1 }, { x: 4, y: 0, n: 1 }, { x: 6, y: 0, n: 1 },
    ]);
    const counts = [1, 0, 1];
    const st = status(p, counts);
    expect(st.allSatisfied).toBe(true);
    expect(st.connected).toBe(false);
    expect(st.won).toBe(false);
    const snap = JSON.parse(JSON.stringify({ counts, history: [[0, 0], [2, 0]], hints: 1, elapsed: 1234 }));
    expect(snap).toEqual({ counts, history: [[0, 0], [2, 0]], hints: 1, elapsed: 1234 });
    expect(status(p, snap.counts)).toEqual(st);
  });
});
