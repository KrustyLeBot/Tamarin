// The daily climb: one seed per local calendar day, one attempt, a streak of consecutive days.
// All day arithmetic works on YYYY-MM-DD keys through UTC, so DST and the user's zone never shift a day.
import { REG } from '../core/registry';
import { hashSeed, makeRng, randInt, stream } from '../core/rng';
import type { TroupeId } from '../core/types';
import type { DailyEntry, Profile } from './types';

const KEY = /^\d{4}-\d{2}-\d{2}$/;
const SEED_PREFIX = 'daily-';
const MAX_DAILY_ALTITUDE = 3;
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

function utcToKey(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1, 2)}-${pad(d.getUTCDate(), 2)}`;
}

export const addDays = (key: string, days: number): string => utcToKey(keyToUtc(key) + days * DAY_MS);

export const dailySeed = (key: string): string => `${SEED_PREFIX}${key}`;

/** The date key a daily seed was made for, null for any other seed. */
export function dailyKeyOfSeed(seed: string): string | null {
  if (!seed.startsWith(SEED_PREFIX)) return null;
  const key = seed.slice(SEED_PREFIX.length);
  return KEY.test(key) ? key : null;
}

/** Troupe and altitude of the day: drawn from the seed among every registered troupe (locked ones too). */
export function dailySetup(key: string): { seed: string; troupe: TroupeId; altitude: number } {
  const seed = dailySeed(key);
  const rand = stream(makeRng(seed), 'misc');
  // Sorted so that reordering the content files does not change the draw.
  const troupes = [...REG.troupes.keys()].sort();
  if (troupes.length === 0) throw new Error('No troupe registered');
  const troupe = troupes[randInt(rand, troupes.length)];
  const altitude = randInt(rand, Math.min(MAX_DAILY_ALTITUDE, REG.altitudes.length) + 1);
  return { seed, troupe, altitude };
}

/** Consecutive played days ending at `key` (0 when `key` itself was not played). */
export function streakEnding(history: Record<string, DailyEntry>, key: string): number {
  let n = 0;
  for (let k = key; history[k]; k = addDays(k, -1)) n++;
  return n;
}

export const canPlayDaily = (profile: Profile, today: Date): boolean => !profile.daily.history[localDateKey(today)];

export function dailyStatus(
  profile: Profile,
  today: Date,
): { key: string; played: boolean; entry: DailyEntry | null; streak: number } {
  const key = localDateKey(today);
  const entry = profile.daily.history[key] ?? null;
  // A streak only breaks once a whole day has been missed: yesterday still counts until today is played.
  const streak = streakEnding(profile.daily.history, entry ? key : addDays(key, -1));
  return { key, played: entry !== null, entry, streak };
}

/** Records a finished daily climb; the first result of a day is final. */
export function recordDaily(profile: Profile, key: string, entry: DailyEntry): boolean {
  const daily = profile.daily;
  if (daily.history[key]) return false;
  daily.history[key] = entry;
  const latest = Object.keys(daily.history).reduce((a, b) => (a > b ? a : b));
  daily.streak = streakEnding(daily.history, latest);
  daily.bestStreak = Math.max(daily.bestStreak, daily.streak);
  return true;
}
