import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, currentStreak, dailyIndex, dailyResult, localDateKey, recordDaily, weekdayOf } from '../src/meta/daily';
import { defaultProfile, loadProfile, migrateProfile, PROFILE_VERSION, saveProfile } from '../src/meta/profile';
import { dropSave, isUnlocked, MAX_SAVES, nextGrid, putSave, recordSolve, solvedCount, solveOf, visibleCount } from '../src/meta/progress';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  } as Storage;
});

describe('profile', () => {
  it('starts from defaults when nothing is stored', () => {
    expect(loadProfile()).toEqual({ profile: defaultProfile(), error: null });
  });

  it('round-trips through save and load', () => {
    const p = defaultProfile();
    p.settings.music = false;
    recordSolve(p, 'nid', 'sentier', 0, { stars: 3, timeMs: 1200 });
    putSave(p, 'nid/sentier/1', { states: [] });
    recordDaily(p, '2026-12-08', 'nid', { stars: 2, timeMs: 900 });
    saveProfile(p);
    expect(loadProfile().profile).toEqual(p);
  });

  it('migrates an older profile keeping only the settings', () => {
    const old = { v: 2, settings: { sound: false, music: true, haptics: false, fast: true }, achievements: ['x'], stats: { runs: 4 } };
    store.set('tamarin:profile', JSON.stringify(old));
    const { profile, error } = loadProfile();
    expect(error).toBeNull();
    expect(profile.v).toBe(PROFILE_VERSION);
    expect(profile.settings).toEqual(old.settings);
    expect(profile.progress).toEqual({});
    expect(migrateProfile(old)).toEqual({ v: 3, settings: old.settings });
  });

  it('sets an unparsable profile aside and never overwrites the copy', () => {
    store.set('tamarin:profile', '{nope');
    const { profile, error } = loadProfile();
    expect(error).toMatch(/illisible/);
    expect(profile).toEqual(defaultProfile());
    expect(store.get('tamarin:profile-corrupt')).toBe('{nope');
    store.set('tamarin:profile', '{again');
    loadProfile();
    expect(store.get('tamarin:profile-corrupt')).toBe('{nope');
  });

  it('refuses a profile from a newer version', () => {
    store.set('tamarin:profile', JSON.stringify({ v: 99 }));
    expect(loadProfile().error).toMatch(/plus récente/);
  });

  it('drops malformed entries and keeps the rest', () => {
    store.set('tamarin:profile', JSON.stringify({ v: 3, settings: { sound: 'yes', music: false }, progress: { nid: { sentier: { solved: { 0: { stars: 3, timeMs: 5 }, 1: 'bad', x: { stars: 1, timeMs: 1 } } } } } }));
    const p = loadProfile().profile;
    expect(p.settings).toEqual({ sound: true, music: false, haptics: true, fast: false });
    expect(p.progress.nid.sentier.solved).toEqual({ 0: { stars: 3, timeMs: 5 } });
  });
});

describe('progress', () => {
  it('keeps the best result: more stars, then less time', () => {
    const p = defaultProfile();
    expect(recordSolve(p, 'nid', 'sentier', 0, { stars: 2, timeMs: 1000 })).toBe(true);
    expect(recordSolve(p, 'nid', 'sentier', 0, { stars: 1, timeMs: 10 })).toBe(false);
    expect(recordSolve(p, 'nid', 'sentier', 0, { stars: 2, timeMs: 2000 })).toBe(false);
    expect(recordSolve(p, 'nid', 'sentier', 0, { stars: 2, timeMs: 800 })).toBe(true);
    expect(recordSolve(p, 'nid', 'sentier', 0, { stars: 3, timeMs: 5000 })).toBe(true);
    expect(solveOf(p, 'nid', 'sentier', 0)).toEqual({ stars: 3, timeMs: 5000 });
  });

  it('opens grid n once n − 1 is solved, per difficulty', () => {
    const p = defaultProfile();
    expect(isUnlocked(p, 'nid', 'sentier', 0)).toBe(true);
    expect(isUnlocked(p, 'nid', 'sentier', 1)).toBe(false);
    recordSolve(p, 'nid', 'sentier', 0, { stars: 1, timeMs: 1 });
    expect(isUnlocked(p, 'nid', 'sentier', 1)).toBe(true);
    expect(isUnlocked(p, 'nid', 'sentier', 2)).toBe(false);
    expect(isUnlocked(p, 'nid', 'rochers', 1)).toBe(false);
    expect(solvedCount(p, 'nid', 'sentier')).toBe(1);
  });

  it('lists the solved grids plus the next one when the puzzle has no end', () => {
    const p = defaultProfile();
    expect(visibleCount(p, 'sudoku', 'facile')).toBe(1);
    recordSolve(p, 'sudoku', 'facile', 0, { stars: 3, timeMs: 1 });
    recordSolve(p, 'sudoku', 'facile', 1, { stars: 3, timeMs: 1 });
    expect(visibleCount(p, 'sudoku', 'facile')).toBe(3);
    expect(visibleCount(p, 'nid', 'sentier', 12)).toBe(12);
    expect(nextGrid(p, 'sudoku', 'facile')).toBe(2);
    expect(nextGrid(p, 'nid', 'sentier', 1)).toBe(0);
    recordSolve(p, 'nid', 'sentier', 0, { stars: 1, timeMs: 1 });
    expect(nextGrid(p, 'nid', 'sentier', 1)).toBeNull();
  });

  it('keeps the most recent saves only, and drops a save on request', () => {
    const p = defaultProfile();
    for (let i = 0; i < MAX_SAVES + 5; i++) putSave(p, `s${i}`, i);
    expect(Object.keys(p.saves)).toHaveLength(MAX_SAVES);
    expect(p.saves.s0).toBeUndefined();
    putSave(p, 's5', 'again');
    expect(Object.keys(p.saves).at(-1)).toBe('s5');
    dropSave(p, 's5');
    expect(p.saves.s5).toBeUndefined();
  });
});

describe('daily', () => {
  it('indexes the pool by days since 2026-01-01, wrapping', () => {
    expect(dailyIndex('2026-01-01', 90)).toBe(0);
    expect(dailyIndex('2026-01-31', 90)).toBe(30);
    expect(dailyIndex('2026-04-01', 90)).toBe(0);
    expect(dailyIndex('2025-12-31', 90)).toBe(89);
  });

  it('does date arithmetic without zone surprises', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(weekdayOf('2026-12-08')).toBe(2);
    expect(localDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('records the first result of a puzzle per day only', () => {
    const p = defaultProfile();
    expect(recordDaily(p, '2026-12-08', 'nid', { stars: 1, timeMs: 5 })).toBe(true);
    expect(recordDaily(p, '2026-12-08', 'nid', { stars: 3, timeMs: 1 })).toBe(false);
    expect(dailyResult(p, '2026-12-08', 'nid')).toEqual({ stars: 1, timeMs: 5 });
    expect(recordDaily(p, '2026-12-08', 'sudoku', { stars: 3, timeMs: 1 })).toBe(true);
  });

  it('counts a day for the streak when any grid was solved, and breaks after a missed day', () => {
    const p = defaultProfile();
    recordDaily(p, '2026-12-06', 'nid', { stars: 3, timeMs: 1 });
    recordDaily(p, '2026-12-07', 'sudoku', { stars: 3, timeMs: 1 });
    expect(p.daily.streak).toBe(2);
    expect(currentStreak(p, '2026-12-08')).toBe(2);
    recordDaily(p, '2026-12-08', 'nid', { stars: 3, timeMs: 1 });
    expect(p.daily).toMatchObject({ streak: 3, bestStreak: 3 });
    expect(currentStreak(p, '2026-12-10')).toBe(0);
    recordDaily(p, '2026-12-10', 'nid', { stars: 3, timeMs: 1 });
    expect(p.daily).toMatchObject({ streak: 1, bestStreak: 3 });
  });
});
