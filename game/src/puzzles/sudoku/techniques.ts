// Human solving techniques over a candidate grid. Each finder returns the first step it can prove, or null.
import { HOUSES, POP, SEES, bit, boxOf, colOf, lone, rowOf } from './board';

export type Tech =
  | 'naked-single' | 'hidden-single' | 'pointing' | 'claiming' | 'naked-pair' | 'hidden-pair'
  | 'naked-triple' | 'hidden-triple' | 'naked-quad' | 'hidden-quad' | 'x-wing' | 'swordfish' | 'xy-wing' | 'xyz-wing' | 'skyscraper' | 'w-wing' | 'colouring';

export interface State {
  vals: Int8Array;
  /** Candidate bits per cell; 0 for a filled cell. */
  cand: Uint16Array;
}

export interface Step {
  tech: Tech;
  /** 1 singles, 2 locked candidates and naked pairs, 3 hidden sets, X-Wing, XY-Wing and quads, 4 swordfish, XYZ-Wing, skyscraper, W-Wing and colouring. */
  level: 1 | 2 | 3 | 4;
  houses: number[];
  digits: number[];
  /** The cells that form the pattern (for a single: the cell). */
  cells: number[];
  place: { cell: number; digit: number } | null;
  elim: { cell: number; mask: number }[];
  /** Colouring only: the two colour classes of the chain, and whether a colour clashes with itself (wrap) or a cell sees both (trap). */
  chain?: [number[], number[]];
  variant?: 'wrap' | 'trap';
}

type Finder = (s: State) => Step | null;

const step = (tech: Tech, level: Step['level'], p: Partial<Step>): Step => ({
  tech, level, houses: [], digits: [], cells: [], place: null, elim: [], ...p,
});

function combos<T>(items: T[], n: number, visit: (picked: T[]) => boolean): boolean {
  const picked: T[] = [];
  const go = (from: number): boolean => {
    if (picked.length === n) return visit(picked);
    for (let i = from; i < items.length; i++) {
      picked.push(items[i]);
      if (go(i + 1)) return true;
      picked.pop();
    }
    return false;
  };
  return go(0);
}

const nakedSingle: Finder = ({ vals, cand }) => {
  for (let i = 0; i < 81; i++) {
    if (!vals[i] && POP[cand[i]] === 1) {
      return step('naked-single', 1, { cells: [i], digits: [lone(cand[i])], place: { cell: i, digit: lone(cand[i]) } });
    }
  }
  return null;
};

const hiddenSingle: Finder = ({ cand }) => {
  for (let h = 0; h < 27; h++) {
    let once = 0;
    let twice = 0;
    const house = HOUSES[h];
    for (let i = 0; i < 9; i++) {
      const m = cand[house[i]];
      twice |= once & m;
      once |= m;
    }
    const only = once & ~twice;
    if (!only) continue;
    const d = lone(only & -only);
    const cell = house.find((c) => cand[c] & bit(d))!;
    return step('hidden-single', 1, { houses: [h], cells: [cell], digits: [d], place: { cell, digit: d } });
  }
  return null;
};

function cellsWith(cand: Uint16Array, house: number[], d: number): number[] {
  return house.filter((c) => cand[c] & bit(d));
}

/** Pointing (box -> line) and claiming (line -> box). */
const lockedCandidates = (claiming: boolean): Finder => ({ cand }) => {
  const sources = claiming ? Array.from({ length: 18 }, (_, i) => i) : Array.from({ length: 9 }, (_, i) => 18 + i);
  for (const h of sources) {
    for (let d = 1; d <= 9; d++) {
      const at = cellsWith(cand, HOUSES[h], d);
      if (at.length < 2) continue;
      const targets: number[] = [];
      if (claiming) {
        if (at.every((c) => boxOf(c) === boxOf(at[0]))) targets.push(18 + boxOf(at[0]));
      } else {
        if (at.every((c) => rowOf(c) === rowOf(at[0]))) targets.push(rowOf(at[0]));
        if (at.every((c) => colOf(c) === colOf(at[0]))) targets.push(9 + colOf(at[0]));
      }
      for (const t of targets) {
        const elim = HOUSES[t].filter((c) => !at.includes(c) && cand[c] & bit(d)).map((c) => ({ cell: c, mask: bit(d) }));
        if (elim.length) return step(claiming ? 'claiming' : 'pointing', 2, { houses: [h, t], digits: [d], cells: at, elim });
      }
    }
  }
  return null;
};

const nakedSet = (n: 2 | 3 | 4): Finder => ({ vals, cand }) => {
  for (let h = 0; h < 27; h++) {
    const pool = HOUSES[h].filter((c) => !vals[c] && POP[cand[c]] >= 2 && POP[cand[c]] <= n);
    let result: Step | null = null;
    combos(pool, n, (cells) => {
      const union = cells.reduce((m, c) => m | cand[c], 0);
      if (POP[union] !== n) return false;
      const elim = HOUSES[h].filter((c) => !cells.includes(c) && cand[c] & union).map((c) => ({ cell: c, mask: cand[c] & union }));
      if (!elim.length) return false;
      const digits: number[] = [];
      for (let d = 1; d <= 9; d++) if (union & bit(d)) digits.push(d);
      result = step(n === 2 ? 'naked-pair' : n === 3 ? 'naked-triple' : 'naked-quad', n === 2 ? 2 : 3, { houses: [h], digits, cells: [...cells], elim });
      return true;
    });
    if (result) return result;
  }
  return null;
};

const hiddenSet = (n: 2 | 3 | 4): Finder => ({ vals, cand }) => {
  for (let h = 0; h < 27; h++) {
    const pool: number[] = [];
    for (let d = 1; d <= 9; d++) {
      const k = cellsWith(cand, HOUSES[h], d).length;
      if (k >= 2 && k <= n) pool.push(d);
    }
    let result: Step | null = null;
    combos(pool, n, (digits) => {
      const mask = digits.reduce((m, d) => m | bit(d), 0);
      const cells = HOUSES[h].filter((c) => !vals[c] && cand[c] & mask);
      if (cells.length !== n) return false;
      if (!digits.every((d) => cells.some((c) => cand[c] & bit(d)))) return false;
      const elim = cells.filter((c) => cand[c] & ~mask).map((c) => ({ cell: c, mask: cand[c] & ~mask }));
      if (!elim.length) return false;
      result = step(n === 2 ? 'hidden-pair' : n === 3 ? 'hidden-triple' : 'hidden-quad', 3, { houses: [h], digits: [...digits], cells, elim });
      return true;
    });
    if (result) return result;
  }
  return null;
};

/** X-Wing (n = 2) and Swordfish (n = 3), by rows then by columns. */
const fish = (n: 2 | 3): Finder => ({ cand }) => {
  for (let d = 1; d <= 9; d++) {
    for (const byRow of [true, false]) {
      const lines: { line: number; cover: number }[] = [];
      for (let l = 0; l < 9; l++) {
        const house = HOUSES[byRow ? l : 9 + l];
        let cover = 0;
        for (const c of house) if (cand[c] & bit(d)) cover |= bit((byRow ? colOf(c) : rowOf(c)) + 1);
        if (POP[cover] >= 2 && POP[cover] <= n) lines.push({ line: l, cover });
      }
      let result: Step | null = null;
      combos(lines, n, (base) => {
        const union = base.reduce((m, b) => m | b.cover, 0);
        if (POP[union] !== n) return false;
        const baseSet = base.map((b) => b.line);
        const elim: Step['elim'] = [];
        for (let k = 0; k < 9; k++) {
          if (!(union & bit(k + 1))) continue;
          for (const c of HOUSES[byRow ? 9 + k : k]) {
            if (!baseSet.includes(byRow ? rowOf(c) : colOf(c)) && cand[c] & bit(d)) elim.push({ cell: c, mask: bit(d) });
          }
        }
        if (!elim.length) return false;
        const cells: number[] = [];
        for (const l of baseSet) for (const c of cellsWith(cand, HOUSES[byRow ? l : 9 + l], d)) cells.push(c);
        const cover: number[] = [];
        for (let k = 0; k < 9; k++) if (union & bit(k + 1)) cover.push(byRow ? 9 + k : k);
        result = step(n === 2 ? 'x-wing' : 'swordfish', n === 2 ? 3 : 4, {
          houses: [...baseSet.map((l) => (byRow ? l : 9 + l)), ...cover], digits: [d], cells, elim,
        });
        return true;
      });
      if (result) return result;
    }
  }
  return null;
};

const xyWing: Finder = ({ vals, cand }) => {
  for (let p = 0; p < 81; p++) {
    if (vals[p] || POP[cand[p]] !== 2) continue;
    const peers = [];
    for (let q = 0; q < 81; q++) if (SEES[p][q] && !vals[q] && POP[cand[q]] === 2) peers.push(q);
    for (const a of peers) {
      if (POP[cand[a] & cand[p]] !== 1) continue;
      const z = cand[a] & ~cand[p];
      for (const b of peers) {
        if (b === a || cand[b] !== ((cand[p] & ~cand[a]) | z)) continue;
        const elim: Step['elim'] = [];
        for (let c = 0; c < 81; c++) {
          if (c !== p && c !== a && c !== b && SEES[c][a] && SEES[c][b] && cand[c] & z) elim.push({ cell: c, mask: z });
        }
        if (elim.length) return step('xy-wing', 3, { digits: [lone(z)], cells: [p, a, b], elim });
      }
    }
  }
  return null;
};

const xyzWing: Finder = ({ vals, cand }) => {
  for (let p = 0; p < 81; p++) {
    if (vals[p] || POP[cand[p]] !== 3) continue;
    const wings = [];
    for (let q = 0; q < 81; q++) if (SEES[p][q] && !vals[q] && POP[cand[q]] === 2 && (cand[q] & ~cand[p]) === 0) wings.push(q);
    for (const a of wings) {
      for (const b of wings) {
        if (b <= a || (cand[a] | cand[b]) !== cand[p]) continue;
        const z = cand[a] & cand[b];
        if (POP[z] !== 1) continue;
        const elim: Step['elim'] = [];
        for (let c = 0; c < 81; c++) {
          if (c !== p && c !== a && c !== b && SEES[c][p] && SEES[c][a] && SEES[c][b] && cand[c] & z) elim.push({ cell: c, mask: z });
        }
        if (elim.length) return step('xyz-wing', 4, { digits: [lone(z)], cells: [p, a, b], elim });
      }
    }
  }
  return null;
};

const seeBoth = (cand: Uint16Array, a: number, b: number, mask: number, except: number[]): Step['elim'] => {
  const elim: Step['elim'] = [];
  for (let c = 0; c < 81; c++) if (!except.includes(c) && SEES[c][a] && SEES[c][b] && cand[c] & mask) elim.push({ cell: c, mask });
  return elim;
};

/** Two lines with a conjugate pair each, sharing one end: the free ends cannot both be false. */
const skyscraper: Finder = ({ cand }) => {
  for (let d = 1; d <= 9; d++) {
    for (const byRow of [true, false]) {
      const pairs: number[][] = [];
      for (let l = 0; l < 9; l++) {
        const at = cellsWith(cand, HOUSES[byRow ? l : 9 + l], d);
        if (at.length === 2) pairs.push(at);
      }
      for (let i = 0; i < pairs.length; i++) {
        for (let j = i + 1; j < pairs.length; j++) {
          for (const [p, q] of [[0, 1], [1, 0]]) {
            const key = (c: number): number => (byRow ? colOf(c) : rowOf(c));
            if (key(pairs[i][p]) !== key(pairs[j][p]) || key(pairs[i][q]) === key(pairs[j][q])) continue;
            const elim = seeBoth(cand, pairs[i][q], pairs[j][q], bit(d), [...pairs[i], ...pairs[j]]);
            if (elim.length) return step('skyscraper', 4, { digits: [d], cells: [pairs[i][p], pairs[j][p], pairs[i][q], pairs[j][q]], elim });
          }
        }
      }
    }
  }
  return null;
};

/** Two equal bivalue cells joined by a conjugate pair on one of their digits: the other digit is trapped. */
const wWing: Finder = ({ vals, cand }) => {
  for (let a = 0; a < 81; a++) {
    if (vals[a] || POP[cand[a]] !== 2) continue;
    for (let b = a + 1; b < 81; b++) {
      if (cand[b] !== cand[a] || SEES[a][b]) continue;
      for (const x of [lone(cand[a] & -cand[a]), lone(cand[a] & ~(cand[a] & -cand[a]))]) {
        const y = cand[a] & ~bit(x);
        for (let h = 0; h < 27; h++) {
          const at = cellsWith(cand, HOUSES[h], x);
          if (at.length !== 2 || at.includes(a) || at.includes(b)) continue;
          for (const [c, e] of [[at[0], at[1]], [at[1], at[0]]]) {
            if (!SEES[c][a] || !SEES[e][b]) continue;
            const elim = seeBoth(cand, a, b, y, [a, b]);
            if (elim.length) return step('w-wing', 4, { houses: [h], digits: [x, lone(y)], cells: [a, b, c, e], elim });
          }
        }
      }
    }
  }
  return null;
};

/** Single-digit colouring: chains of conjugate pairs, "colour wrap" and "colour trap". */
const colouring: Finder = ({ cand }) => {
  for (let d = 1; d <= 9; d++) {
    const links: number[][] = Array.from({ length: 81 }, () => []);
    for (let h = 0; h < 27; h++) {
      const at = cellsWith(cand, HOUSES[h], d);
      if (at.length === 2) {
        links[at[0]].push(at[1]);
        links[at[1]].push(at[0]);
      }
    }
    const colour = new Int8Array(81).fill(-1);
    for (let s = 0; s < 81; s++) {
      if (colour[s] >= 0 || !links[s].length) continue;
      const groups: [number[], number[]] = [[s], []];
      colour[s] = 0;
      for (const queue = [s]; queue.length; ) {
        const c = queue.shift()!;
        for (const n of links[c]) {
          if (colour[n] < 0) {
            colour[n] = 1 - colour[c];
            groups[colour[n]].push(n);
            queue.push(n);
          }
        }
      }
      for (const k of [0, 1]) {
        const g = groups[k];
        const clash = g.some((a, i) => g.some((b, j) => j > i && SEES[a][b]));
        if (clash) {
          return step('colouring', 4, { digits: [d], cells: [...groups[0], ...groups[1]], chain: groups, variant: 'wrap', elim: g.map((c) => ({ cell: c, mask: bit(d) })) });
        }
      }
      const elim: Step['elim'] = [];
      for (let c = 0; c < 81; c++) {
        if (colour[c] >= 0 || !(cand[c] & bit(d))) continue;
        if (groups[0].some((g) => SEES[c][g]) && groups[1].some((g) => SEES[c][g])) elim.push({ cell: c, mask: bit(d) });
      }
      if (elim.length) return step('colouring', 4, { digits: [d], cells: [...groups[0], ...groups[1]], chain: groups, variant: 'trap', elim });
    }
  }
  return null;
};

/** Easiest first: the order is the grading. */
export const FINDERS: Finder[] = [
  nakedSingle, hiddenSingle, lockedCandidates(false), lockedCandidates(true), nakedSet(2), hiddenSet(2),
  nakedSet(3), hiddenSet(3), fish(2), xyWing, nakedSet(4), hiddenSet(4), fish(3), xyzWing, skyscraper, wWing, colouring,
];
const LEVEL_OF_FINDER = [1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4] as const;

export function findStep(state: State, maxLevel: number): Step | null {
  for (let i = 0; i < FINDERS.length; i++) {
    if (LEVEL_OF_FINDER[i] > maxLevel) break;
    const s = FINDERS[i](state);
    if (s) return s;
  }
  return null;
}
