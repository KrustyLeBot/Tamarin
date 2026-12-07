// Test hooks for automated driving: window.__tamarin (dev server or ?debug only).
import { REG, newRun, previewDay, type Action, type NewRunOptions, type RunState } from '../core';
import type { UpdateState } from '../platform/bridge';
import type { Profile } from '../meta/types';
import { game } from './game.svelte';
import { update } from './update.svelte';

declare global {
  interface Window {
    __tamarin?: unknown;
  }
}

export const debugEnabled: boolean =
  import.meta.env.DEV || (typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug'));

/** One-day search: the placement with the best nectar today (ties: more eaters, then the first found). */
function bestPlace(run: RunState | null): { hand: number; cell: number } | null {
  const b = run?.b;
  if (!run || !b || run.phase !== 'branch') return null;
  let best: { hand: number; cell: number; score: number; eaters: number } | null = null;
  for (let hand = 0; hand < b.hand.length; hand++) {
    for (let cell = 0; cell < b.fruits.length; cell++) {
      const p = previewDay(run, hand, cell);
      if (!p) continue;
      if (!best || p.score > best.score || (p.score === best.score && p.eaters > best.eaters)) best = { hand, cell, score: p.score, eaters: p.eaters };
    }
  }
  return best ? { hand: best.hand, cell: best.cell } : null;
}

export function installDebug(): void {
  if (!debugEnabled) return;
  window.__tamarin = {
    get run(): RunState | null {
      return game.run;
    },
    get view(): RunState | null {
      return game.view;
    },
    get animating(): boolean {
      return game.anim !== null;
    },
    dispatch: (action: Action) => game.dispatch(action),
    newRun: (opts: Partial<NewRunOptions> = {}) => game.newGame(opts),
    makeRun: (opts: NewRunOptions) => newRun(opts),
    setRun: (run: RunState) => game.setRun(run),
    settle: () => game.settle(),
    get profile(): Profile {
      return game.profile;
    },
    setProfile: (p: Profile) => game.setProfile(p),
    setUpdate: (s: UpdateState) => update.setFake(s),
    contentIds: () => ({
      totems: [...REG.totems.keys()],
      bosses: [...REG.bosses.keys()],
      items: [...REG.items.keys()],
      mods: [...REG.mods.keys()],
    }),
    openHome: (s: typeof game.homeScreen) => (game.homeScreen = s),
    bestPlace: (): { hand: number; cell: number } | null => bestPlace(game.run),
  };
}
