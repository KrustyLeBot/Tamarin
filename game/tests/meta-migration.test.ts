import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => new Map<string, string>());
vi.mock('../src/platform/bridge', () => ({
  loadData: (key: string) => store.get(key) ?? null,
  saveData: (key: string, value: string) => void store.set(key, value),
}));

import { PROFILE_VERSION, defaultProfile, loadProfile } from '../src/meta/profile';

beforeEach(() => store.clear());

// A profile as the chain-on-a-grid game wrote it.
const v1 = () => ({
  v: 1,
  settings: { sound: false, music: true, haptics: false, fast: true },
  achievements: ['first_branch', 'chain_12', 'etage_5'],
  seen: ['gourmand', 'ocelot'],
  stats: {
    runs: 12, wins: 3, bestChain: 5000, longestChain: 14, highestEtage: 8, chains: 400, noixEarned: 900, bossesBeaten: 20,
    troupeWins: { empereur: 2 }, kindCounts: { banane: 300, fraise: 10 }, tosses: 40, itemsUsed: 9, totemsBought: 15, totemsSold: 2,
    noixSpent: 700, rerolls: 11, packsOpened: 4, branchesWon: 60, endlessEtage: 10, dailyPlayed: 5, dailyWon: 2,
    troupeRuns: { empereur: 8, goeldi: 4 }, altitudeWins: { empereur: [2, 1, 0] },
  },
  daily: {
    history: { '2026-06-01': { won: true, etage: 8, branch: 2, bestChain: 777 }, '2026-06-02': { won: false, etage: 3, branch: 1, bestChain: 12 } },
    streak: 2, bestStreak: 4,
  },
  history: [{ date: '2026-06-01T10:00:00.000Z', mode: 'daily', seed: 'daily-2026-06-01', troupe: 'empereur', altitude: 1, won: true, etage: 8, branch: 2, bestChain: 777, longestChain: 9, totalScore: 99000, totems: ['gourmand'], killer: null }],
  tutorialDone: true,
});

describe('profile migration 1 → 2', () => {
  it('is the current version', () => {
    expect(PROFILE_VERSION).toBe(2);
  });

  it('keeps progress and resets what only chains meant', () => {
    store.set('profile', JSON.stringify(v1()));
    const { profile, error } = loadProfile();
    expect(error).toBeNull();
    expect(profile.v).toBe(2);
    expect(profile.settings).toEqual({ sound: false, music: true, haptics: false, fast: true });
    expect(profile.achievements).toEqual(['first_branch', 'chain_12', 'etage_5']);
    expect(profile.seen).toEqual(['gourmand', 'ocelot']);
    expect(profile.tutorialDone).toBe(true);
    expect(profile.stats).toMatchObject({
      runs: 12, wins: 3, highestEtage: 8, noixEarned: 900, bossesBeaten: 20, troupeWins: { empereur: 2 }, tosses: 40, itemsUsed: 9,
      totemsBought: 15, totemsSold: 2, noixSpent: 700, rerolls: 11, packsOpened: 4, branchesWon: 60, endlessEtage: 10, dailyPlayed: 5,
      dailyWon: 2, troupeRuns: { empereur: 8, goeldi: 4 }, altitudeWins: { empereur: [2, 1, 0] },
    });
    expect(profile.stats).toMatchObject({ bestFeast: 0, mostEaters: 0, feasts: 0, fruitsEaten: 0, kindCounts: {}, scares: 0 });
    for (const old of ['bestChain', 'longestChain', 'chains']) expect(profile.stats).not.toHaveProperty(old);
  });

  it('keeps the daily calendar and the streaks, and the history entries without chain fields', () => {
    store.set('profile', JSON.stringify(v1()));
    const { profile } = loadProfile();
    expect(profile.daily.streak).toBe(2);
    expect(profile.daily.bestStreak).toBe(4);
    expect(profile.daily.history).toEqual({
      '2026-06-01': { won: true, etage: 8, branch: 2, bestFeast: 0 },
      '2026-06-02': { won: false, etage: 3, branch: 1, bestFeast: 0 },
    });
    expect(profile.history).toHaveLength(1);
    expect(profile.history[0]).toMatchObject({ won: true, etage: 8, totalScore: 99000, bestFeast: 0, mostEaters: 0, fruitsEaten: 0 });
    expect(profile.history[0]).not.toHaveProperty('bestChain');
    expect(profile.history[0]).not.toHaveProperty('longestChain');
  });

  it('survives a profile missing whole sections', () => {
    store.set('profile', JSON.stringify({ v: 1 }));
    const { profile, error } = loadProfile();
    expect(error).toBeNull();
    expect(profile).toEqual(defaultProfile());
  });

  it('does not touch a profile already at the current version', () => {
    const p = defaultProfile();
    p.stats.bestFeast = 321;
    p.stats.kindCounts = { banane: 7 };
    store.set('profile', JSON.stringify(p));
    expect(loadProfile().profile).toEqual(p);
  });
});
