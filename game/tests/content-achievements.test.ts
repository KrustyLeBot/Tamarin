import { describe, expect, it } from 'vitest';
import { REG, makeTotem, type GameEvent, type RunState } from '../src/core';
import { stream } from '../src/core/rng';
import { defaultProfile } from '../src/meta/profile';
import type { AchievementCheck, Profile } from '../src/meta/types';
import { ALL_B, boardFrom, cell, cellsOf, chain, easyQuota, line, start } from './content-kit';

const earned = (id: string, check: Partial<AchievementCheck> & { stats?: Partial<Profile['stats']> }): boolean => {
  const profile = defaultProfile();
  Object.assign(profile.stats, check.stats);
  return REG.achievements.get(id)!.test({ profile, run: check.run ?? null, events: check.events ?? [], ended: check.ended ?? null });
};

const total = (over: Partial<Extract<GameEvent, { t: 'total' }>>): GameEvent => ({
  t: 'total', pulpe: 1, zeste: 1, score: 1, branchScore: 1, quota: 1, kind: 'banane', count: 3, length: 3, ...over,
});

const STATS: [string, Partial<Profile['stats']>][] = [
  ['chain_6', { longestChain: 6 }], ['chain_9', { longestChain: 9 }], ['chain_12', { longestChain: 12 }], ['chain_16', { longestChain: 16 }], ['chain_20', { longestChain: 20 }],
  ['score_1k', { bestChain: 1000 }], ['score_10k', { bestChain: 10000 }], ['score_100k', { bestChain: 100000 }], ['score_1m', { bestChain: 1000000 }],
  ['boss_1', { bossesBeaten: 1 }], ['boss_5', { bossesBeaten: 5 }], ['boss_25', { bossesBeaten: 25 }],
  ['etage_3', { highestEtage: 3 }], ['etage_5', { highestEtage: 5 }], ['etage_8', { highestEtage: 8 }],
  ['first_climb', { wins: 1 }], ['win_3', { wins: 3 }], ['win_10', { wins: 10 }], ['beyond', { endlessEtage: 12 }], ['runs_10', { runs: 10 }],
  ['alt_2', { troupeWins: { empereur: 2 } }], ['alt_4', { troupeWins: { goeldi: 4 } }], ['alt_6', { troupeWins: { pinche: 6 } }], ['alt_8', { troupeWins: { bicolore: 8 } }],
  ['all_troupes', { troupeWins: Object.fromEntries([...REG.troupes.keys()].map((t) => [t, 0])) }],
  ['balancer_30', { tosses: 30 }], ['balancer_100', { tosses: 100 }], ['noix_500', { noixEarned: 500 }], ['noix_5000', { noixEarned: 5000 }],
  ['fruit_salad', { kindCounts: Object.fromEntries([...REG.kinds.keys()].map((k) => [k, 100])) }],
];

describe('achievements: statistics', () => {
  for (const [id, stats] of STATS) {
    it(`${id} is earned from its statistic only`, () => {
      expect(earned(id, { stats })).toBe(true);
      expect(earned(id, {})).toBe(false);
    });
  }

  it('win at altitude N needs a win that high, and all troupes needs all 7', () => {
    expect(earned('alt_4', { stats: { troupeWins: { empereur: 3 } } })).toBe(false);
    const six = Object.fromEntries([...REG.troupes.keys()].slice(1).map((t) => [t, 0]));
    expect(earned('all_troupes', { stats: { troupeWins: six } })).toBe(false);
  });
});

describe('achievements: from the run', () => {
  const withTotems = (ids: string[]): RunState => {
    const run = start({ map: true });
    ids.forEach((id) => run.totems.push(makeTotem(run, id, stream(run.rng, 'misc'))));
    return run;
  };

  it('counts totems, noix, levels and the verger', () => {
    expect(earned('five_totems', { run: withTotems(['gourmand', 'pressoir', 'radin', 'sprint', 'zigzag']) })).toBe(true);
    expect(earned('five_totems', { run: withTotems(['gourmand']) })).toBe(false);
    expect(earned('legend', { run: withTotems(['miroir']) })).toBe(true);
    expect(earned('legend', { run: withTotems(['gourmand']) })).toBe(false);
    const run = start({ map: true });
    run.noix = 30;
    expect(earned('rich_30', { run })).toBe(true);
    run.kindLevels.banane = 5;
    expect(earned('kind_level_5', { run })).toBe(true);
    expect(earned('deck_small', { run })).toBe(false);
    run.deck.length = 35;
    expect(earned('deck_small', { run })).toBe(true);
    expect(earned('s_tiny', { run })).toBe(false);
    run.deck.length = 25;
    expect(earned('s_tiny', { run })).toBe(true);
    expect(earned('deck_big', { run })).toBe(false);
    const big = start({ troupe: 'goeldi', map: true });
    big.deck.push(...big.deck.slice(0, 10).map((t, i) => ({ ...t, id: 1000 + i })));
    expect(earned('deck_big', { run: big })).toBe(true);
  });

  it('reads chains and branches from the events', () => {
    expect(earned('first_branch', { events: [{ t: 'branchWon' }] })).toBe(true);
    expect(earned('chain_6', { events: [total({ count: 6 })] })).toBe(true);
    expect(earned('score_1k', { events: [total({ score: 1500 })] })).toBe(true);
    expect(earned('s_777', { events: [total({ score: 777 })] })).toBe(true);
    expect(earned('s_777', { events: [total({ score: 778 })] })).toBe(false);
    expect(earned('s_banane', { events: [total({ count: 8 })] })).toBe(true);
    expect(earned('s_banane', { events: [total({ count: 8, kind: 'fraise' })] })).toBe(false);
    expect(earned('s_dead_board', { events: [{ t: 'reshuffle' }] })).toBe(true);
  });

  it('loses at étage 1 for the secret fall', () => {
    const run = start({ map: true });
    expect(earned('s_bad_start', { run, ended: 'lost' })).toBe(true);
    run.etage = 2;
    expect(earned('s_bad_start', { run, ended: 'lost' })).toBe(false);
    expect(earned('s_bad_start', { run: start({ map: true }), ended: 'won' })).toBe(false);
  });

  it('recognises shapes and branch feats from a real chain', () => {
    const play = (path: number[], setup?: (r: RunState) => void) => {
      const run = start();
      boardFrom(run, ALL_B);
      easyQuota(run);
      setup?.(run);
      const out = chain(run, path);
      return { run: out.run, events: out.events, ended: null } as const;
    };
    const loop = play(cellsOf([[1, 1], [1, 2], [1, 3], [2, 3], [2, 2], [2, 1]]));
    expect(earned('loop', loop)).toBe(true);
    expect(earned('loop', play(line(2, 0, 6)))).toBe(false);
    expect(earned('straight_6', play(line(2, 0, 6)))).toBe(true);
    expect(earned('straight_6', play(line(2, 0, 5)))).toBe(false);
    expect(earned('perfect_first', play(line(2, 0, 3)))).toBe(true);
    expect(earned('perfect_first', play(line(2, 0, 3), (r) => { r.b!.moveIndex = 2; r.b!.movesLeft = 3; }))).toBe(false);
    expect(earned('last_gasp', play(line(2, 0, 3), (r) => { r.b!.movesLeft = 1; r.b!.moveIndex = 4; }))).toBe(true);
    expect(earned('last_gasp', play(line(2, 0, 3)))).toBe(false);
    expect(earned('overkill', play(line(2, 0, 3)))).toBe(true);
    expect(earned('overkill', play(line(2, 0, 3), (r) => { r.b!.quota = 100; }))).toBe(false);
    expect(cell(0, 0)).toBe(0);
  });

  it('earns each final from the predator branch it clears', () => {
    for (const [boss, id] of [['braconnier', 'final_braconnier'], ['deforestation', 'final_deforestation'], ['secheresse', 'final_secheresse']] as const) {
      const run = start({ boss });
      boardFrom(run, ALL_B);
      easyQuota(run);
      const out = chain(run, line(2, 0, 3));
      expect(earned(id, { run: out.run, events: out.events })).toBe(true);
      for (const other of ['final_braconnier', 'final_deforestation', 'final_secheresse']) {
        if (other !== id) expect(earned(other, { run: out.run, events: out.events })).toBe(false);
      }
    }
    expect(earned('boss_1', { events: [{ t: 'branchWon' }], run: start({ boss: 'ocelot' }) })).toBe(true);
  });
});
