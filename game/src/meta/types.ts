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
  bestFeast: number;
  /** Most eaters in one festin. */
  mostEaters: number;
  fruitsEaten: number;
  totalScore: number;
  totems: TotemId[];
  /** Predator or branch that ended the run. */
  killer: BossId | null;
}

/** Branch is 0-based like `RunState.branch`; étage is the one reached (the last cleared one for a win). */
export interface DailyEntry {
  won: boolean;
  etage: number;
  branch: number;
  bestFeast: number;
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
    bestFeast: number;
    /** Most eaters in one festin. */
    mostEaters: number;
    highestEtage: number;
    /** Days with at least one fruit eaten. */
    feasts: number;
    /** Fruits eaten by the tamarins. */
    fruitsEaten: number;
    noixEarned: number;
    bossesBeaten: number;
    /** Highest altitude won with each troupe; a missing key means none. */
    troupeWins: Record<TroupeId, number>;
    /** Fruits eaten, per kind. */
    kindCounts: Record<string, number>;
    /** Tamarins frozen by hunters. */
    scares: number;
    /** Balancers used. */
    tosses: number;
    /** Objets used. */
    itemsUsed: number;
    /** Totems bought on the shelf (not picked from a pack). */
    totemsBought: number;
    /** Totems sold. */
    totemsSold: number;
    /** Noix spent in shops (purchases and rerolls). */
    noixSpent: number;
    /** Shop rerolls, free ones included. */
    rerolls: number;
    /** Packs bought and opened. */
    packsOpened: number;
    /** Branches cleared, predators included. */
    branchesWon: number;
    /** Highest étage reached in endless mode, 0 when never. */
    endlessEtage: number;
    /** Daily climbs finished. */
    dailyPlayed: number;
    /** Daily climbs won. */
    dailyWon: number;
    /** Finished expeditions per troupe. */
    troupeRuns: Record<TroupeId, number>;
    /** Wins per troupe, indexed by altitude. */
    altitudeWins: Record<TroupeId, number[]>;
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
