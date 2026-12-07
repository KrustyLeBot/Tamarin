import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => new Map<string, string>());
vi.mock('../src/platform/bridge', () => ({
  loadData: (key: string) => store.get(key) ?? null,
  saveData: (key: string, value: string) => void store.set(key, value),
}));

import { act, newRun, REG, SAVE_VERSION, type Action, type GameEvent, type RunState } from '../src/core';
import { setAchievementDefs } from '../src/meta/achievementList';
import { addDays, canPlayDaily, dailySeed, dailySetup, dailyStatus, localDateKey } from '../src/meta/daily';
import { fmt, fmtSigned, fmtZeste, plural } from '../src/meta/format';
import {
  PROFILE_VERSION, defaultProfile, loadProfile, lockedIds, maxAltitude, migrateProfile, saveProfile, troupeUnlocked,
} from '../src/meta/profile';
import { recordAbandon, recordAction } from '../src/meta/record';
import { loadRun, runMatchesContent, saveRun } from '../src/meta/runSave';
import type { AchievementDef, Profile } from '../src/meta/types';
import { botDay } from './content-kit';

const NOW = new Date(Date.UTC(2026, 11, 7, 12, 0, 0));

beforeEach(() => {
  store.clear();
  setAchievementDefs([]);
});

function fresh(seed = 'meta', mode: 'normal' | 'daily' = 'normal', altitude = 0): RunState {
  return newRun({ seed, mode, troupe: 'empereur', altitude });
}

/** A synthetic ending: the profile code only reads states, so tests may build them by hand. */
const withPhase = (run: RunState, patch: Partial<RunState>): RunState => ({ ...structuredClone(run), ...patch });

describe('profile loading', () => {
  it('returns the default profile when nothing is saved', () => {
    expect(loadProfile()).toEqual({ profile: defaultProfile(), error: null });
  });

  it('round-trips a saved profile', () => {
    const p = defaultProfile();
    p.stats.runs = 4;
    p.achievements.push('a');
    saveProfile(p);
    expect(loadProfile()).toEqual({ profile: p, error: null });
  });

  it('fills missing fields, keeps unknown ones and ignores wrongly typed values', () => {
    store.set(
      'profile',
      JSON.stringify({
        v: PROFILE_VERSION,
        extra: { keep: true },
        settings: { sound: false, music: 'loud' },
        stats: { runs: 3, bestFeast: 'x', kindCounts: { banane: 5, bad: 'y' }, mystery: 7 },
        achievements: ['a', 3, 'a'],
        daily: { history: { '2026-01-01': { won: true, etage: 3, branch: 1, bestFeast: 9 }, '2026-01-02': 'oops' } },
      }),
    );
    const { profile, error } = loadProfile();
    expect(error).toBeNull();
    const def = defaultProfile();
    expect(profile.settings).toEqual({ ...def.settings, sound: false });
    expect(profile.stats.runs).toBe(3);
    expect(profile.stats.bestFeast).toBe(0);
    expect(profile.stats.noixSpent).toBe(0);
    expect(profile.stats.kindCounts).toEqual({ banane: 5 });
    expect((profile.stats as Record<string, unknown>).mystery).toBe(7);
    expect((profile as unknown as Record<string, unknown>).extra).toEqual({ keep: true });
    expect(profile.achievements).toEqual(['a']);
    expect(Object.keys(profile.daily.history)).toEqual(['2026-01-01']);
    expect(profile.daily.bestStreak).toBe(0);
    expect(profile.history).toEqual([]);
  });

  it.each([
    ['unparsable text', '{not json'],
    ['an array', '[1,2]'],
    ['no version', '{"stats":{}}'],
    ['a version below 1', '{"v":0}'],
    ['a version from the future', `{"v":${PROFILE_VERSION + 1}}`],
  ])('does not overwrite %s: keeps a copy, returns the default and a French error', (_, raw) => {
    store.set('profile', raw);
    const { profile, error } = loadProfile();
    expect(profile).toEqual(defaultProfile());
    expect(error).toMatch(/profil/);
    expect(store.get('profile-corrupt')).toBe(raw);
    expect(store.get('profile')).toBe(raw);
  });

  it('keeps only the first unreadable copy', () => {
    store.set('profile', '{first');
    loadProfile();
    store.set('profile', '{second');
    loadProfile();
    expect(store.get('profile-corrupt')).toBe('{first');
  });

  it('runs the migration steps in order and fails loudly without one', () => {
    const steps = {
      1: (r: Record<string, unknown>) => ({ ...r, two: true }),
      2: (r: Record<string, unknown>) => ({ ...r, three: true }),
    };
    expect(migrateProfile({ v: 1, keep: 1 }, steps, 3)).toEqual({ v: 3, keep: 1, two: true, three: true });
    expect(migrateProfile({ v: 2 }, steps, 3)).toEqual({ v: 3, three: true });
    expect(migrateProfile({ v: 3 }, steps, 3)).toEqual({ v: 3 });
    expect(() => migrateProfile({ v: 1 }, {}, 2)).toThrow();
  });
});

describe('unlocks', () => {
  const stubs = () => {
    REG.totems.set('stub_totem', { id: 'stub_totem', name: 'S', rarity: 'rare', cost: 1, art: 'x', desc: '', unlock: 'ach_a' });
    REG.totems.set('stub_free', { id: 'stub_free', name: 'F', rarity: 'rare', cost: 1, art: 'x', desc: '' });
    REG.troupes.set('stub_troupe', { id: 'stub_troupe', name: 'T', species: '', desc: '', art: 'x', unlock: 'ach_b', setup: () => {} });
    REG.bosses.set('stub_boss', { id: 'stub_boss', name: 'B', desc: '', art: 'x', unlock: 'ach_a' });
    REG.items.set('stub_item', { id: 'stub_item', name: 'I', desc: '', art: 'x', family: 'ruse', cost: 1, target: 'none', where: 'any', unlock: 'ach_c', use: () => {} });
    REG.upgrades.set('stub_up', { id: 'stub_up', name: 'U', desc: '', art: 'x', cost: 1, unlock: 'ach_c', apply: () => {} });
    return () => {
      for (const [map, id] of [
        [REG.totems, 'stub_totem'], [REG.totems, 'stub_free'], [REG.troupes, 'stub_troupe'],
        [REG.bosses, 'stub_boss'], [REG.items, 'stub_item'], [REG.upgrades, 'stub_up'],
      ] as const) map.delete(id);
    };
  };

  it('lists the content whose achievement is not earned', () => {
    const cleanup = stubs();
    try {
      const p = defaultProfile();
      const all = ['stub_totem', 'stub_troupe', 'stub_boss', 'stub_item', 'stub_up'];
      expect(lockedIds(p)).toEqual(expect.arrayContaining(all));
      expect(lockedIds(p)).not.toContain('stub_free');
      p.achievements.push('ach_a');
      expect(lockedIds(p)).not.toContain('stub_totem');
      expect(lockedIds(p)).not.toContain('stub_boss');
      expect(lockedIds(p)).toContain('stub_item');
      p.achievements.push('ach_b', 'ach_c');
      expect(lockedIds(p).filter((id) => id.startsWith('stub_'))).toEqual([]);
    } finally {
      cleanup();
    }
  });

  it('knows which troupes are unlocked', () => {
    const cleanup = stubs();
    try {
      const p = defaultProfile();
      expect(troupeUnlocked(p, 'empereur')).toBe(true);
      expect(troupeUnlocked(p, 'stub_troupe')).toBe(false);
      expect(troupeUnlocked(p, 'nope')).toBe(false);
      p.achievements.push('ach_b');
      expect(troupeUnlocked(p, 'stub_troupe')).toBe(true);
    } finally {
      cleanup();
    }
  });

  it('derives the selectable altitude from the wins, capped by the registered altitudes', () => {
    const p = defaultProfile();
    expect(maxAltitude(p, 'empereur')).toBe(0);
    p.stats.troupeWins.empereur = 0;
    expect(maxAltitude(p, 'empereur')).toBe(Math.min(1, REG.altitudes.length));
    p.stats.troupeWins.empereur = 99;
    expect(maxAltitude(p, 'empereur')).toBe(REG.altitudes.length);
  });
});

/** Plays one run with a bot that also tosses, rerolls, buys and sells, recording every action. */
function playRecorded(seed: string) {
  let run = fresh(seed);
  let profile = defaultProfile();
  const expected = { tosses: 0, rerolls: 0, totemsBought: 0, totemsSold: 0, noixSpent: 0, feasts: 0, items: 0, packs: 0, eaten: 0 };
  const summaries: unknown[] = [];
  const step = (action: Action): void => {
    const before = run;
    const res = act(run, action);
    run = res.run;
    expected.feasts += res.events.filter((e) => e.t === 'total').length;
    expected.eaten += res.events.filter((e) => e.t === 'eat').length;
    expected.items += res.events.filter((e) => e.t === 'item').length;
    const rec = recordAction(profile, before, run, res.events, NOW);
    profile = rec.profile;
    if (rec.summary) summaries.push(rec.summary);
  };
  let rerolled = false;
  let sold = false;
  for (let guard = 0; guard < 4000 && (run.phase as string) !== 'lost'; guard++) {
    if (run.phase === 'map') step({ a: 'start' });
    else if (run.phase === 'branch') {
      if (run.b!.tossesLeft > 0 && run.b!.day === 0) {
        step({ a: 'toss' });
        expected.tosses++;
      }
      step(botDay(run));
    } else if (run.phase === 'reward') step({ a: 'collect' });
    else if (run.phase === 'won') step({ a: 'continue' });
    else if (run.phase === 'shop') {
      if (!rerolled && run.noix >= run.shop!.rerollCost + 4) {
        expected.noixSpent += run.shop!.freeRerolls > 0 ? 0 : run.shop!.rerollCost;
        step({ a: 'reroll' });
        expected.rerolls++;
        rerolled = true;
      }
      if (!sold && run.totems.length === run.totemSlots) {
        step({ a: 'sellTotem', slot: 0 });
        expected.totemsSold++;
        sold = true;
      }
      for (const offer of run.shop!.offers) {
        if (offer.type === 'totem' && run.noix >= offer.cost && run.totems.length < run.totemSlots) {
          step({ a: 'buy', uid: offer.uid });
          expected.totemsBought++;
          expected.noixSpent += offer.cost;
        }
      }
      step({ a: 'leaveShop' });
    }
    // Stop after a few étages: enough shops, and endless runs would take forever.
    if (run.etage > 3 && run.phase !== 'lost') break;
  }
  return { run, profile, expected, summaries };
}

describe('recordAction over a bot-played run', () => {
  it('counts every statistic exactly once', () => {
    const { run, profile, expected } = playRecorded('meta-bot-1');
    const s = profile.stats;
    expect(s.feasts).toBe(run.stats.feasts);
    expect(s.feasts).toBe(expected.feasts);
    expect(s.fruitsEaten).toBe(run.stats.fruitsEaten);
    expect(s.fruitsEaten).toBe(expected.eaten);
    expect(s.scares).toBeGreaterThanOrEqual(0);
    expect(s.tosses).toBe(run.stats.tosses);
    expect(s.tosses).toBe(expected.tosses);
    expect(s.noixEarned).toBe(run.stats.noixEarned);
    expect(s.branchesWon).toBe(run.stats.branchesWon);
    expect(s.bestFeast).toBe(run.stats.bestFeast);
    expect(s.mostEaters).toBe(run.stats.mostEaters);
    expect(s.feasts).toBeGreaterThan(0);
    expect(s.kindCounts).toEqual(run.stats.kindCounts);
    expect(s.itemsUsed).toBe(expected.items);
    expect(s.totemsBought).toBe(expected.totemsBought);
    expect(s.totemsSold).toBe(expected.totemsSold);
    expect(s.rerolls).toBe(expected.rerolls);
    expect(s.noixSpent).toBe(expected.noixSpent);
    expect(s.highestEtage).toBe(run.etage);
    expect(s.bossesBeaten).toBe(run.bossesSeen.length);
    expect(s.runs).toBe(run.phase === 'lost' ? 1 : 0);
    expect(profile.seen).toEqual([...new Set(profile.seen)]);
    for (const t of run.totems) expect(profile.seen).toContain(t.id);
  });

  it('is pure and idempotent on identical inputs', () => {
    const run = fresh('meta-pure');
    const started = act(run, { a: 'start' });
    const profile = defaultProfile();
    const snapshot = structuredClone(profile);
    const a = recordAction(profile, run, started.run, started.events, NOW);
    const b = recordAction(profile, run, started.run, started.events, NOW);
    expect(profile).toEqual(snapshot);
    expect(a.profile).not.toBe(profile);
    expect(a.profile).toEqual(b.profile);
  });

  it('summarises a lost run once and keeps the history capped', () => {
    let profile = defaultProfile();
    const base = fresh('meta-loss');
    const started = act(base, { a: 'start' }).run;
    const lost = withPhase(started, { phase: 'lost' });
    lost.b!.boss = 'ocelot';
    let last = null;
    for (let i = 0; i < 55; i++) {
      const res = recordAction(profile, started, lost, [{ t: 'branchLost' }], NOW);
      profile = res.profile;
      last = res.summary;
    }
    expect(profile.stats.runs).toBe(55);
    expect(profile.stats.wins).toBe(0);
    expect(profile.stats.troupeRuns.empereur).toBe(55);
    expect(profile.history).toHaveLength(50);
    expect(last).toMatchObject({ won: false, killer: 'ocelot', troupe: 'empereur', mode: 'normal', date: NOW.toISOString() });
    // Recording a state that is already lost does not summarise again.
    expect(recordAction(profile, lost, lost, [], NOW).summary).toBeNull();
  });

  it('summarises a win once and the later endless loss only moves the étage statistics', () => {
    const base = fresh('meta-win', 'normal', 1);
    const shop = withPhase(base, { phase: 'shop', etage: 9, endless: false });
    const reward = withPhase(base, { phase: 'reward', etage: 8, branch: 2 });
    const won = withPhase(base, { phase: 'won', etage: 9, branch: 0 });
    won.stats.bestFeast = 1234;
    won.stats.mostEaters = 3;
    won.stats.fruitsEaten = 21;

    let r = recordAction(defaultProfile(), reward, won, [{ t: 'branchWon' }], NOW);
    expect(r.summary).toMatchObject({ won: true, etage: 8, branch: 2, killer: null, bestFeast: 1234, mostEaters: 3, fruitsEaten: 21 });
    expect(r.profile.stats).toMatchObject({ runs: 1, wins: 1, highestEtage: 8, endlessEtage: 0 });
    expect(r.profile.stats.troupeWins.empereur).toBe(1);
    expect(r.profile.stats.altitudeWins.empereur).toEqual([0, 1]);

    const endless = withPhase(base, { phase: 'shop', etage: 9, endless: true });
    r = recordAction(r.profile, won, endless, [], NOW);
    expect(r.summary).toBeNull();
    expect(r.profile.stats).toMatchObject({ runs: 1, wins: 1, highestEtage: 9, endlessEtage: 9 });

    const deep = withPhase(base, { phase: 'lost', etage: 11, endless: true });
    deep.b = withPhase(base, {}).b ?? null;
    r = recordAction(r.profile, endless, deep, [{ t: 'branchLost' }], NOW);
    expect(r.summary).toBeNull();
    expect(r.profile.stats).toMatchObject({ runs: 1, wins: 1, highestEtage: 11, endlessEtage: 11 });
    expect(r.profile.history).toHaveLength(1);
    expect(shop.phase).toBe('shop');
  });

  it('tracks the best altitude won per troupe', () => {
    let profile = defaultProfile();
    for (const altitude of [2, 0, 1]) {
      const run = fresh('meta-alt', 'normal', altitude);
      profile = recordAction(profile, withPhase(run, { phase: 'reward' }), withPhase(run, { phase: 'won', etage: 9 }), [], NOW).profile;
    }
    expect(profile.stats.troupeWins.empereur).toBe(2);
    expect(profile.stats.altitudeWins.empereur).toEqual([1, 1, 1]);
    expect(profile.stats.wins).toBe(3);
  });

  it('records bosses beaten, items used and sold totems from the difference', () => {
    const run = act(fresh('meta-diff'), { a: 'start' }).run;
    const reward = withPhase(run, { phase: 'reward', branch: 2 });
    const r = recordAction(defaultProfile(), run, reward, [{ t: 'branchWon' }, { t: 'item', item: 'x' }], NOW);
    expect(r.profile.stats.bossesBeaten).toBe(1);
    expect(r.profile.stats.itemsUsed).toBe(1);
    const inst = { id: 'gourmand', uid: 900, data: {} };
    const with1 = withPhase(run, { totems: [inst] });
    const without = withPhase(run, { totems: [] });
    expect(recordAction(defaultProfile(), with1, without, [], NOW).profile.stats.totemsSold).toBe(1);
    expect(recordAction(defaultProfile(), with1, without, [{ t: 'totemGone', slot: 0, totem: 'gourmand' }], NOW).profile.stats.totemsSold).toBe(0);
  });
});

describe('achievements through recordAction', () => {
  const stubs: AchievementDef[] = [
    { id: 'dependent', name: 'D', desc: '', art: 'x', test: ({ profile }) => profile.achievements.includes('feasts') },
    { id: 'feasts', name: 'C', desc: '', art: 'x', test: ({ profile }) => profile.stats.feasts >= 1 },
    { id: 'first_win', name: 'W', desc: '', art: 'x', test: ({ ended }) => ended === 'won' },
    { id: 'never', name: 'N', desc: '', art: 'x', test: () => false },
  ];

  it('earns in order, resolves dependent achievements and never earns twice', () => {
    setAchievementDefs(stubs);
    const run = fresh('meta-ach');
    const started = act(run, { a: 'start' }).run;
    let played = act(started, botDay(started));
    // Rest until the troupe eats something.
    for (let i = 0; i < 9 && !played.events.some((e) => e.t === 'total'); i++) played = act(played.run, botDay(played.run));
    expect(played.events.some((e) => e.t === 'total')).toBe(true);
    const first = recordAction(defaultProfile(), started, played.run, played.events, NOW);
    expect(first.earned.map((a) => a.id)).toEqual(['feasts', 'dependent']);
    expect(first.profile.achievements).toEqual(['feasts', 'dependent']);
    const again = recordAction(first.profile, started, played.run, played.events, NOW);
    expect(again.earned).toEqual([]);
    expect(again.profile.achievements).toEqual(['feasts', 'dependent']);
  });

  it('passes the ending to the tests', () => {
    setAchievementDefs(stubs);
    const run = fresh('meta-ach2');
    const won = withPhase(run, { phase: 'won', etage: 9 });
    const r = recordAction(defaultProfile(), withPhase(run, { phase: 'reward' }), won, [], NOW);
    expect(r.earned.map((a) => a.id)).toEqual(['first_win']);
  });
});

describe('daily challenge', () => {
  const dailyEnd = (profile: Profile, key: string, won = false) => {
    const run = fresh(dailySeed(key), 'daily');
    const after = won ? withPhase(run, { phase: 'won', etage: 9 }) : withPhase(run, { phase: 'lost', etage: 3, branch: 1 });
    return recordAction(profile, withPhase(run, { phase: 'branch' }), after, [], NOW);
  };

  it('formats local date keys', () => {
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(localDateKey(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31');
    expect(dailySeed('2026-01-05')).toBe('daily-2026-01-05');
  });

  it('draws the same setup for a key, within troupes and altitudes 0-3', () => {
    REG.troupes.set('stub_a', { id: 'stub_a', name: 'A', species: '', desc: '', art: 'x', setup: () => {} });
    REG.troupes.set('stub_b', { id: 'stub_b', name: 'B', species: '', desc: '', art: 'x', setup: () => {} });
    try {
      expect(dailySetup('2026-05-05')).toEqual(dailySetup('2026-05-05'));
      const troupes = new Set<string>();
      for (let d = 0; d < 80; d++) {
        const key = addDays('2026-01-01', d);
        const setup = dailySetup(key);
        expect(setup.seed).toBe(dailySeed(key));
        expect(REG.troupes.has(setup.troupe)).toBe(true);
        expect(setup.altitude).toBeGreaterThanOrEqual(0);
        expect(setup.altitude).toBeLessThanOrEqual(Math.min(3, REG.altitudes.length));
        troupes.add(setup.troupe);
      }
      expect(troupes.size).toBeGreaterThan(1);
    } finally {
      REG.troupes.delete('stub_a');
      REG.troupes.delete('stub_b');
    }
  });

  it('adds days across month, year, leap day and DST boundaries', () => {
    expect(addDays('2026-06-30', 1)).toBe('2026-07-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02');
  });

  it('builds a streak over consecutive days and across a month boundary', () => {
    let p = defaultProfile();
    for (const key of ['2026-06-29', '2026-06-30', '2026-07-01']) p = dailyEnd(p, key).profile;
    expect(p.daily).toMatchObject({ streak: 3, bestStreak: 3 });
    expect(p.stats).toMatchObject({ dailyPlayed: 3, dailyWon: 0 });
    expect(dailyStatus(p, new Date(2026, 6, 1, 10)).streak).toBe(3);
  });

  it('crosses the year boundary and a DST change', () => {
    let p = defaultProfile();
    for (const key of ['2026-12-30', '2026-12-31', '2027-01-01']) p = dailyEnd(p, key, true).profile;
    expect(p.daily.streak).toBe(3);
    expect(p.stats.dailyWon).toBe(3);
    expect(dailyStatus(p, new Date(2027, 0, 1, 23, 59)).streak).toBe(3);
    let q = defaultProfile();
    for (const key of ['2026-03-28', '2026-03-29', '2026-03-30']) q = dailyEnd(q, key).profile;
    expect(q.daily.streak).toBe(3);
    expect(dailyStatus(q, new Date(2026, 2, 30, 3, 30)).streak).toBe(3);
  });

  it('resets after a gap but keeps the best streak', () => {
    let p = defaultProfile();
    for (const key of ['2026-06-01', '2026-06-02', '2026-06-03', '2026-06-06']) p = dailyEnd(p, key).profile;
    expect(p.daily).toMatchObject({ streak: 1, bestStreak: 3 });
  });

  it('shows the streak until a whole day is missed', () => {
    let p = defaultProfile();
    for (const key of ['2026-06-01', '2026-06-02']) p = dailyEnd(p, key).profile;
    const today = dailyStatus(p, new Date(2026, 5, 2, 8));
    expect(today).toMatchObject({ key: '2026-06-02', played: true, streak: 2 });
    expect(today.entry).toMatchObject({ won: false, etage: 3, branch: 1 });
    const next = dailyStatus(p, new Date(2026, 5, 3, 8));
    expect(next).toMatchObject({ played: false, entry: null, streak: 2 });
    expect(dailyStatus(p, new Date(2026, 5, 4, 8)).streak).toBe(0);
  });

  it('allows one daily run per day and ignores a replay', () => {
    let p = defaultProfile();
    expect(canPlayDaily(p, new Date(2026, 5, 2, 9))).toBe(true);
    p = dailyEnd(p, '2026-06-02', false).profile;
    expect(canPlayDaily(p, new Date(2026, 5, 2, 23))).toBe(false);
    expect(canPlayDaily(p, new Date(2026, 5, 3, 0, 5))).toBe(true);
    const replay = dailyEnd(p, '2026-06-02', true).profile;
    expect(replay.daily.history['2026-06-02'].won).toBe(false);
    expect(replay.stats.dailyPlayed).toBe(1);
    expect(replay.stats.dailyWon).toBe(0);
    expect(replay.daily.streak).toBe(1);
  });

  it('uses the date of the seed, not the clock, so a run finished after midnight counts for its day', () => {
    const p = dailyEnd(defaultProfile(), '2026-06-02').profile;
    expect(Object.keys(p.daily.history)).toEqual(['2026-06-02']);
  });

  it('keeps a daily win in the calendar when the endless run is lost later', () => {
    const run = fresh(dailySeed('2026-06-02'), 'daily');
    const won = withPhase(run, { phase: 'won', etage: 9 });
    let r = recordAction(defaultProfile(), withPhase(run, { phase: 'reward' }), won, [], NOW);
    const lost = withPhase(run, { phase: 'lost', etage: 10, endless: true });
    r = recordAction(r.profile, withPhase(run, { phase: 'branch', endless: true }), lost, [], NOW);
    expect(r.profile.daily.history['2026-06-02']).toMatchObject({ won: true, etage: 8 });
    expect(r.profile.stats).toMatchObject({ dailyPlayed: 1, dailyWon: 1, runs: 1 });
  });
});

describe('run save', () => {
  function playedRun(): RunState {
    let run = act(fresh('meta-save'), { a: 'start' }).run;
    for (let i = 0; i < 3 && run.phase === 'branch'; i++) run = act(run, botDay(run)).run;
    return run;
  }

  it('round-trips a run to an equal object', () => {
    const run = playedRun();
    saveRun(run);
    expect(loadRun()).toEqual(run);
  });

  it('round-trips a run in the shop', () => {
    let run = act(fresh('meta-save-shop'), { a: 'start' }).run;
    run.b!.quota = 1;
    for (let guard = 0; guard < 200 && run.phase === 'branch'; guard++) run = act(run, botDay(run)).run;
    if (run.phase === 'reward') run = act(run, { a: 'collect' }).run;
    saveRun(run);
    expect(loadRun()).toEqual(run);
  });

  it('returns null without a save and after saving null', () => {
    expect(loadRun()).toBeNull();
    saveRun(playedRun());
    saveRun(null);
    expect(loadRun()).toBeNull();
    expect(store.has('run-corrupt')).toBe(false);
  });

  it('discards unreadable text, keeping a copy', () => {
    store.set('run', '{broken');
    expect(loadRun()).toBeNull();
    expect(store.get('run-corrupt')).toBe('{broken');
  });

  it('discards a save of another version', () => {
    const run = { ...playedRun(), v: SAVE_VERSION - 1 };
    const raw = JSON.stringify(run);
    store.set('run', raw);
    expect(loadRun()).toBeNull();
    expect(store.get('run-corrupt')).toBe(raw);
    store.set('run', JSON.stringify({ ...run, v: SAVE_VERSION + 1 }));
    expect(loadRun()).toBeNull();
  });

  it('discards a save that references unknown content', () => {
    const run = playedRun();
    expect(runMatchesContent(run)).toBe(true);
    const cases: Record<string, (r: RunState) => void> = {
      troupe: (r) => void (r.troupe = 'renamed'),
      boss: (r) => void (r.boss = 'renamed'),
      kind: (r) => void (r.deck[0].kind = 'renamed'),
      mod: (r) => void (r.deck[0].mod = 'renamed'),
      handTile: (r) => void (r.b!.hand[0].kind = 'renamed'),
      bagTile: (r) => void (r.b!.bag[0].mod = 'renamed'),
      fruitTile: (r) => void (r.b!.fruits[0] = { tile: { id: 999, kind: 'renamed' }, wait: 0 }),
      bossInBranch: (r) => void (r.b!.boss = 'renamed'),
      oldBoard: (r) => void ((r.b as unknown as Record<string, unknown>).fruits = undefined),
      totem: (r) => void r.totems.push({ id: 'renamed', uid: 1, data: {} }),
      item: (r) => void r.items.push('renamed'),
      upgrade: (r) => void r.upgrades.push('renamed'),
      broken: (r) => void ((r as unknown as Record<string, unknown>).deck = null),
    };
    for (const [name, mutate] of Object.entries(cases)) {
      const bad = structuredClone(run);
      mutate(bad);
      expect(runMatchesContent(bad), name).toBe(false);
      store.set('run', JSON.stringify(bad));
      expect(loadRun(), name).toBeNull();
      expect(store.get('run-corrupt'), name).toBe(JSON.stringify(bad));
    }
  });
});

describe('formatting', () => {
  const T = ' ';
  const M = '−';
  const N = ' ';

  it('formats integers with narrow no-break thousands separators', () => {
    expect(fmt(0)).toBe('0');
    expect(fmt(7)).toBe('7');
    expect(fmt(999)).toBe('999');
    expect(fmt(1000)).toBe(`1${T}000`);
    expect(fmt(12345)).toBe(`12${T}345`);
    expect(fmt(999999)).toBe(`999${T}999`);
    expect(fmt(1234.6)).toBe(`1${T}235`);
  });

  it('goes compact from one million, with a decimal comma', () => {
    expect(fmt(1_000_000)).toBe(`1${N}M`);
    expect(fmt(1_250_000)).toBe(`1,25${N}M`);
    expect(fmt(999_999_999)).toBe(`1${N}Md`);
    expect(fmt(1.5e9)).toBe(`1,5${N}Md`);
    expect(fmt(3.4e9)).toBe(`3,4${N}Md`);
    expect(fmt(999e9)).toBe(`999${N}Md`);
  });

  it('goes scientific beyond that', () => {
    expect(fmt(1e12)).toBe('1e12');
    expect(fmt(1e15)).toBe('1e15');
    expect(fmt(1.2e15)).toBe('1,2e15');
    expect(fmt(9.999e17)).toBe('1e18');
  });

  it('formats negative numbers with a real minus sign', () => {
    expect(fmt(-5)).toBe(`${M}5`);
    expect(fmt(-1234)).toBe(`${M}1${T}234`);
    expect(fmt(-2_500_000)).toBe(`${M}2,5${N}M`);
    expect(fmt(-0.2)).toBe('0');
  });

  it('formats zeste values', () => {
    expect(fmtZeste(1)).toBe('1');
    expect(fmtZeste(1.5)).toBe('1,5');
    expect(fmtZeste(2.25)).toBe('2,25');
    expect(fmtZeste(10.333)).toBe('10,33');
    expect(fmtZeste(0.1 + 0.2)).toBe('0,3');
    expect(fmtZeste(3.999)).toBe('4');
    expect(fmtZeste(12345.5)).toBe(`12${T}345,5`);
    expect(fmtZeste(-1.5)).toBe(`${M}1,5`);
    expect(fmtZeste(-0.001)).toBe('0');
  });

  it('formats signed values', () => {
    expect(fmtSigned(5)).toBe('+5');
    expect(fmtSigned(-5)).toBe(`${M}5`);
    expect(fmtSigned(0)).toBe('0');
    expect(fmtSigned(1500)).toBe(`+1${T}500`);
    expect(fmtSigned(0.2)).toBe('0');
  });

  it('picks the singular for 0 and 1 and the plural from 2', () => {
    expect(plural(0, 'fruit', 'fruits')).toBe('fruit');
    expect(plural(1, 'fruit', 'fruits')).toBe('fruit');
    expect(plural(1.5, 'fruit', 'fruits')).toBe('fruit');
    expect(plural(2, 'fruit', 'fruits')).toBe('fruits');
    expect(plural(-3, 'fruit', 'fruits')).toBe('fruits');
  });
});

describe('abandoning a run', () => {
  const started = (seed: string, mode: 'normal' | 'daily' = 'normal'): RunState => {
    const run = act(fresh(seed, mode, 1), { a: 'start' }).run;
    run.b!.boss = 'ocelot';
    return run;
  };

  it('records a loss once, without blaming the predator', () => {
    const run = started('meta-abandon');
    const r = recordAbandon(defaultProfile(), run, NOW);
    expect(r.summary).toMatchObject({ won: false, killer: null, troupe: 'empereur', altitude: 1, mode: 'normal', etage: 1 });
    expect(r.profile.stats).toMatchObject({ runs: 1, wins: 0 });
    expect(r.profile.stats.troupeRuns.empereur).toBe(1);
    expect(r.profile.history).toHaveLength(1);
    // The run given in is not touched.
    expect(run.phase).toBe('branch');
  });

  it('leaves a run that already ended alone', () => {
    const run = withPhase(started('meta-abandon-ended'), { phase: 'lost' });
    const profile = defaultProfile();
    const r = recordAbandon(profile, run, NOW);
    expect(r.summary).toBeNull();
    expect(r.profile).toBe(profile);
  });

  it('closes the daily of the day as lost', () => {
    const key = localDateKey(NOW);
    const r = recordAbandon(defaultProfile(), started(dailySeed(key), 'daily'), NOW);
    expect(r.profile.daily.history[key]).toMatchObject({ won: false, etage: 1 });
    expect(r.profile.stats).toMatchObject({ dailyPlayed: 1, dailyWon: 0 });
    expect(canPlayDaily(r.profile, NOW)).toBe(false);
  });

  it('does not award achievements that need the run to be lost', () => {
    const lostOnly: AchievementDef = { id: 'fall', name: 'Fall', desc: '', art: 'x', test: (c) => c.ended === 'lost' };
    const always: AchievementDef = { id: 'runs_1', name: 'Runs', desc: '', art: 'x', test: (c) => c.profile.stats.runs >= 1 };
    setAchievementDefs([lostOnly, always]);
    const r = recordAbandon(defaultProfile(), started('meta-abandon-ach'), NOW);
    expect(r.earned.map((a) => a.id)).toEqual(['runs_1']);
    expect(r.profile.achievements).toEqual(['runs_1']);
  });
});
