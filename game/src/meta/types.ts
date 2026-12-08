// Everything that outlives a session: settings, best results per grid, attempts in progress, the daily streak.

export interface Settings {
  sound: boolean;
  music: boolean;
  haptics: boolean;
  /** Game animations play twice as fast. */
  fast: boolean;
}

export interface SolveRecord {
  /** 1 to 3. */
  stars: number;
  timeMs: number;
}

export interface Profile {
  v: number;
  settings: Settings;
  /** Best result of each solved grid, by puzzle, difficulty and 0-based grid number. */
  progress: Record<string, Record<string, { solved: Record<number, SolveRecord> }>>;
  /** Attempts in progress by seed, oldest first, capped. */
  saves: Record<string, unknown>;
  daily: {
    /** First result of each puzzle's daily grid, by local date (YYYY-MM-DD). */
    history: Record<string, Record<string, SolveRecord>>;
    streak: number;
    bestStreak: number;
  };
}
