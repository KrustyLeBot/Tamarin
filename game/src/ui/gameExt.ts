// The store API a colleague is adding (profile, settings, tutorial flag, run lifecycle, last summary).
// Screens read it through this view so they work before and after it lands: every member is optional.
import type { RunMode, TroupeId } from '../core';
import type { Profile, RunSummary } from '../meta/types';
import { game } from '../state/game.svelte';

interface GameExt {
  profile?: Profile | null;
  lastSummary?: RunSummary | null;
  markTutorialDone?: () => void;
  abandonRun?: () => void;
  startRun?: (opts: { mode: RunMode; troupe: TroupeId; altitude: number; seed?: string }) => void;
}

export const ext = game as unknown as GameExt;

/** Starts a fresh expedition with the troupe and altitude of the one that just ended. */
export function restartLike(run: { mode: RunMode; troupe: TroupeId; altitude: number }): void {
  const opts = { mode: run.mode === 'daily' ? ('normal' as const) : run.mode, troupe: run.troupe, altitude: run.altitude };
  if (ext.startRun) ext.startRun(opts);
  else game.newGame(opts);
}

export function leaveRun(): void {
  if (ext.abandonRun) ext.abandonRun();
  else game.clearRun();
}
