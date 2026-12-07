// Test hooks for automated driving: window.__tamarin (dev server or ?debug only).
import { bestChain } from '../../sim/bot';
import { REG, newRun, type Action, type NewRunOptions, type RunState } from '../core';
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
    bestChain: (): number[] => (game.run?.b ? (bestChain(game.run, 1500)?.path ?? []) : []),
  };
}
