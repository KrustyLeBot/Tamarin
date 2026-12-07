import { describe, expect, it } from 'vitest';
import { REG, type GameEvent, type RunState } from '../src/core';
import { defaultProfile } from '../src/meta/profile';
import { recordAction } from '../src/meta/record';
import type { AchievementCheck, Profile } from '../src/meta/types';
import { place, rest, scene, start, type Played, type Scene } from './content-kit';

const covered = new Set<string>();
const NOW = new Date(Date.UTC(2026, 11, 7));

const check = (patch: (p: Profile) => void = () => {}, run: RunState | null = null, events: GameEvent[] = [], ended: AchievementCheck['ended'] = null): AchievementCheck => {
  const profile = defaultProfile();
  patch(profile);
  return { profile, run, events, ended };
};
const passes = (id: string, c: AchievementCheck): boolean => REG.achievements.get(id)!.test(c);

/** Earns from the state after one action, as the game does it. */
const earnedBy = (before: RunState, played: Played, profile = defaultProfile()): string[] =>
  recordAction(profile, before, played.run, played.events, NOW).earned.map((a) => a.id);

describe('achievements: statistics', () => {
  const stat: [string, (p: Profile) => void, (p: Profile) => void][] = [
    ['feast_2', (p) => void (p.stats.mostEaters = 2), (p) => void (p.stats.mostEaters = 1)],
    ['feast_3', (p) => void (p.stats.mostEaters = 3), (p) => void (p.stats.mostEaters = 2)],
    ['feast_4', (p) => void (p.stats.mostEaters = 4), (p) => void (p.stats.mostEaters = 3)],
    ['feast_5', (p) => void (p.stats.mostEaters = 5), (p) => void (p.stats.mostEaters = 4)],
    ['score_1k', (p) => void (p.stats.bestFeast = 1000), (p) => void (p.stats.bestFeast = 999)],
    ['score_10k', (p) => void (p.stats.bestFeast = 10_000), (p) => void (p.stats.bestFeast = 9999)],
    ['score_100k', (p) => void (p.stats.bestFeast = 100_000), (p) => void (p.stats.bestFeast = 99_999)],
    ['score_1m', (p) => void (p.stats.bestFeast = 1_000_000), (p) => void (p.stats.bestFeast = 999_999)],
    ['boss_1', (p) => void (p.stats.bossesBeaten = 1), () => {}],
    ['boss_5', (p) => void (p.stats.bossesBeaten = 5), (p) => void (p.stats.bossesBeaten = 4)],
    ['boss_25', (p) => void (p.stats.bossesBeaten = 25), (p) => void (p.stats.bossesBeaten = 24)],
    ['etage_3', (p) => void (p.stats.highestEtage = 3), (p) => void (p.stats.highestEtage = 2)],
    ['etage_5', (p) => void (p.stats.highestEtage = 5), (p) => void (p.stats.highestEtage = 4)],
    ['etage_8', (p) => void (p.stats.highestEtage = 8), (p) => void (p.stats.highestEtage = 7)],
    ['first_climb', (p) => void (p.stats.wins = 1), () => {}],
    ['win_3', (p) => void (p.stats.wins = 3), (p) => void (p.stats.wins = 2)],
    ['win_10', (p) => void (p.stats.wins = 10), (p) => void (p.stats.wins = 9)],
    ['beyond', (p) => void (p.stats.endlessEtage = 12), (p) => void (p.stats.endlessEtage = 11)],
    ['runs_10', (p) => void (p.stats.runs = 10), (p) => void (p.stats.runs = 9)],
    ['alt_2', (p) => void (p.stats.troupeWins.lion_dore = 2), (p) => void (p.stats.troupeWins.lion_dore = 1)],
    ['alt_4', (p) => void (p.stats.troupeWins.empereur = 4), (p) => void (p.stats.troupeWins.empereur = 3)],
    ['alt_6', (p) => void (p.stats.troupeWins.empereur = 6), (p) => void (p.stats.troupeWins.empereur = 5)],
    ['alt_8', (p) => void (p.stats.troupeWins.empereur = 8), (p) => void (p.stats.troupeWins.empereur = 7)],
    ['all_troupes', (p) => { for (const id of REG.troupes.keys()) p.stats.troupeWins[id] = 0; }, (p) => { p.stats.troupeWins.empereur = 3; }],
    ['balancer_30', (p) => void (p.stats.tosses = 30), (p) => void (p.stats.tosses = 29)],
    ['balancer_100', (p) => void (p.stats.tosses = 100), (p) => void (p.stats.tosses = 99)],
    ['noix_500', (p) => void (p.stats.noixEarned = 500), (p) => void (p.stats.noixEarned = 499)],
    ['noix_5000', (p) => void (p.stats.noixEarned = 5000), (p) => void (p.stats.noixEarned = 4999)],
    ['bought_10', (p) => void (p.stats.totemsBought = 10), (p) => void (p.stats.totemsBought = 9)],
    ['sold_3', (p) => void (p.stats.totemsSold = 3), (p) => void (p.stats.totemsSold = 2)],
    ['items_20', (p) => void (p.stats.itemsUsed = 20), (p) => void (p.stats.itemsUsed = 19)],
    ['first_scare', (p) => void (p.stats.scares = 1), () => {}],
    ['fruit_salad', (p) => { for (const k of REG.kinds.keys()) p.stats.kindCounts[k] = 100; }, (p) => { for (const k of REG.kinds.keys()) p.stats.kindCounts[k] = 100; p.stats.kindCounts.kiwi = 99; }],
    ['daily_1', (p) => void (p.stats.dailyPlayed = 1), () => {}],
    ['daily_streak_3', (p) => void (p.daily.bestStreak = 3), (p) => void (p.daily.bestStreak = 2)],
    ['daily_streak_7', (p) => void (p.daily.bestStreak = 7), (p) => void (p.daily.bestStreak = 6)],
  ];

  it.each(stat)('%s needs exactly its threshold', (id, yes, no) => {
    covered.add(id);
    expect(passes(id, check(yes))).toBe(true);
    expect(passes(id, check(no))).toBe(false);
  });

  it('reads the best festin of the action itself, before the profile is updated', () => {
    const total: GameEvent = { t: 'total', pulpe: 100, zeste: 10, score: 1000, branchScore: 1000, quota: 1, eaters: 3 };
    expect(passes('score_1k', check(() => {}, null, [total]))).toBe(true);
    expect(passes('feast_3', check(() => {}, null, [total]))).toBe(true);
  });
});

describe('achievements: the run', () => {
  const R = start();
  it('Le cercle complet, Écureuil prévoyant, Trouvaille légendaire, Fruit surdoué', () => {
    covered.add('five_totems').add('rich_30').add('legend').add('kind_level_5');
    const run = start({ totems: ['gourmand', 'pressoir', 'regime', 'duvet', 'confiture'], noix: 30 });
    expect(passes('five_totems', check(() => {}, run))).toBe(true);
    expect(passes('rich_30', check(() => {}, run))).toBe(true);
    expect(passes('five_totems', check(() => {}, R))).toBe(false);
    expect(passes('rich_30', check(() => {}, R))).toBe(false);
    expect(passes('legend', check(() => {}, R))).toBe(false);
    expect(passes('legend', check(() => {}, start({ totems: ['reine'] })))).toBe(true);
    const lvl = structuredClone(R);
    lvl.kindLevels.banane = 5;
    expect(passes('kind_level_5', check(() => {}, lvl))).toBe(true);
    expect(passes('kind_level_5', check(() => {}, R))).toBe(false);
  });

  it('measures the verger: bonsaï at 14 or fewer, tentaculaire at 40 or more', () => {
    covered.add('deck_small').add('deck_big');
    const small = structuredClone(R);
    small.deck = small.deck.slice(0, 14);
    const big = structuredClone(R);
    for (let i = 0; i < 20; i++) big.deck.push({ id: 900 + i, kind: 'banane' });
    expect(passes('deck_small', check(() => {}, small))).toBe(true);
    expect(passes('deck_small', check(() => {}, R))).toBe(false);
    expect(passes('deck_big', check(() => {}, big))).toBe(true);
    expect(passes('deck_big', check(() => {}, R))).toBe(false);
  });
});

describe('achievements: the festin, from real days', () => {
  const day = (scn: Scene, play: (r: RunState) => Played, opts: Parameters<typeof scene>[1] = {}) => {
    const run = scene(scn, opts);
    return { run, played: play(run) };
  };
  const ids = (x: { run: RunState; played: Played }) => earnedBy(x.run, x.played);

  it('a festin of 2, 3 mangeurs', () => {
    const two = day({ tamarins: [[0, 0], [2, 0]], fruits: [{ at: [-1, 0], kind: 'fraise' }], hand: ['banane'] }, (r) => place(r, 0, [1, 0]));
    expect(ids(two)).toEqual(expect.arrayContaining(['feast_2']));
    expect(ids(two)).not.toContain('feast_3');
    const three = day(
      { tamarins: [[-2, 0], [2, -2], [0, 2]], fruits: [{ at: [-3, 0], kind: 'fraise' }, { at: [3, -3], kind: 'raisin' }], hand: ['banane'] },
      (r) => place(r, 0, [0, 3]),
    );
    expect(ids(three)).toEqual(expect.arrayContaining(['feast_2', 'feast_3', 'rainbow_feast', 'rim_feast']));
    expect(ids(three)).not.toContain('mono_feast');
    covered.add('rainbow_feast').add('rim_feast');
  });

  it('three fruits of one kind: Spécialité maison', () => {
    covered.add('mono_feast');
    const run = scene({
      tamarins: [[-2, 0], [2, -2], [0, 2]],
      fruits: [{ at: [-3, 0], kind: 'banane' }, { at: [3, -3], kind: 'banane' }],
      hand: ['banane'],
    });
    const played = place(run, 0, [0, 3]);
    const got = earnedBy(run, played);
    expect(got).toContain('mono_feast');
    expect(got).not.toContain('rainbow_feast');
  });

  it('a festin on a day of rest: Digestion', () => {
    covered.add('rest_feast');
    const { run, played } = day({ tamarins: [[0, 0]], fruits: [{ at: [1, 0], kind: 'banane' }], hand: ['banane'] }, rest);
    expect(earnedBy(run, played)).toContain('rest_feast');
    const none = day({ tamarins: [[0, 0]], hand: ['banane'] }, rest);
    expect(earnedBy(none.run, none.played)).not.toContain('rest_feast');
  });

  it('a slow fruit placed the day before: Bon à cueillir', () => {
    covered.add('slow_fruit');
    const old = day({ tamarins: [[0, 0]], fruits: [{ at: [1, 0], kind: 'kiwi' }], hand: ['banane'] }, (r) => place(r, 0, [-3, 3]));
    expect(earnedBy(old.run, old.played)).toContain('slow_fruit');
    // A slow fruit placed and eaten the same day (Arbre-monde) does not count.
    const same = day({ tamarins: [[0, 0]], hand: ['kiwi'] }, (r) => place(r, 0, [1, 0]), { totems: ['arbre_monde'] });
    expect(earnedBy(same.run, same.played)).not.toContain('slow_fruit');
    const quick = day({ tamarins: [[0, 0]], fruits: [{ at: [1, 0], kind: 'banane' }], hand: ['banane'] }, (r) => place(r, 0, [-3, 3]));
    expect(earnedBy(quick.run, quick.played)).not.toContain('slow_fruit');
  });

  it('a lone snack worth 500: Petit mais costaud (secret)', () => {
    covered.add('s_nibble').add('s_777');
    const events = (eaters: number, score: number): GameEvent[] => [{ t: 'total', pulpe: score, zeste: 1, score, branchScore: score, quota: 1, eaters }];
    expect(passes('s_nibble', check(() => {}, null, events(1, 500)))).toBe(true);
    expect(passes('s_nibble', check(() => {}, null, events(2, 500)))).toBe(false);
    expect(passes('s_nibble', check(() => {}, null, events(1, 499)))).toBe(false);
    expect(passes('s_777', check(() => {}, null, events(2, 777)))).toBe(true);
    expect(passes('s_777', check(() => {}, null, events(2, 778)))).toBe(false);
  });

  it('two fruits ripened by an Explosif: Réaction en chaîne (secret)', () => {
    covered.add('s_boom');
    const { run, played } = day({
      tamarins: [[0, 0]],
      fruits: [
        { at: [1, 0], kind: 'banane', mod: 'explosif' },
        { at: [2, -1], kind: 'kiwi', wait: 3 },
        { at: [1, 1], kind: 'raisin', wait: 2 },
      ],
      hand: ['banane'],
    }, (r) => place(r, 0, [-3, 3]));
    expect(played.events.some((e) => e.t === 'ripen')).toBe(true);
    expect(earnedBy(run, played)).toContain('s_boom');
    // Plain ripening at the end of the day is not an explosion.
    const calm = day({ tamarins: [[0, 0]], fruits: [{ at: [3, -3], kind: 'fraise', wait: 1 }, { at: [-3, 3], kind: 'fraise', wait: 1 }], hand: ['banane'] }, rest);
    expect(earnedBy(calm.run, calm.played)).not.toContain('s_boom');
  });
});

describe('achievements: branches', () => {
  const easy = (scn: Scene, opts: Parameters<typeof scene>[1] = {}) => {
    const run = scene(scn, opts);
    run.b!.quota = 1;
    return run;
  };

  it('Coup de maître: a branch won on the first day', () => {
    covered.add('perfect_first').add('first_branch');
    const run = easy({ tamarins: [[0, 0]], hand: ['banane'] });
    const played = place(run, 0, [1, 0]);
    expect(played.run.phase).toBe('reward');
    expect(earnedBy(run, played)).toEqual(expect.arrayContaining(['first_branch', 'perfect_first']));
    expect(earnedBy(run, played)).not.toContain('last_gasp');
  });

  it('In extremis: won on the last day, not before', () => {
    covered.add('last_gasp');
    const run = easy({ tamarins: [[0, 0]], hand: ['banane'] });
    run.b!.day = 9;
    run.b!.daysLeft = 1;
    const played = place(run, 0, [1, 0]);
    const got = earnedBy(run, played);
    expect(got).toContain('last_gasp');
    expect(got).not.toContain('perfect_first');
  });

  it('Surpuissant: five times the quota', () => {
    covered.add('overkill');
    const run = easy({ tamarins: [[0, 0]], hand: ['banane'] });
    run.b!.quota = 1;
    expect(earnedBy(run, place(run, 0, [1, 0]))).toContain('overkill');
    run.b!.quota = 8;
    expect(earnedBy(run, place(run, 0, [1, 0]))).not.toContain('overkill');
  });

  it('Sans filet: a predator beaten without a Balancer', () => {
    covered.add('no_toss');
    const run = easy({ tamarins: [[0, 0]], hand: ['banane'] }, { boss: 'paresseux' });
    run.b!.rules.ripen = 0;
    const played = place(run, 0, [1, 0]);
    expect(played.run.phase).toBe('reward');
    expect(earnedBy(run, played)).toEqual(expect.arrayContaining(['no_toss']));
    run.b!.tossesUsed = 1;
    expect(earnedBy(run, place(run, 0, [1, 0]))).not.toContain('no_toss');
    const plain = easy({ tamarins: [[0, 0]], hand: ['banane'] });
    expect(earnedBy(plain, place(plain, 0, [1, 0]))).not.toContain('no_toss');
  });

  it('Tête froide: a branch won while a tamarin is still frozen', () => {
    covered.add('win_frozen');
    const run = easy({ tamarins: [[0, 0], [2, 0]], hand: ['banane'] });
    run.b!.tamarins[1].scared = 5;
    const played = place(run, 0, [1, 0]);
    expect(played.run.phase).toBe('reward');
    expect(earnedBy(run, played)).toContain('win_frozen');
    const free = easy({ tamarins: [[0, 0], [2, 0]], hand: ['banane'] });
    expect(earnedBy(free, place(free, 0, [1, 0]))).not.toContain('win_frozen');
  });

  it('Premier Prédateur: the first one beaten', () => {
    covered.add('boss_1');
    const run = easy({ tamarins: [[0, 0]], hand: ['banane'] }, { boss: 'hibou' });
    expect(earnedBy(run, place(run, 0, [1, 0]))).toContain('boss_1');
  });

  it('Chute libre: lost at étage 1 (secret)', () => {
    covered.add('s_bad_start');
    const lost = start();
    lost.phase = 'lost';
    expect(passes('s_bad_start', check(() => {}, lost, [], 'lost'))).toBe(true);
    expect(passes('s_bad_start', check(() => {}, lost, [], null))).toBe(false);
    lost.etage = 2;
    expect(passes('s_bad_start', check(() => {}, lost, [], 'lost'))).toBe(false);
  });
});

describe('achievements: the registry', () => {
  it('has a test above for every achievement', () => {
    expect([...covered].sort()).toEqual([...REG.achievements.keys()].sort());
  });

  it('is false for everything on a fresh profile with no run', () => {
    for (const a of REG.achievements.values()) expect(a.test(check()), a.id).toBe(false);
  });

  it('keeps the ids of the achievements the earlier version unlocked content with', () => {
    for (const id of ['first_branch', 'boss_1', 'etage_3', 'etage_5', 'first_climb', 'win_3', 'balancer_100', 'alt_2', 'five_totems', 'perfect_first', 'last_gasp']) {
      expect(REG.achievements.has(id), id).toBe(true);
    }
  });

  it('tells how to earn each one in French, with a bold keyword', () => {
    for (const a of REG.achievements.values()) {
      expect(a.desc, a.id).toMatch(/\*\*.+\*\*|\.$/);
      expect(a.name.length, a.id).toBeGreaterThan(2);
    }
  });
});
