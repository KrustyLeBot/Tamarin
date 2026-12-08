import { describe, expect, it } from 'vitest';
import { Game } from '../src/puzzles/sudoku/game';
import { generate } from '../src/puzzles/sudoku/generate';
import { bit } from '../src/puzzles/sudoku/board';

const newGame = (d = 'moyen', n = 0): Game => new Game(generate(`sudoku/${d}/${n}`, d));
const firstEmpty = (g: Game): number => g.vals.findIndex((v) => v === 0);

describe('sudoku game', () => {
  it('flags a wrong digit at once, counts it, and lets it be replaced', () => {
    const g = newGame();
    const c = firstEmpty(g);
    const bad = (g.solution[c] % 9) + 1;
    const r = g.place(c, bad)!;
    expect(r.correct).toBe(false);
    expect(g.isWrong(c)).toBe(true);
    expect(g.mistakes).toBe(1);
    expect(g.place(c, g.solution[c])!.correct).toBe(true);
    expect(g.isWrong(c)).toBe(false);
    expect(g.mistakes).toBe(1);
  });

  it('locks givens and correct digits', () => {
    const g = newGame();
    const given = g.givens.findIndex((v) => v !== 0);
    expect(g.place(given, 1)).toBeNull();
    const c = firstEmpty(g);
    g.place(c, g.solution[c]);
    expect(g.place(c, (g.solution[c] % 9) + 1)).toBeNull();
    expect(g.erase(c)).toBe(false);
  });

  it('removes a placed digit from the notes of its peers, and undo restores them', () => {
    const g = newGame();
    expect(g.autoNotes()).toBe(true);
    const c = firstEmpty(g);
    const d = g.solution[c];
    const peer = g.vals.findIndex((v, i) => v === 0 && i !== c && (i % 9 === c % 9) && (g.notes[i] & bit(d)) !== 0);
    const before = g.notes[peer];
    g.place(c, d);
    expect(g.notes[peer] & bit(d)).toBe(0);
    expect(g.notes[c]).toBe(0);
    g.undo();
    expect(g.notes[peer]).toBe(before);
    expect(g.vals[c]).toBe(0);
  });

  it('toggles notes only on empty cells', () => {
    const g = newGame();
    const c = firstEmpty(g);
    expect(g.toggleNote(c, 4)).toBe(true);
    expect(g.notes[c]).toBe(bit(4));
    expect(g.toggleNote(c, 4)).toBe(true);
    expect(g.notes[c]).toBe(0);
    expect(g.toggleNote(g.givens.findIndex((v) => v !== 0), 4)).toBe(false);
  });

  for (const d of ['facile', 'moyen', 'difficile', 'expert']) {
    it(`${d}: following the hints alone solves the grid without error`, () => {
      for (let n = 0; n < 4; n++) {
        const g = newGame(d, n);
        let guard = 0;
        while (!g.solved() && guard++ < 600) {
          const h = g.hint();
          expect(h.kind).toBe('step');
          expect(h.text.length).toBeGreaterThan(10);
          g.applyHint(h);
        }
        expect(g.solved()).toBe(true);
        expect(g.mistakes).toBe(0);
      }
    }, 60_000);
  }

  it('a hint is counted once however many times it is asked, and an error is pointed out first', () => {
    const g = newGame();
    const h1 = g.hint();
    g.hint();
    expect(g.hints).toBe(1);
    expect(h1.cells.length).toBeGreaterThan(0);
    const c = g.vals.findIndex((v, i) => v === 0 && h1.target !== i);
    g.place(c, (g.solution[c] % 9) + 1);
    const h2 = g.hint();
    expect(h2.kind).toBe('error');
    expect(h2.target).toBe(c);
    g.applyHint(h2);
    expect(g.vals[c]).toBe(0);
  });

  it('round-trips through a JSON snapshot, history included', () => {
    const g = newGame('difficile', 2);
    g.autoNotes();
    for (let i = 0; i < 6; i++) g.applyHint(g.hint());
    const c = firstEmpty(g);
    g.place(c, (g.solution[c] % 9) + 1);
    g.toggleNote(g.vals.findIndex((v, i) => v === 0 && i !== c), 3);
    const snap = JSON.parse(JSON.stringify(g.snapshot(12345)));
    const r = Game.restore(snap)!;
    expect(r.vals).toEqual(g.vals);
    expect(r.notes).toEqual(g.notes);
    expect(r.elim).toEqual(g.elim);
    expect(r.hist).toEqual(g.hist);
    expect([r.hints, r.mistakes]).toEqual([g.hints, g.mistakes]);
    expect(snap.elapsed).toBe(12345);
    while (g.undo()) r.undo();
    expect(r.vals).toEqual(g.vals);
    expect(r.notes).toEqual(g.notes);
    expect(r.vals).toEqual(Int8Array.from(g.givens));
  });

  it('refuses a malformed snapshot', () => {
    expect(Game.restore(null)).toBeNull();
    expect(Game.restore({ v: 1, givens: 'x' })).toBeNull();
  });
});
