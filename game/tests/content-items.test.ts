import { describe, expect, it } from 'vitest';
import { act, altitudeQuotaMult, branchQuota, branchReward, newRun, openShop, REG, upgradeDef, type RunState } from '../src/core';
import { ALL_B, base, boardFrom, cell, chain, expectConsistent, hugeQuota, line, score, start, useItem } from './content-kit';

const KINDS = ['banane', 'fraise', 'raisin', 'kiwi', 'myrtille', 'orange', 'cerise', 'ananas'];
const count = (run: RunState, kind: string): number => run.deck.filter((t) => t.kind === kind).length;

describe('items: engrais and ruses', () => {
  it('an Engrais raises one kind by one level', () => {
    for (const kind of KINDS) {
      const run = start({ map: true });
      run.kinds = KINDS;
      const out = useItem(run, `engrais_${kind}`).run;
      expect(out.kindLevels[kind]).toBe(2);
    }
  });

  it('tornade deals the board again', () => {
    const run = start();
    const before = run.b!.board.map((t) => t!.id);
    const out = useItem(run, 'tornade').run;
    expect(out.b!.board.map((t) => t!.id)).not.toEqual(before);
    expectConsistent(out);
  });

  it('sablier and lance-pierre add to this branch only', () => {
    const run = start();
    expect(useItem(run, 'sablier').run.b!.movesLeft).toBe(6);
    expect(useItem(run, 'lance_pierre').run.b!.tossesLeft).toBe(5);
    expect(() => useItem(start({ map: true }), 'sablier')).toThrow();
  });

  it('seve doree doubles the next chain only', () => {
    let run = start();
    hugeQuota(run);
    boardFrom(run, ALL_B);
    const plain = score(run, line(2, 0, 3)).score;
    run = useItem(run, 'seve_doree').run;
    expect(run.b!.nextX).toBe(2);
    expect(score(run, line(2, 0, 3)).score).toBe(plain * 2);
    run = chain(run, line(2, 0, 3)).run;
    expect(run.b!.nextX).toBe(1);
  });
});

describe('items: greffes', () => {
  it('bouture adds 3 fruits of the chosen kind, machette removes 4', () => {
    const run = start({ map: true });
    const grown = useItem(run, 'bouture', { kind: 'kiwi' }).run;
    expect(count(grown, 'kiwi')).toBe(13);
    const cut = useItem(grown, 'machette', { kind: 'kiwi' }).run;
    expect(count(cut, 'kiwi')).toBe(9);
    expect(() => useItem(run, 'bouture', { kind: 'cerise' })).toThrow();
  });

  it('machette and élagage refuse to leave the verger too small for the board', () => {
    const run = start({ map: true });
    run.deck.length = 38;
    expect(() => useItem(run, 'machette', { kind: 'kiwi' })).toThrow();
    const branch = start();
    branch.deck.length = 39;
    expect(() => useItem(branch, 'elagage', { cells: [0] })).not.toThrow();
    branch.deck.length = 38;
    expect(() => useItem(branch, 'elagage', { cells: [0] })).toThrow();
  });

  it('pinceau turns the other fruits into the first one’s kind for good', () => {
    const run = start();
    boardFrom(run, ['bfrkmb', ...ALL_B.slice(1)]);
    const ids = [0, 1, 2].map((c) => run.b!.board[c]!.id);
    const out = useItem(run, 'pinceau', { cells: [0, 1, 2] }).run;
    expect([0, 1, 2].map((c) => out.b!.board[c]!.kind)).toEqual(['banane', 'banane', 'banane']);
    expect(ids.map((id) => out.deck.find((t) => t.id === id)!.kind)).toEqual(['banane', 'banane', 'banane']);
    expect(() => useItem(run, 'pinceau', { cells: [0] })).toThrow();
  });

  it('élagage destroys the chosen fruits from the verger', () => {
    const run = start();
    const ids = [4, 5, 6].map((c) => run.b!.board[c]!.id);
    const out = useItem(run, 'elagage', { cells: [4, 5, 6] }).run;
    expect(out.deck).toHaveLength(run.deck.length - 3);
    for (const id of ids) expect(out.deck.some((t) => t.id === id)).toBe(false);
    expectConsistent(out);
    expect(() => useItem(run, 'elagage', { cells: [0, 1, 2, 3] })).toThrow();
  });

  it('clonage copies kind, mod and bonus twice', () => {
    const run = start();
    boardFrom(run, ALL_B, { [cell(2, 2)]: 'dore' });
    run.b!.board[cell(2, 2)]!.bonus = 8;
    run.deck.find((t) => t.id === run.b!.board[cell(2, 2)]!.id)!.bonus = 8;
    const out = useItem(run, 'clonage', { cells: [cell(2, 2)] }).run;
    const copies = out.deck.filter((t) => t.mod === 'dore' && t.bonus === 8);
    expect(copies).toHaveLength(3);
    expect(out.deck).toHaveLength(run.deck.length + 2);
    expectConsistent(out);
  });

  const APPLICATORS: [string, string, number][] = [
    ['dorure', 'dore', 2], ['arrosoir', 'juteux', 3], ['piment', 'epice', 2], ['glacon', 'givre', 1],
    ['jumelage', 'jumeau', 2], ['petard', 'explosif', 1], ['mue', 'cameleon', 1], ['graine', 'murissant', 2],
  ];
  for (const [id, mod, max] of APPLICATORS) {
    it(`${id} applies ${mod} to up to ${max} board fruit(s), for good`, () => {
      const run = start();
      boardFrom(run, ALL_B);
      const cells = Array.from({ length: max }, (_, i) => i);
      const ids = cells.map((c) => run.b!.board[c]!.id);
      const out = useItem(run, id, { cells }).run;
      for (const c of cells) expect(out.b!.board[c]!.mod).toBe(mod);
      for (const tid of ids) expect(out.deck.find((t) => t.id === tid)!.mod).toBe(mod);
      expect(() => useItem(run, id, { cells: Array.from({ length: max + 1 }, (_, i) => i) })).toThrow();
      expect(() => useItem(run, id, { cells: [] })).toThrow();
    });
  }

  it('every registered item is covered by the tests above', () => {
    const covered = new Set(['tornade', 'sablier', 'lance_pierre', 'seve_doree', 'bouture', 'machette', 'pinceau', 'elagage', 'clonage', ...APPLICATORS.map((a) => a[0]), ...KINDS.map((k) => `engrais_${k}`)]);
    expect([...REG.items.keys()].filter((id) => !covered.has(id))).toEqual([]);
    expect(REG.items.size).toBe(covered.size);
  });
});

describe('aménagements', () => {
  const apply = (id: string, run: RunState = start({ map: true })): RunState => {
    upgradeDef(id).apply(run);
    return run;
  };

  it('adds Cueillettes, Balancers, slots and shop room', () => {
    expect(apply('hamac').base.moves).toBe(6);
    expect(apply('hamac_double').base.moves).toBe(6);
    expect(apply('catapulte').base.tosses).toBe(4);
    expect(apply('autel').totemSlots).toBe(6);
    expect(apply('grand_autel').totemSlots).toBe(6);
    expect(apply('besace').itemSlots).toBe(3);
    expect(apply('etal').eco.shopSlots).toBe(4);
    expect(apply('grand_panier').base.tossSize).toBe(7);
    expect(apply('coffre_fort').eco.interestCap).toBe(10);
  });

  it('the second tiers need the first', () => {
    expect(upgradeDef('hamac_double').requires).toBe('hamac');
    expect(upgradeDef('grand_autel').requires).toBe('autel');
    const run = start({ map: true });
    for (let i = 0; i < 40; i++) {
      openShop(run);
      const up = run.shop!.upgrade;
      if (up && up.type === 'upgrade') expect(['hamac_double', 'grand_autel']).not.toContain(up.upgrade);
    }
  });

  it('bon de réduction lowers prices, already on the shelf too', () => {
    const run = start({ map: true });
    openShop(run);
    const before = [...run.shop!.offers, ...run.shop!.packs].map((o) => o.cost);
    apply('bon_reduction', run);
    const after = [...run.shop!.offers, ...run.shop!.packs].map((o) => o.cost);
    expect(after).toEqual(before.map((c) => Math.max(1, c - 1)));
    expect(run.eco.discount).toBe(-1);
  });

  it('relance offerte makes the first reroll free', () => {
    const run = start({ map: true });
    apply('relance_offerte', run);
    openShop(run);
    const noix = run.noix;
    run.phase = 'shop';
    const out = act(run, { a: 'reroll' }).run;
    expect(out.noix).toBe(noix);
    expect(out.shop!.freeRerolls).toBe(0);
  });
});

describe('troupes', () => {
  it('every troupe starts a run with a deck that fills the board', () => {
    for (const troupe of REG.troupes.keys()) {
      for (const altitude of [0, 4, 8]) {
        const run = start({ troupe, altitude });
        expect(run.phase).toBe('branch');
        expect(run.deck.length).toBeGreaterThanOrEqual(run.b!.rules.cols * run.b!.rules.rows);
        expect(run.b!.board.every(Boolean)).toBe(true);
        expectConsistent(run);
      }
    }
  });

  const make = (troupe: string, altitude = 0): RunState => newRun({ seed: 'troupe', mode: 'normal', troupe, altitude });

  it('lion doré: +10 noix, 3 Dorés, interest cap 8', () => {
    const run = make('lion_dore');
    expect([run.noix, run.eco.interestCap, run.deck.filter((t) => t.mod === 'dore').length]).toEqual([14, 8, 3]);
  });

  it('pinché: 4 kinds × 12, 4 Cueillettes', () => {
    const run = make('pinche');
    expect(run.kinds).toHaveLength(4);
    expect(run.deck).toHaveLength(48);
    expect(run.base.moves).toBe(4);
    for (const kind of run.kinds) expect(count(run, kind)).toBe(12);
  });

  it('mains dorées: +2 Balancers, 7 fruits, 4 slots, no second Grand panier', () => {
    const run = make('mains_dorees');
    expect([run.base.tosses, run.base.tossSize, run.totemSlots]).toEqual([5, 7, 4]);
    expect(run.upgrades).toContain('grand_panier');
  });

  it('bicolore: 6 kinds × 8 at level 2', () => {
    const run = make('bicolore');
    expect(run.kinds).toHaveLength(6);
    expect(run.deck).toHaveLength(48);
    expect(Object.values(run.kindLevels)).toEqual([2, 2, 2, 2, 2, 2]);
  });

  it('goeldi: 7×7, 5 kinds × 14, quotas +30 %', () => {
    const run = make('goeldi');
    expect([run.base.cols, run.base.rows, run.deck.length]).toEqual([7, 7, 70]);
    expect(branchQuota(run, 0)).toBe(Math.round(300 * 1.3));
  });

  it('moustaches: 7 slots, one random commun totem, everything costs 1 more', () => {
    const run = make('moustaches');
    expect(run.totemSlots).toBe(7);
    expect(run.totems).toHaveLength(1);
    expect(REG.totems.get(run.totems[0].id)!.rarity).toBe('commun');
    expect(run.eco.discount).toBe(1);
  });
});

describe('altitudes', () => {
  const at = (n: number): RunState => newRun({ seed: 'alt', mode: 'normal', troupe: 'empereur', altitude: n });

  it('has 8 levels', () => {
    expect(REG.altitudes).toHaveLength(8);
  });

  it('is cumulative', () => {
    expect(altitudeQuotaMult(1)).toBeCloseTo(1.15);
    expect(branchQuota(at(1), 0)).toBe(350);
    expect(branchReward(at(2), 0)).toBe(2);
    expect(branchReward(at(1), 0)).toBe(3);
    expect(branchQuota(at(3), 2) / branchQuota(at(2), 2)).toBeCloseTo(1.25, 1);
    expect(at(4).eco.discount).toBe(1);
    expect(at(4).base.tosses).toBe(3);
    expect(at(5).base.tosses).toBe(2);
    expect(at(5).eco.interestCap).toBe(5);
    expect(at(6).eco.interestCap).toBe(3);
    expect(altitudeQuotaMult(7)).toBeCloseTo(1.15 * 1.2);
    expect(at(7).totemSlots).toBe(5);
    expect(at(8).totemSlots).toBe(4);
  });

  it('keeps base values intact at altitude 0', () => {
    const run = at(0);
    expect([run.eco.discount, run.base.tosses, run.totemSlots, run.eco.interestCap]).toEqual([0, 3, 5, 5]);
    expect(base(3).p).toBe(25);
  });
});
