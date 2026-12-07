import { describe, expect, it } from 'vitest';
import { act, openShop, pickFromPack, REG, type ItemUse, type RunState } from '../src/core';
import { cellOf, expectConsistent, feast, place, rest, scene, start, useItem, type Scene } from './content-kit';

const covered = new Set<string>();
const cover = (...ids: string[]): void => ids.forEach((id) => covered.add(id));

const HAND: Scene = { tamarins: [[0, 0]], hand: ['banane', 'fraise', 'kiwi'] };
const inHand = (run: RunState) => run.b!.hand.map((t) => ({ kind: t.kind, mod: t.mod }));
const deckOf = (run: RunState, id: number) => run.deck.find((t) => t.id === id)!;

describe('items: Engrais', () => {
  it.each([...REG.kinds.keys()])('Engrais à %s raises that kind by one level, everywhere', (kind) => {
    cover(`engrais_${kind}`);
    const run = start({ map: true });
    const used = useItem(run, `engrais_${kind}`);
    expect(used.run.kindLevels[kind]).toBe((run.kindLevels[kind] ?? 1) + 1);
    expect(used.run.items).toEqual([]);
  });

  it('adds 6 Pulpe to every fruit of the kind at the festin', () => {
    const run = scene({ tamarins: [[0, 0]], hand: ['banane'] });
    const fed = useItem(run, 'engrais_banane').run;
    expect(feast(place(fed, 0, [1, 0])).p).toBe(14);
  });

  it('is only offered for a kind of the verger', () => {
    const run = start({ map: true });
    openShop(run);
    for (let i = 0; i < 60; i++) {
      run.shop = null;
      openShop(run);
      for (const o of run.shop!.offers) {
        if (o.type === 'item' && o.item.startsWith('engrais_')) expect(run.kinds).toContain(o.item.slice('engrais_'.length));
      }
    }
  });

  it('is spread at once when picked from a pack', () => {
    const run = start({ map: true });
    openShop(run);
    run.shop!.open = { pack: 'pack_engrais', choices: [{ type: 'item', item: 'engrais_kiwi' }] };
    pickFromPack(run, 0);
    expect(run.kindLevels.kiwi).toBe(2);
    expect(run.items).toEqual([]);
  });
});

describe('items: Greffes', () => {
  const grafts: [string, string, number][] = [
    ['dorure', 'dore', 2], ['arrosoir', 'juteux', 3], ['piment', 'epice', 2], ['glacon', 'givre', 1], ['jumelage', 'jumeau', 2],
    ['petard', 'explosif', 1], ['mue', 'cameleon', 1], ['graine', 'murissant', 2], ['rosee', 'precoce', 2],
  ];

  it('covers every mod', () => {
    expect(grafts.map(([, mod]) => mod).sort()).toEqual([...REG.mods.keys()].sort());
  });

  it.each(grafts)('%s gives %s for good to up to %i fruit(s) of the hand', (id, mod, max) => {
    cover(id);
    const def = REG.items.get(id)!;
    expect(def).toMatchObject({ family: 'greffe', target: 'hand', maxTargets: max, where: 'branch' });
    const run = scene(HAND);
    const hand = run.b!.hand.map((t) => t.id);
    const picks = [0, 1, 2].slice(0, max);
    const used = useItem(run, id, { hand: picks });
    for (const i of picks) {
      const t = used.run.b!.hand.find((x) => x.id === hand[i]);
      // The hand is refilled, but a grafted fruit stays in it.
      expect(t?.mod, `${id} ${i}`).toBe(mod);
      expect(deckOf(used.run, hand[i]).mod).toBe(mod);
    }
    for (const i of [0, 1, 2].slice(max)) expect(deckOf(used.run, hand[i]).mod).toBeUndefined();
    expectConsistent(used.run);
    // For good: a new branch deals the grafted card with its mod.
    expect(used.run.deck.filter((t) => t.mod === mod).length).toBe(picks.length);
  });

  it('rejects too many targets, none, or an empty slot', () => {
    const run = scene(HAND);
    expect(() => useItem(run, 'glacon', { hand: [0, 1] })).toThrow();
    expect(() => useItem(run, 'glacon', { hand: [] })).toThrow();
    expect(() => useItem(run, 'glacon', {})).toThrow();
    expect(() => useItem(run, 'glacon', { hand: [7] })).toThrow();
  });

  it('replaces a mod the fruit already had, and scores as grafted', () => {
    const run = scene({ tamarins: [[0, 0]], hand: [{ kind: 'banane', mod: 'dore' }] });
    const used = useItem(run, 'arrosoir', { hand: [0] }).run;
    expect(used.b!.hand[0].mod).toBe('juteux');
    expect(feast(place(used, 0, [1, 0])).p).toBe(8 + 15);
  });

  it('can only be used during a branch', () => {
    const run = start({ map: true });
    expect(() => useItem(run, 'dorure', { hand: [0] })).toThrow(/branche/);
  });
});

describe('items: Ruses', () => {
  it('Coup de soleil ripens every fruit on the clearing', () => {
    cover('soleil');
    const run = scene({ tamarins: [[-3, 0]], fruits: [{ at: [3, -3], kind: 'kiwi', wait: 3 }, { at: [0, 3], kind: 'raisin', wait: 2 }], hand: ['banane'] });
    const used = useItem(run, 'soleil');
    expect(used.run.b!.fruits.filter(Boolean).map((f) => f!.wait)).toEqual([0, 0]);
    expect(used.events).toContainEqual({ t: 'ripen', cells: expect.arrayContaining([cellOf(run, [3, -3]), cellOf(run, [0, 3])]) });
    // Nothing to ripen: not usable.
    expect(() => useItem(scene({ tamarins: [[0, 0]], hand: ['banane'] }), 'soleil')).toThrow();
  });

  it('Clepsydre gives 2 more days', () => {
    cover('clepsydre');
    const run = scene(HAND);
    expect(useItem(run, 'clepsydre').run.b!.daysLeft).toBe(run.b!.daysLeft + 2);
  });

  it('Pioche removes up to 2 rocks', () => {
    cover('pioche');
    const run = scene({ ...HAND, rocks: [[2, 0], [-2, 1], [0, -3]] });
    const used = useItem(run, 'pioche', { cells: [cellOf(run, [2, 0]), cellOf(run, [0, -3])] });
    expect(used.run.b!.rocks.filter(Boolean)).toHaveLength(1);
    expect(used.run.b!.rocks[cellOf(run, [-2, 1])]).toBe(true);
    expect(() => useItem(run, 'pioche', { cells: [cellOf(run, [1, 0])] })).toThrow();
    expect(() => useItem(run, 'pioche', { cells: [1, 2, 3].map((i) => cellOf(run, [i, 0])) })).toThrow();
    expect(() => useItem(scene({ ...HAND }), 'pioche', { cells: [0] })).toThrow();
  });

  it('Balai takes up to 2 fruits off the clearing, back to the discard', () => {
    cover('balai');
    const run = scene({ ...HAND, tamarins: [[-3, 0]], fruits: [{ at: [3, -3], kind: 'banane' }, { at: [0, 3], kind: 'fraise' }, { at: [2, 1], kind: 'kiwi', wait: 3 }] });
    const used = useItem(run, 'balai', { cells: [cellOf(run, [3, -3]), cellOf(run, [2, 1])] });
    expect(used.run.b!.fruits.filter(Boolean)).toHaveLength(1);
    expect(used.run.b!.discard.length).toBe(run.b!.discard.length + 2);
    expectConsistent(used.run);
    expect(() => useItem(run, 'balai', { cells: [cellOf(run, [1, 1])] })).toThrow();
  });

  it('Sève dorée doubles the Zeste of the next festin only', () => {
    cover('seve_doree');
    const run = scene({ tamarins: [[0, 0]], hand: ['banane', 'banane'] });
    const used = useItem(run, 'seve_doree').run;
    expect(used.b!.nextX).toBe(2);
    const first = place(used, 0, [1, 0]);
    expect(feast(first)).toMatchObject({ p: 8, z: 2 });
    expect(first.events.some((e) => e.t === 'bonus')).toBe(true);
    expect(first.run.b!.nextX).toBe(1);
  });

  it('Élagage destroys fruits of the hand for good, down to 8 in the verger', () => {
    cover('elagage');
    const run = scene(HAND);
    const deck = run.deck.length;
    const used = useItem(run, 'elagage', { hand: [0, 1] });
    expect(used.run.deck.length).toBe(deck - 2);
    expectConsistent(used.run);
    expect(() => useItem(run, 'elagage', { hand: [0, 1, 2] })).toThrow();
    const thin = structuredClone(run);
    thin.deck = thin.deck.slice(0, 9);
    expect(() => useItem(thin, 'elagage', { hand: [0, 1] })).toThrow(/8/);
    const bare = structuredClone(run);
    bare.deck = bare.deck.slice(0, 8);
    expect(() => useItem(bare, 'elagage', { hand: [0] })).toThrow();
  });

  it('Marcotte copies a fruit of the hand into the verger, mod and bonus included', () => {
    cover('marcotte');
    const run = scene({ tamarins: [[0, 0]], hand: [{ kind: 'kiwi', mod: 'epice', bonus: 8 }, 'banane', 'banane'] });
    const used = useItem(run, 'marcotte', { hand: [0] }).run;
    expect(used.deck.length).toBe(run.deck.length + 1);
    const copy = used.deck[used.deck.length - 1];
    expect(copy).toMatchObject({ kind: 'kiwi', mod: 'epice', bonus: 8 });
    expect(used.b!.discard.find((t) => t.id === copy.id)).toMatchObject({ kind: 'kiwi', mod: 'epice', bonus: 8 });
    expectConsistent(used);
  });

  it('Berceuse thaws every tamarin', () => {
    cover('berceuse');
    const run = scene({ tamarins: [[0, 0], [2, 0]], hand: ['banane'] });
    expect(() => useItem(run, 'berceuse')).toThrow();
    run.b!.tamarins.forEach((t) => (t.scared = 2));
    const used = useItem(run, 'berceuse').run;
    expect(used.b!.tamarins.map((t) => t.scared)).toEqual([0, 0]);
  });

  it('Torche chases the hunters off the clearing', () => {
    cover('torche');
    expect(() => useItem(scene(HAND), 'torche')).toThrow();
    const run = start({ boss: 'jaguar' });
    expect(run.b!.hunters).toHaveLength(2);
    const used = useItem(run, 'torche');
    expect(used.run.b!.hunters).toHaveLength(0);
    expect(used.events).toContainEqual(expect.objectContaining({ t: 'bossAct', what: 'flee' }));
    expect(rest(used.run).events.some((e) => e.t === 'scare')).toBe(false);
  });

  it('Bouture brings in 3 fruits of a kind the verger lacks, also between branches', () => {
    cover('bouture');
    const run = start({ map: true });
    const used = useItem(run, 'bouture').run;
    expect(used.deck.length).toBe(run.deck.length + 3);
    const added = used.kinds.filter((k) => !run.kinds.includes(k));
    expect(added).toHaveLength(1);
    expect(used.deck.filter((t) => t.kind === added[0])).toHaveLength(3);
    expect(used.kindLevels[added[0]]).toBe(1);
    // In a branch the new cards wait in the discard.
    const inBranch = useItem(start(), 'bouture').run;
    expectConsistent(inBranch);
    // With every kind present it cannot be used.
    const full = structuredClone(run);
    full.kinds = [...REG.kinds.keys()];
    expect(() => useItem(full, 'bouture')).toThrow();
  });

  it('refuses to be used in the wrong phase, and stays in the pouch', () => {
    const run = start({ map: true });
    run.items.push('soleil');
    expect(() => act(run, { a: 'item', index: 0 })).toThrow(/branche/);
  });
});

describe('items: the registry', () => {
  it('has a test above for every item', () => {
    expect([...covered].sort()).toEqual([...REG.items.keys()].sort());
  });

  it('describes every target kind it asks for', () => {
    for (const d of REG.items.values()) {
      if (d.target === 'hand' || d.target === 'cells') expect(d.maxTargets, d.id).toBeGreaterThanOrEqual(1);
      expect(d.where === 'branch' || d.where === 'any').toBe(true);
    }
  });

  it('keeps the deck and the cards in play in step whatever item is used', () => {
    for (const d of REG.items.values()) {
      const run = start({ seed: `item-${d.id}`, boss: 'ocelot' });
      run.b!.rocks[cellOf(run, [2, 0])] = true;
      const use: ItemUse = { hand: [0].slice(0, d.maxTargets ?? 0), cells: [cellOf(run, [2, 0])], kind: 'banane' };
      if (d.canUse && !d.canUse(run)) continue;
      const played = act({ ...structuredClone(run), items: [d.id] }, { a: 'item', index: 0, use });
      expectConsistent(played.run);
      expect(played.run.items).toEqual([]);
    }
  });
});
