import type { RunState } from '../core';
import { game } from '../state/game.svelte';

/**
 * The displayed run as long as it still fits the screen. A screen lives on for the length of its
 * fade-out after the run moved on (reward collected, shop left, run cleared): it keeps the last
 * state it could draw instead of reading a field that is gone.
 */
export function useRun(valid: (run: RunState) => boolean): { readonly run: RunState } {
  let last = game.view!;
  return {
    get run() {
      const v = game.view;
      if (v && valid(v)) last = v;
      return last;
    },
  };
}
