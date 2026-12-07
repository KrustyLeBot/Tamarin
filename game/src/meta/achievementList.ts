// Where record.ts reads the achievements from; tests swap in stubs.
import { ACHIEVEMENTS } from '../content/achievements';
import type { AchievementDef } from './types';

let override: readonly AchievementDef[] | null = null;

export const achievementDefs = (): readonly AchievementDef[] => override ?? ACHIEVEMENTS;

export function setAchievementDefs(defs: readonly AchievementDef[] | null): void {
  override = defs;
}
