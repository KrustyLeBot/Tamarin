// Test hooks for automated driving: window.__tamarin (dev server or ?debug only).
import type { UpdateState } from '../platform/bridge';
import type { Profile } from '../meta/types';
import { activeNid } from '../puzzles/nid/game.svelte';
import { puzzleById } from '../puzzles';
import { solve } from '../puzzles/nid/solver';
import { game } from './game.svelte';
import { update } from './update.svelte';

declare global {
  interface Window {
    __tamarin?: unknown;
  }
}

export const debugEnabled: boolean =
  import.meta.env.DEV || (typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug'));

const nidOrThrow = () => {
  const g = activeNid();
  if (!g) throw new Error('No Nid level on screen');
  return g;
};

export function installDebug(): void {
  if (!debugEnabled) return;
  window.__tamarin = {
    get profile(): Profile {
      return game.profile;
    },
    setProfile: (p: Profile) => game.setProfile(p),
    setUpdate: (s: UpdateState) => update.setFake(s),
    setToday: (key: string) => (game.today = key),
    home: () => game.home(),
    openPuzzle: (id: string) => game.openPuzzle(id),
    open: (id: string, difficulty: string, n: number) => game.openGrid(puzzleById(id), difficulty, n),
    openDaily: (id: string) => game.openDaily(puzzleById(id)),
    get session() {
      return game.session;
    },
    nid: {
      get level() {
        return nidOrThrow().level;
      },
      get state() {
        return nidOrThrow().last;
      },
      get animating(): boolean {
        return nidOrThrow().busy;
      },
      /** Plays a turn: a cell index, or -1 to wait. */
      move: (cell: number) => {
        const g = nidOrThrow();
        g.settle();
        if (cell < 0) g.wait();
        else {
          g.tap(cell);
          g.tap(cell);
        }
      },
      solve: () => {
        const g = nidOrThrow();
        const { level, last } = g;
        // Same shortcut as the hint worker: only the fruits par allows, which is far cheaper.
        return solve(level, { ...last, left: Math.min(last.left, Math.max(1, level.par - (level.fruits - last.left))) });
      },
      settle: () => nidOrThrow().settle(),
    },
  };
}
