// The daily grids: one per puzzle and local date, the first result of each is final, and a day counts
// for the streak once at least one of them is solved. Day arithmetic goes through UTC on YYYY-MM-DD keys,
// so DST and the user's zone never shift a day.
import type { Profile, SolveRecord } from './types';

const KEY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

const pad = (n: number, width: number): string => String(n).padStart(width, '0');

/** Local date of `date` as YYYY-MM-DD. */
export function localDateKey(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
}

function keyToUtc(key: string): number {
  if (!KEY.test(key)) throw new Error(`Invalid date key: ${key}`);
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export const addDays = (key: string, days: number): string => {
  const d = new Date(keyToUtc(key) + days * DAY_MS);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1, 2)}-${pad(d.getUTCDate(), 2)}`;
};

/** Whole days from `from` to `to`. */
export const daysBetween = (from: string, to: string): number => Math.round((keyToUtc(to) - keyToUtc(from)) / DAY_MS);

/** Day of the week of a date key, 0 = Sunday. */
export const weekdayOf = (key: string): number => new Date(keyToUtc(key)).getUTCDay();

/** Index of the day's grid in a pool of `length` grids, counted from 2026-01-01. */
export function dailyIndex(key: string, length: number): number {
  return (((daysBetween('2026-01-01', key) % length) + length) % length);
}

const played = (history: Profile['daily']['history'], key: string): boolean => Object.keys(history[key] ?? {}).length > 0;

/** Consecutive days with a solved daily grid, ending at `key` (0 when `key` itself has none). */
export function streakEnding(history: Profile['daily']['history'], key: string): number {
  let n = 0;
  for (let k = key; played(history, k); k = addDays(k, -1)) n++;
  return n;
}

/** The streak as shown today: it only breaks once a whole day has been missed. */
export function currentStreak(profile: Profile, today: string): number {
  return streakEnding(profile.daily.history, played(profile.daily.history, today) ? today : addDays(today, -1));
}

export const dailyResult = (profile: Profile, key: string, puzzle: string): SolveRecord | null => profile.daily.history[key]?.[puzzle] ?? null;

/** Records a solved daily grid; false when that puzzle's grid of the day already has its result. */
export function recordDaily(profile: Profile, key: string, puzzle: string, rec: SolveRecord): boolean {
  const daily = profile.daily;
  if (daily.history[key]?.[puzzle]) return false;
  daily.history[key] = { ...daily.history[key], [puzzle]: rec };
  const latest = Object.keys(daily.history).reduce((a, b) => (a > b ? a : b));
  daily.streak = streakEnding(daily.history, latest);
  daily.bestStreak = Math.max(daily.bestStreak, daily.streak);
  return true;
}
