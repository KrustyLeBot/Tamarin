// The attempt itself, without any UI: placing, notes, undo, hints, snapshots. Mistakes are judged against the solution.
import { HOUSES, PEERS, bit, housesOf } from './board';
import { applyStep, stateOf } from './logic';
import { findStep, type Step } from './techniques';
import { explain, fr } from './explain';
import type { Puzzle } from './generate';

export interface Hint {
  kind: 'error' | 'step' | 'reveal';
  text: string;
  /** Cells that form the pattern, outlined on the board. */
  cells: number[];
  /** Houses the pattern lives in, tinted on the board. */
  houses: number[];
  /** The cell the hint fills or erases, when there is one. */
  target: number | null;
  step: Step | null;
  /** Candidates the solver reasoned on, to show inside the pattern cells. */
  cand: number[];
  key: string;
}

export interface Snapshot {
  v: 1;
  givens: string;
  solution: string;
  vals: string;
  notes: number[];
  elim: number[];
  /** Undo history, newest last; each move is a flat list of [cell, vals, notes, elim] it overwrote. */
  hist: number[][];
  hints: number;
  mistakes: number;
  elapsed: number;
  lastHint: string;
}

export interface PlaceResult {
  correct: boolean;
  /** Houses that just became complete and correct. */
  completed: number[];
  solved: boolean;
}

const str = (a: ArrayLike<number>): string => Array.from(a, (n) => String(n)).join('');
const digitsFrom = (s: string): number[] => Array.from(s, (ch) => Number(ch));

export class Game {
  readonly givens: Int8Array;
  readonly solution: Int8Array;
  vals: Int8Array;
  notes = new Uint16Array(81);
  /** Candidates removed for good by applied hints; they stay true as the board fills. */
  elim = new Uint16Array(81);
  hist: number[][] = [];
  hints = 0;
  mistakes = 0;
  lastHint = '';
  private rec: number[] | null = null;

  constructor(puzzle: Pick<Puzzle, 'givens' | 'solution'>) {
    this.givens = Int8Array.from(puzzle.givens);
    this.solution = Int8Array.from(puzzle.solution);
    this.vals = Int8Array.from(puzzle.givens);
  }

  static restore(s: unknown): Game | null {
    const o = s as Partial<Snapshot> | null;
    if (!o || o.v !== 1 || typeof o.givens !== 'string' || typeof o.solution !== 'string' || typeof o.vals !== 'string') return null;
    if (o.givens.length !== 81 || o.solution.length !== 81 || o.vals.length !== 81) return null;
    if (!Array.isArray(o.notes) || o.notes.length !== 81 || !Array.isArray(o.elim) || o.elim.length !== 81 || !Array.isArray(o.hist)) return null;
    const g = new Game({ givens: digitsFrom(o.givens), solution: digitsFrom(o.solution) });
    g.vals = Int8Array.from(digitsFrom(o.vals));
    g.notes = Uint16Array.from(o.notes);
    g.elim = Uint16Array.from(o.elim);
    g.hist = o.hist.map((m) => [...m]);
    g.hints = o.hints ?? 0;
    g.mistakes = o.mistakes ?? 0;
    g.lastHint = o.lastHint ?? '';
    return g;
  }

  snapshot(elapsed: number): Snapshot {
    return {
      v: 1, givens: str(this.givens), solution: str(this.solution), vals: str(this.vals),
      notes: Array.from(this.notes), elim: Array.from(this.elim), hist: this.hist.map((m) => [...m]),
      hints: this.hints, mistakes: this.mistakes, elapsed, lastHint: this.lastHint,
    };
  }

  isGiven = (c: number): boolean => this.givens[c] !== 0;
  isWrong = (c: number): boolean => this.vals[c] !== 0 && this.vals[c] !== this.solution[c];
  /** Empty or wrong, and not a given: correct digits are locked. */
  editable = (c: number): boolean => !this.isGiven(c) && (this.vals[c] === 0 || this.isWrong(c));
  solved(): boolean {
    return this.vals.every((v, i) => v === this.solution[i]);
  }
  /** How many 9 of this digit are still to place. */
  remaining(d: number): number {
    let n = 0;
    for (let i = 0; i < 81; i++) if (this.vals[i] === d && this.solution[i] === d) n++;
    return 9 - n;
  }
  firstWrong(): number {
    for (let i = 0; i < 81; i++) if (this.isWrong(i)) return i;
    return -1;
  }
  canUndo = (): boolean => this.hist.length > 0;

  private begin(): void {
    this.rec = [];
  }
  private touch(c: number): void {
    const r = this.rec!;
    for (let i = 0; i < r.length; i += 4) if (r[i] === c) return;
    r.push(c, this.vals[c], this.notes[c], this.elim[c]);
  }
  private commit(): boolean {
    const r = this.rec!;
    this.rec = null;
    if (!r.length) return false;
    this.hist.push(r);
    return true;
  }

  place(c: number, d: number): PlaceResult | null {
    if (!this.editable(c) || this.vals[c] === d) return null;
    this.begin();
    this.touch(c);
    this.vals[c] = d;
    this.notes[c] = 0;
    const correct = d === this.solution[c];
    if (correct) {
      for (const p of PEERS[c]) {
        if (this.notes[p] & bit(d)) {
          this.touch(p);
          this.notes[p] &= ~bit(d);
        }
      }
    } else this.mistakes++;
    this.commit();
    const completed = correct ? housesOf(c).filter((h) => HOUSES[h].every((x) => this.vals[x] === this.solution[x])) : [];
    return { correct, completed, solved: this.solved() };
  }

  toggleNote(c: number, d: number): boolean {
    if (this.isGiven(c) || this.vals[c] !== 0) return false;
    this.begin();
    this.touch(c);
    this.notes[c] ^= bit(d);
    return this.commit();
  }

  erase(c: number): boolean {
    if (this.isGiven(c)) return false;
    if (this.vals[c] !== 0 && !this.isWrong(c)) return false;
    if (this.vals[c] === 0 && this.notes[c] === 0) return false;
    this.begin();
    this.touch(c);
    this.vals[c] = 0;
    this.notes[c] = 0;
    return this.commit();
  }

  /** Candidates of every empty cell from the correct digits, minus what hints removed. */
  candidates(): Uint16Array {
    const known = this.vals.map((v, i) => (v === this.solution[i] ? v : 0));
    return stateOf(known, this.elim).cand;
  }

  autoNotes(): boolean {
    const cand = this.candidates();
    this.begin();
    for (let c = 0; c < 81; c++) {
      if (this.vals[c] === 0 && this.notes[c] !== cand[c]) {
        this.touch(c);
        this.notes[c] = cand[c];
      }
    }
    return this.commit();
  }

  undo(): boolean {
    const m = this.hist.pop();
    if (!m) return false;
    for (let i = 0; i < m.length; i += 4) {
      this.vals[m[i]] = m[i + 1];
      this.notes[m[i]] = m[i + 2];
      this.elim[m[i]] = m[i + 3];
    }
    return true;
  }

  /** The next logical step from the current board; counts as one hint the first time it is asked. */
  hint(): Hint {
    const wrong = this.firstWrong();
    let h: Hint;
    if (wrong >= 0) {
      h = { kind: 'error', text: fr(`Le ${this.vals[wrong]} placé ici est faux : on l'efface.`), cells: [wrong], houses: [], target: wrong, step: null, cand: [], key: `e${wrong}` };
    } else {
      const state = stateOf(this.vals, this.elim);
      const step = findStep(state, 4);
      if (step) {
        h = {
          kind: 'step', text: explain(step), cells: step.cells, houses: step.houses, target: step.place?.cell ?? null,
          step, cand: Array.from(state.cand), key: `${step.tech}:${step.cells.join(',')}:${step.digits.join(',')}`,
        };
      } else {
        const target = this.vals.findIndex((v, i) => v === 0 && this.solution[i] > 0);
        h = {
          kind: 'reveal', text: fr(`Aucune technique connue ne mène plus loin : ici, c'est un ${this.solution[target]}.`),
          cells: [target], houses: [], target, step: null, cand: Array.from(state.cand), key: `r${target}`,
        };
      }
    }
    if (h.key !== this.lastHint) {
      this.hints++;
      this.lastHint = h.key;
    }
    return h;
  }

  /** Do what the hint described. Returns the placement result when a digit went in. */
  applyHint(h: Hint): PlaceResult | null {
    if (h.kind === 'error') {
      this.erase(h.target!);
      return null;
    }
    if (h.kind === 'reveal' || h.step!.place) {
      const cell = h.target!;
      return this.place(cell, h.step ? h.step.place!.digit : this.solution[cell]);
    }
    const step = h.step!;
    const state = stateOf(this.vals, this.elim);
    applyStep(state, step);
    this.begin();
    for (const c of new Set([...step.cells, ...step.elim.map((e) => e.cell)])) {
      if (this.vals[c] !== 0) continue;
      this.touch(c);
      // Show the pattern: cells without notes get their candidates so the removal is visible.
      if (this.notes[c] === 0) this.notes[c] = state.cand[c];
    }
    for (const e of step.elim) {
      this.touch(e.cell);
      this.notes[e.cell] &= ~e.mask;
      this.elim[e.cell] |= e.mask;
    }
    this.commit();
    return null;
  }
}

