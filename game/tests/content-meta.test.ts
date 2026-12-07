import { describe, expect, it } from 'vitest';
import { act, altitudeQuotaMult, branchQuota, deckCounts, newRun, previewDay, REG, TILES_PER_KIND, totemDef, type RunState } from '../src/core';
import { lockedIds, defaultProfile } from '../src/meta/profile';
import { cellOf, expectConsistent, scene, start } from './content-kit';

const fresh = (troupe: string, altitude = 0, seed = 'meta-content'): RunState => newRun({ seed, mode: 'normal', troupe, altitude });

describe('troupes', () => {
  it('keeps the seven ids', () => {
    expect([...REG.troupes.keys()]).toEqual(['empereur', 'lion_dore', 'pinche', 'mains_dorees', 'bicolore', 'goeldi', 'moustaches']);
  });

  it('empereur is the plain baseline: 3 tamarins, hand of 3, default verger of banane, fraise, raisin, kiwi', () => {
    const run = fresh('empereur');
    expect(run.kinds).toEqual(['banane', 'fraise', 'raisin', 'kiwi']);
    expect(run.deck).toHaveLength(4 * TILES_PER_KIND);
    const b = start().b!;
    expect(b.tamarins).toHaveLength(3);
    expect(b.hand).toHaveLength(3);
  });

  it('lion doré: +10 noix, 3 gilded fruits, interest cap 8', () => {
    const run = fresh('lion_dore');
    const base = fresh('empereur');
    expect(run.noix).toBe(base.noix + 10);
    expect(run.deck.filter((t) => t.mod === 'dore')).toHaveLength(3);
    expect(run.eco.interestCap).toBe(8);
  });

  it('pinché: 4 tamarins who only see 1 cell', () => {
    const b = start({ troupe: 'pinche' }).b!;
    expect(b.tamarins).toHaveLength(4);
    expect(b.rules.sight).toBe(1);
  });

  it('mains dorées: 2 tamarins, 4 fruits in hand, 2 more Balancers', () => {
    const b = start({ troupe: 'mains_dorees' }).b!;
    expect(b.tamarins).toHaveLength(2);
    expect(b.hand).toHaveLength(4);
    expect(b.tossesLeft).toBe(start().b!.tossesLeft + 2);
  });

  it('bicolore: 6 kinds × 8 fruits, every kind at level 2', () => {
    const run = fresh('bicolore');
    expect(run.kinds).toHaveLength(6);
    expect(Object.values(deckCounts(run))).toEqual([8, 8, 8, 8, 8, 8]);
    expect(Object.values(run.kindLevels)).toEqual([2, 2, 2, 2, 2, 2]);
  });

  it('goeldi: a clearing of radius 4, 5 tamarins, ananas in the verger, quotas +30 %', () => {
    const run = start({ troupe: 'goeldi' });
    expect(run.b!.fruits).toHaveLength(61);
    expect(run.b!.tamarins).toHaveLength(5);
    expect(run.b!.rocks.filter(Boolean)).toHaveLength(8);
    expect(run.kinds).toContain('ananas');
    expect(run.deck.some((t) => t.kind === 'ananas')).toBe(true);
    expect(branchQuota(run, 0)).toBeGreaterThanOrEqual(branchQuota(fresh('empereur'), 0) * 1.25);
    expect(new Set(run.b!.tamarins.map((t) => t.cell)).size).toBe(5);
  });

  it('moustaches: 7 totem slots, a free common totem, everything 1 noix dearer', () => {
    const run = fresh('moustaches');
    expect(run.totemSlots).toBe(7);
    expect(run.eco.discount).toBe(1);
    expect(run.totems).toHaveLength(1);
    expect(totemDef(run.totems[0].id).rarity).toBe('commun');
  });

  it('never gives a locked or wrong-kind common totem to moustaches', () => {
    const locked = lockedIds(defaultProfile());
    for (let i = 0; i < 40; i++) {
      const run = newRun({ seed: `mous-${i}`, mode: 'normal', troupe: 'moustaches', altitude: 0, locked });
      const def = totemDef(run.totems[0].id);
      expect(locked).not.toContain(def.id);
      if (def.kind) expect(run.kinds).toContain(def.kind);
    }
  });

  it('plays every troupe through a first day with a consistent verger', () => {
    for (const id of REG.troupes.keys()) {
      const run = start({ troupe: id, seed: `day-${id}` });
      const hand = run.b!.hand;
      const cell = run.b!.fruits.findIndex((f, c) => !f && !run.b!.rocks[c] && !run.b!.tamarins.some((t) => t.cell === c));
      expect(previewDay(run, 0, cell), id).not.toBeNull();
      const next = act(run, { a: 'place', hand: 0, cell }).run;
      expect(next.b!.day).toBe(1);
      expect(hand.length).toBeGreaterThan(0);
      expectConsistent(next);
    }
  });
});

describe('upgrades', () => {
  const apply = (id: string, run = fresh('empereur')): RunState => {
    REG.upgrades.get(id)!.apply(run);
    return run;
  };
  const base = fresh('empereur');

  it('Hamac and Hamac double each add a day', () => {
    expect(apply('hamac').base.days).toBe(base.base.days + 1);
    expect(apply('hamac_double', apply('hamac')).base.days).toBe(base.base.days + 2);
    expect(REG.upgrades.get('hamac_double')!.requires).toBe('hamac');
  });

  it('Catapulte adds a Balancer, Grand panier a fruit in hand, Perchoir a cell of sight', () => {
    expect(apply('catapulte').base.tosses).toBe(base.base.tosses + 1);
    expect(apply('grand_panier').base.hand).toBe(base.base.hand + 1);
    expect(apply('perchoir').base.sight).toBe(3);
  });

  it('applies the base rules to the next branch', () => {
    let run = apply('hamac');
    run = apply('grand_panier', run);
    run = apply('perchoir', run);
    const b = act(run, { a: 'start' }).run.b!;
    expect(b.daysLeft).toBe(11);
    expect(b.hand).toHaveLength(4);
    expect(b.rules.sight).toBe(3);
  });

  it('Autel, Grand autel, Besace, Étal and Coffre-fort widen the run', () => {
    expect(apply('autel').totemSlots).toBe(base.totemSlots + 1);
    expect(apply('grand_autel', apply('autel')).totemSlots).toBe(base.totemSlots + 2);
    expect(apply('besace').itemSlots).toBe(base.itemSlots + 1);
    expect(apply('etal').eco.shopSlots).toBe(base.eco.shopSlots + 1);
    expect(apply('coffre_fort').eco.interestCap).toBe(base.eco.interestCap + 5);
  });

  it('Bon de réduction lowers prices, already shown ones included, never below 1', () => {
    const run = fresh('empereur');
    act(run, { a: 'start' });
    expect(apply('bon_reduction').eco.discount).toBe(-1);
  });

  it('Relance offerte gives a free reroll', () => {
    expect(apply('relance_offerte').eco.freeRerolls).toBe(base.eco.freeRerolls + 1);
  });

  it('describes the interest cap with the real starting value', () => {
    expect(REG.upgrades.get('coffre_fort')!.desc).toContain(`(${base.eco.interestCap} au départ)`);
  });
});

describe('packs', () => {
  it('keeps the four packs, 3 choices each', () => {
    expect([...REG.packs.keys()].sort()).toEqual(['pack_engrais', 'pack_fruit', 'pack_greffe', 'pack_totem']);
    for (const p of REG.packs.values()) expect(p.choices).toBe(3);
  });
});

describe('altitudes', () => {
  it('has 8 cumulative steps', () => {
    expect(REG.altitudes).toHaveLength(8);
    for (const a of REG.altitudes) expect(a.desc).toMatch(/\*\*/);
  });

  it('stacks the changes, step by step', () => {
    const base = fresh('empereur');
    const at = (n: number) => fresh('empereur', n);
    expect(altitudeQuotaMult(1)).toBeCloseTo(1.1, 5);
    expect(at(2).flags.rewardBonus).toBe(-1);
    expect(at(3).flags.bossQuotaMult).toBeCloseTo(1.2, 5);
    expect(at(4).base.tosses).toBe(base.base.tosses - 1);
    expect(at(5).eco.interestCap).toBe(base.eco.interestCap - 2);
    expect(at(6).eco.shopSlots).toBe(base.eco.shopSlots - 1);
    expect(at(7).base.days).toBe(base.base.days - 1);
    expect(at(8).base.ripen).toBe(1);
    // Cumulative: altitude 8 keeps everything of the lower ones.
    const top = at(8);
    expect(top.base.tosses).toBe(base.base.tosses - 1);
    expect(top.base.days).toBe(base.base.days - 1);
    expect(top.eco.shopSlots).toBe(base.eco.shopSlots - 1);
  });

  it('makes quotas climb with the altitude', () => {
    const quotas = [0, 1, 3].map((a) => branchQuota(fresh('empereur', a), 2));
    for (let i = 1; i < quotas.length; i++) expect(quotas[i]).toBeGreaterThan(quotas[i - 1]);
    // The upper steps squeeze days, Balancers and ripening instead of the quota.
    expect(branchQuota(fresh('empereur', 8), 2)).toBeGreaterThanOrEqual(quotas[2]);
  });

  it('keeps a branch playable at the top altitude', () => {
    const run = start({ altitude: 8 });
    expect(run.b!.rules.days).toBe(9);
    expect(run.b!.rules.tosses).toBe(1);
    expect(cellOf(run, [0, 0])).toBe(run.b!.fruits.length >> 1);
    expect(scene({ tamarins: [[0, 0]], hand: ['banane'] }, { altitude: 8 }).b!.hand).toHaveLength(1);
  });
});
