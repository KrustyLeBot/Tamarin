// The profile file: defaults, tolerant loading (never overwrites what it cannot read), migrations, unlocks.
import { REG } from '../core/registry';
import type { TroupeId } from '../core/types';
import { loadData, saveData } from '../platform/bridge';
import type { DailyEntry, Profile } from './types';

export const PROFILE_VERSION = 2;

const KEY = 'profile';
const CORRUPT_KEY = 'profile-corrupt';

export function defaultProfile(): Profile {
  return {
    v: PROFILE_VERSION,
    settings: { sound: true, music: true, haptics: true, fast: false },
    achievements: [],
    seen: [],
    stats: {
      runs: 0,
      wins: 0,
      bestFeast: 0,
      mostEaters: 0,
      highestEtage: 0,
      feasts: 0,
      fruitsEaten: 0,
      noixEarned: 0,
      bossesBeaten: 0,
      troupeWins: {},
      kindCounts: {},
      scares: 0,
      tosses: 0,
      itemsUsed: 0,
      totemsBought: 0,
      totemsSold: 0,
      noixSpent: 0,
      rerolls: 0,
      packsOpened: 0,
      branchesWon: 0,
      endlessEtage: 0,
      dailyPlayed: 0,
      dailyWon: 0,
      troupeRuns: {},
      altitudeWins: {},
    },
    daily: { history: {}, streak: 0, bestStreak: 0 },
    history: [],
    tutorialDone: false,
  };
}

// ---------------------------------------------------------------- migrations

type Obj = Record<string, unknown>;

const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);

type Migrations = Record<number, (raw: Record<string, unknown>) => Record<string, unknown>>;

/**
 * `MIGRATIONS[n]` upgrades a version-n profile to n + 1.
 * 1 → 2: the chain-on-a-grid core became the festin core. Progress (runs, wins, achievements, collection,
 * settings, daily calendar, troupe and altitude wins) stays; records and counters that only meant something
 * for chains start again from zero.
 */
const MIGRATIONS: Migrations = {
  1: (raw) => {
    const stats = isObj(raw.stats) ? { ...raw.stats } : {};
    for (const key of ['bestChain', 'longestChain', 'chains']) delete stats[key];
    stats.bestFeast = 0;
    stats.mostEaters = 0;
    stats.feasts = 0;
    stats.fruitsEaten = 0;
    stats.kindCounts = {};
    const history = Array.isArray(raw.history)
      ? raw.history.filter(isObj).map((h) => {
          const { bestChain: _b, longestChain: _l, ...rest } = h;
          return { ...rest, bestFeast: 0, mostEaters: 0, fruitsEaten: 0 };
        })
      : [];
    const daily = isObj(raw.daily) ? { ...raw.daily } : {};
    if (isObj(daily.history)) {
      daily.history = Object.fromEntries(
        Object.entries(daily.history).map(([key, e]) => {
          if (!isObj(e)) return [key, e];
          const { bestChain: _b, ...rest } = e;
          return [key, { ...rest, bestFeast: 0 }];
        }),
      );
    }
    return { ...raw, stats, history, daily };
  },
};

/** Runs the steps from the file's version up to `target` (parameters exist so tests can exercise the scaffold). */
export function migrateProfile(raw: Record<string, unknown>, steps: Migrations = MIGRATIONS, target = PROFILE_VERSION): Record<string, unknown> {
  let data = raw;
  for (let v = raw.v as number; v < target; v++) {
    const step = steps[v];
    if (!step) throw new Error(`Aucune migration du profil v${v}`);
    data = { ...step(data), v: v + 1 };
  }
  return data;
}

// ---------------------------------------------------------------- merging

/** Defaults fill what is missing or of the wrong type; keys the defaults do not know are kept as they are. */
function merge<T>(def: T, raw: unknown): T {
  if (Array.isArray(def)) return (Array.isArray(raw) ? raw : def) as T;
  if (isObj(def)) {
    if (!isObj(raw)) return def;
    const out: Obj = { ...raw };
    for (const key of Object.keys(def)) out[key] = merge(def[key], raw[key]);
    return out as T;
  }
  if (typeof def === 'number') return (typeof raw === 'number' && Number.isFinite(raw) ? raw : def) as T;
  return (typeof raw === typeof def ? raw : def) as T;
}

const stringList = (x: unknown[]): string[] => [...new Set(x.filter((s): s is string => typeof s === 'string'))];

function numberRecord(rec: Record<string, unknown>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(rec)) if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
  return out;
}

function validDailyEntry(e: unknown): e is DailyEntry {
  return isObj(e) && typeof e.won === 'boolean' && typeof e.etage === 'number' && typeof e.branch === 'number' && typeof e.bestFeast === 'number';
}

/** Drops the entries that would break the code reading them; everything else stays. */
function sanitize(p: Profile): Profile {
  p.achievements = stringList(p.achievements);
  p.seen = stringList(p.seen);
  p.history = p.history.filter(isObj) as unknown as Profile['history'];
  const s = p.stats;
  s.troupeWins = numberRecord(s.troupeWins);
  s.kindCounts = numberRecord(s.kindCounts);
  s.troupeRuns = numberRecord(s.troupeRuns);
  const wins: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(s.altitudeWins ?? {})) {
    if (Array.isArray(v)) wins[k] = v.map((n) => (typeof n === 'number' && Number.isFinite(n) ? n : 0));
  }
  s.altitudeWins = wins;
  const history: Record<string, DailyEntry> = {};
  for (const [k, e] of Object.entries(p.daily.history)) if (validDailyEntry(e)) history[k] = e;
  p.daily.history = history;
  return p;
}

// ---------------------------------------------------------------- load / save

function unreadable(raw: string, error: string): { profile: Profile; error: string } {
  // Keep the first unreadable copy: the next save replaces `profile` with the fresh default.
  if (loadData(CORRUPT_KEY) === null) saveData(CORRUPT_KEY, raw);
  return { profile: defaultProfile(), error };
}

export function loadProfile(): { profile: Profile; error: string | null } {
  const text = loadData(KEY);
  if (text === null || text === '') return { profile: defaultProfile(), error: null };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return unreadable(text, 'Le profil enregistré est illisible : une copie a été mise de côté et la progression repart de zéro.');
  }
  if (!isObj(parsed) || !Number.isInteger(parsed.v) || (parsed.v as number) < 1) {
    return unreadable(text, 'Le profil enregistré n’a pas le bon format : une copie a été mise de côté et la progression repart de zéro.');
  }
  if ((parsed.v as number) > PROFILE_VERSION) {
    return unreadable(text, 'Le profil enregistré vient d’une version plus récente du jeu : une copie a été mise de côté et la progression repart de zéro.');
  }
  const migrated = migrateProfile(parsed);
  return { profile: sanitize(merge(defaultProfile(), migrated)), error: null };
}

export function saveProfile(profile: Profile): void {
  saveData(KEY, JSON.stringify(profile));
}

// ---------------------------------------------------------------- unlocks

const earned = (profile: Profile, achievement: string | undefined): boolean => !achievement || profile.achievements.includes(achievement);

/** Ids of every registered content whose unlock achievement is not earned: `NewRunOptions.locked`. */
export function lockedIds(profile: Profile): string[] {
  const out: string[] = [];
  for (const map of [REG.totems, REG.troupes, REG.bosses, REG.items, REG.upgrades] as Map<string, { id: string; unlock?: string }>[]) {
    for (const def of map.values()) if (!earned(profile, def.unlock)) out.push(def.id);
  }
  return out;
}

export function troupeUnlocked(profile: Profile, id: TroupeId): boolean {
  const def = REG.troupes.get(id);
  return !!def && earned(profile, def.unlock);
}

/** Highest altitude selectable with a troupe: the one after the best won, 0 when never won. */
export function maxAltitude(profile: Profile, troupeId: TroupeId): number {
  const won = profile.stats.troupeWins[troupeId] ?? -1;
  return Math.max(0, Math.min(won + 1, REG.altitudes.length));
}
