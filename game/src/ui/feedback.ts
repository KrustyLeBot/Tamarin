import type { Haptic } from '../platform/bridge';
import { haptic } from '../platform/bridge';
import { game } from '../state/game.svelte';

export function buzz(kind: Haptic): void {
  if (game.settings.haptics) haptic(kind);
}

export const reducedMotion = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
