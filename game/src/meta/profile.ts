// The profile file: defaults, tolerant loading (never overwrites what it cannot read), migrations.
import { loadData, saveData } from '../platform/bridge';
import type { Profile, Settings, SolveRecord } from './types';

export const PROFILE_VERSION = 3;

const KEY = 'profile';
const CORRUPT_KEY = 'profile-corrupt';

export function defaultProfile(): Profile {
  return {
    v: PROFILE_VERSION,
    settings: { sound: true, music: true, haptics: true, fast: false },
    progress: {},
    saves: {},
    daily: { history: {}, streak: 0, bestStreak: 0 },
  };
}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);

function settingsOf(raw: unknown): Settings {
  const out = defaultProfile().settings;
  if (!isObj(raw)) return out;
  for (const k of Object.keys(out) as (keyof Settings)[]) if (typeof raw[k] === 'boolean') out[k] = raw[k];
  return out;
}

const isRecord = (x: unknown): x is SolveRecord =>
  isObj(x) && typeof x.stars === 'number' && Number.isFinite(x.stars) && typeof x.timeMs === 'number' && Number.isFinite(x.timeMs);

/** Keeps what the code reading the profile can rely on; entries of the wrong shape are dropped. */
function sanitize(raw: Obj): Profile {
  const p = defaultProfile();
  p.settings = settingsOf(raw.settings);
  if (isObj(raw.progress)) {
    for (const [puzzle, byDiff] of Object.entries(raw.progress)) {
      if (!isObj(byDiff)) continue;
      for (const [diff, entry] of Object.entries(byDiff)) {
        if (!isObj(entry) || !isObj(entry.solved)) continue;
        const solved: Record<number, SolveRecord> = {};
        for (const [n, rec] of Object.entries(entry.solved)) if (/^\d+$/.test(n) && isRecord(rec)) solved[Number(n)] = rec;
        ((p.progress[puzzle] ??= {})[diff] = { solved });
      }
    }
  }
  if (isObj(raw.saves)) p.saves = { ...raw.saves };
  if (isObj(raw.daily)) {
    const d = raw.daily;
    if (isObj(d.history)) {
      for (const [date, byPuzzle] of Object.entries(d.history)) {
        if (!isObj(byPuzzle)) continue;
        const entries = Object.entries(byPuzzle).filter((e): e is [string, SolveRecord] => isRecord(e[1]));
        if (entries.length) p.daily.history[date] = Object.fromEntries(entries);
      }
    }
    if (typeof d.streak === 'number') p.daily.streak = d.streak;
    if (typeof d.bestStreak === 'number') p.daily.bestStreak = d.bestStreak;
  }
  return p;
}

/** Versions before 3 were another game: only the settings carry over. */
export function migrateProfile(raw: Obj): Obj {
  return (raw.v as number) < PROFILE_VERSION ? { v: PROFILE_VERSION, settings: raw.settings } : raw;
}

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
  return { profile: sanitize(migrateProfile(parsed)), error: null };
}

export function saveProfile(profile: Profile): void {
  saveData(KEY, JSON.stringify(profile));
}
