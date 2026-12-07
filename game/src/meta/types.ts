// Everything that outlives a run: settings, unlocks, statistics, the daily challenge.
import type { BossId, GameEvent, RunMode, RunState, TotemId, TroupeId } from '../core/types';

export interface Settings {
  sound: boolean;
  music: boolean;
  haptics: boolean;
  /** Scoring animations play twice as fast. */
  fast: boolean;
}

export interface RunSummary {
  /** ISO timestamp of the end of the run. */
  date: string;
  mode: RunMode;
  seed: string;
  troupe: TroupeId;
  altitude: number;
  won: boolean;
  etage: number;
  branch: number;
  bestChain: number;
  longestChain: number;
  totalScore: number;
  totems: TotemId[];
  /** Predator or branch that ended the run. */
  killer: BossId | null;
}

export interface DailyEntry {
  won: boolean;
  etage: number;
  branch: number;
  bestChain: number;
}

export interface Profile {
  v: number;
  settings: Settings;
  /** Achievement ids earned. */
  achievements: string[];
  /** Content ids met at least once (totems, predators, items, mods): the collection shows the rest as silhouettes. */
  seen: string[];
  stats: {
    runs: number;
    wins: number;
    bestChain: number;
    longestChain: number;
    highestEtage: number;
    chains: number;
    noixEarned: number;
    bossesBeaten: number;
    /** Highest altitude won with each troupe, -1 when none. */
    troupeWins: Record<TroupeId, number>;
    kindCounts: Record<string, number>;
  };
  daily: {
    /** Keyed by local date, YYYY-MM-DD. */
    history: Record<string, DailyEntry>;
    streak: number;
    bestStreak: number;
  };
  /** Most recent first, capped. */
  history: RunSummary[];
  tutorialDone: boolean;
}

/** What an achievement looks at: the profile after an action, the run, and what just happened. */
export interface AchievementCheck {
  profile: Profile;
  run: RunState | null;
  events: GameEvent[];
  /** Set on the action that ends the run. */
  ended: 'won' | 'lost' | null;
}

export interface AchievementDef {
  id: string;
  name: string;
  /** French, tells how to earn it. */
  desc: string;
  art: string;
  /** Hidden until earned. */
  secret?: boolean;
  test(check: AchievementCheck): boolean;
}
