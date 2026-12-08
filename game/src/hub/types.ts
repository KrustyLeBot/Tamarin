// The contract between the hub (home, progress, daily, settings) and each puzzle. A puzzle is a
// folder in src/puzzles/<id>/ exporting one PuzzleDef; the hub knows nothing else about it.
import type { Component } from 'svelte';

export interface Difficulty {
  id: string;
  /** French, shown on buttons: "Facile". */
  name: string;
}

/** What the hub passes to a puzzle's play component. */
export interface PlayProps {
  /** Identifies the grid: the same seed and difficulty must always give the same puzzle. */
  seed: string;
  difficulty: string;
  /** What `onsave` last stored for this very grid, or null: restore the attempt from it. */
  saved: unknown | null;
  /** Call after every move with a JSON-serialisable snapshot of the attempt (elapsed time included). */
  onsave: (snapshot: unknown) => void;
  /** Call once when the grid is solved. The hub shows the win screen: do not draw one. */
  ondone: (result: PlayResult) => void;
  /** True while the hub covers the puzzle (pause, win screen): stop the clock. */
  paused: boolean;
}

export interface PlayResult {
  /** Milliseconds of play. */
  timeMs: number;
  /** Hints taken. */
  hints: number;
  /** Mistakes flagged, when the puzzle counts them. */
  mistakes: number;
  /** 1 to 3; puzzles without their own rule give 3 without hint or mistake, 2 with up to two, 1 otherwise. */
  stars: number;
}

export interface PuzzleDef {
  id: string;
  /** French display name: "Sudoku". */
  name: string;
  /** One short French line under the name. */
  tagline: string;
  /** Fluent Emoji name in public/art, for the home card. */
  art: string;
  /** Accent colour of the card and the play screen header (CSS colour). */
  color: string;
  /** Easiest first. */
  difficulties: Difficulty[];
  /** The rules, in French: 2 to 4 short sentences shown in "Comment jouer". */
  rules: string[];
  /** Difficulty of the daily grid for a day of the week (0 = Sunday). */
  dailyDifficulty: (weekday: number) => string;
  /** Number of grids in a difficulty; omit when they are generated without end. */
  count?: (difficulty: string) => number;
  Play: Component<PlayProps>;
}

/** Stars for puzzles that grade on help only. */
export const starsFor = (hints: number, mistakes: number): number => (hints + mistakes === 0 ? 3 : hints + mistakes <= 2 ? 2 : 1);

/** Seed of the n-th grid (0-based) of a difficulty, and of the daily grid of a local date (YYYY-MM-DD). */
export const levelSeed = (puzzle: string, difficulty: string, n: number): string => `${puzzle}/${difficulty}/${n}`;
export const dailySeed = (puzzle: string, date: string): string => `${puzzle}/jour/${date}`;
