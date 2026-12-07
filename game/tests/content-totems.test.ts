import { describe, expect, it } from 'vitest';
import { act, previewDay, REG, totemDef, totemSellValue, type RunState } from '../src/core';
import {
  cellOf, expectConsistent, feast, noFeast, place, rest, scene, start, step, totalOf, type Axial, type Played, type Scene,
} from './content-kit';

/** Ids the tests exercise: the registry must be fully covered. */
const covered = new Set<string>();
const cover = (...ids: string[]): void => ids.forEach((id) => covered.add(id));

// ---------------------------------------------------------------- scenes
// All on the radius-3 clearing, no rock unless listed, tamarins moving in the order given.

/** One tamarin at the center, one ripe banane placed next to it: p 8, z 1. */
const SOLO: Scene = { tamarins: [[0, 0]], hand: ['banane'] };
const soloPlay = (totems: string[], scn: Scene = {}, opts: Parameters<typeof scene>[1] = {}): Played => {
  const run = scene({ ...SOLO, ...scn }, { totems, ...opts });
  return place(run, 0, [1, 0]);
};

/**
 * One tamarin at the center and a ripe fruit of `kind` next to it; the day's fruit goes far from
 * everybody, so the festin is the lone fruit.
 */
const eatsOne = (kind: string, totems: string[], extra: Partial<Scene['fruits'] extends (infer F)[] | undefined ? F : never> = {}): Played => {
  const run = scene({ tamarins: [[0, 0]], fruits: [{ at: [1, 0], kind, ...extra }], hand: ['banane'] }, { totems });
  return place(run, 0, [-3, 3]);
};

/** Two tamarins, a fraise (12) and a banane (8): 2 eaters, p 20, z 2. */
const TWO: Scene = { tamarins: [[0, 0], [2, 0]], fruits: [{ at: [-1, 0], kind: 'fraise' }], hand: ['banane'] };
const twoPlay = (totems: string[], scn: Scene = {}) => place(scene({ ...TWO, ...scn }, { totems }), 0, [1, 0]);

/** Three tamarins on three rim fruits: fraise, raisin, banane. p 36, z 4, 3 kinds. */
const THREE: Scene = {
  tamarins: [[-2, 0], [2, -2], [0, 2]],
  fruits: [{ at: [-3, 0], kind: 'fraise' }, { at: [3, -3], kind: 'raisin' }],
  hand: ['banane'],
};
const threeRun = (totems: string[], scn: Scene = {}) => scene({ ...THREE, ...scn }, { totems });
const threePlay = (totems: string[], scn: Scene = {}) => place(threeRun(totems, scn), 0, [0, 3]);

const without = (p: Played) => feast(p);

describe('totems: baseline scenes', () => {
  it('scores the scenes the other tests build on', () => {
    expect(feast(soloPlay([]))).toMatchObject({ p: 8, z: 1, eaters: 1, score: 8 });
    expect(feast(twoPlay([]))).toMatchObject({ p: 20, z: 2, eaters: 2, score: 40 });
    expect(feast(threePlay([]))).toMatchObject({ p: 36, z: 4, eaters: 3, score: 144 });
  });
});

describe('totems: flat Pulpe and Zeste', () => {
  it('Gourmand adds 2 Zeste, Pressoir 20 Pulpe', () => {
    cover('gourmand', 'pressoir');
    expect(feast(soloPlay(['gourmand']))).toMatchObject({ p: 8, z: 3 });
    expect(feast(soloPlay(['pressoir']))).toMatchObject({ p: 28, z: 1 });
  });
});

describe('totems: one kind', () => {
  const cases: [string, string, { p: number; z: number }][] = [
    ['regime', 'banane', { p: 8, z: 3 }],
    ['confiture', 'fraise', { p: 22, z: 1 }],
    ['vendange', 'raisin', { p: 16, z: 3 }],
    ['duvet', 'kiwi', { p: 32, z: 1 }],
    ['couronne', 'ananas', { p: 30, z: 1.5 }],
    ['bouquet', 'cerise', { p: 10, z: 4 }],
    ['muffin', 'myrtille', { p: 32, z: 1 }],
    ['zesteur', 'orange', { p: 18, z: 4 }],
  ];
  it.each(cases)('%s rewards its own kind (%s) only', (id, kind, expected) => {
    cover(id);
    expect(feast(eatsOne(kind, [id]))).toMatchObject(expected);
    const other = kind === 'banane' ? 'fraise' : 'banane';
    const base = feast(eatsOne(other, []));
    expect(feast(eatsOne(other, [id]))).toMatchObject({ p: base.p, z: base.z });
  });

  it('is only offered when the verger grows the kind', () => {
    const kindTotems = [...REG.totems.values()].filter((t) => t.kind);
    expect(kindTotems.length).toBe(8);
    const run = start({ seed: 'gate', map: true });
    for (const def of kindTotems) expect(run.kinds.includes(def.kind!)).toBe(['banane', 'fraise', 'raisin', 'kiwi'].includes(def.kind!));
  });
});

describe('totems: size of the festin', () => {
  it('Appétit d’oiseau needs exactly 2 eaters', () => {
    cover('appetit');
    expect(feast(twoPlay(['appetit']))).toMatchObject({ p: 20, z: 5 });
    expect(feast(soloPlay(['appetit'])).z).toBe(1);
    expect(feast(threePlay(['appetit'])).z).toBe(4);
  });

  it('Grande faim needs 3 eaters or more', () => {
    cover('grande_faim');
    expect(feast(threePlay(['grande_faim'])).z).toBe(8);
    expect(feast(twoPlay(['grande_faim'])).z).toBe(2);
  });

  it('Banquet needs 4 eaters, which a Jumeau fruit provides', () => {
    cover('banquet');
    const twin = { kind: 'banane', mod: 'jumeau' };
    const four = feast(threePlay(['banquet'], { hand: [twin] }));
    expect(four).toMatchObject({ eaters: 4, z: 14 });
    expect(feast(threePlay(['banquet'])).z).toBe(4);
  });

  it('Loup solitaire multiplies a lone snack by 4', () => {
    cover('loup');
    expect(feast(soloPlay(['loup'])).z).toBe(4);
    expect(feast(twoPlay(['loup'])).z).toBe(2);
  });

  it('Reine des festins scales with the number of eaters from 3', () => {
    cover('reine');
    expect(feast(threePlay(['reine'])).z).toBe(10);
    expect(feast(threePlay(['reine'], { hand: [{ kind: 'banane', mod: 'jumeau' }] })).z).toBe(7 * 3);
    expect(feast(twoPlay(['reine'])).z).toBe(2);
  });

  it('Cueilleur pays a noix for a festin of 3', () => {
    cover('cueilleur');
    const run = threeRun(['cueilleur']);
    const played = place(run, 0, [0, 3]);
    expect(played.run.noix).toBe(run.noix + 1);
    expect(place(scene({ ...TWO }, { totems: ['cueilleur'] }), 0, [1, 0]).run.noix).toBe(run.noix);
  });

  it('Mine d’or pays 3 noix for a festin of 3', () => {
    cover('mine');
    const run = threeRun(['mine']);
    expect(place(run, 0, [0, 3]).run.noix).toBe(run.noix + 3);
  });
});

describe('totems: same fruit and assortment', () => {
  const bananas: Scene = { fruits: [{ at: [-1, 0], kind: 'banane' }] };

  it('Monoculture doubles the Zeste of a festin of one kind', () => {
    cover('monoculture');
    expect(feast(twoPlay([], bananas))).toMatchObject({ p: 16, z: 3 });
    expect(feast(twoPlay(['monoculture'], bananas))).toMatchObject({ p: 16, z: 6 });
    expect(feast(twoPlay(['monoculture'])).z).toBe(2);
  });

  it('Assortiment multiplies by 1.6 for each kind after the first', () => {
    cover('assortiment');
    expect(feast(threePlay(['assortiment'])).z).toBeCloseTo(4 * 2.56, 5);
    expect(feast(twoPlay(['assortiment'])).z).toBeCloseTo(2 * 1.6, 5);
    expect(feast(twoPlay(['assortiment'], bananas)).z).toBe(3);
  });
});

describe('totems: timing', () => {
  const at = (day: number, daysLeft: number) => (run: RunState): RunState => {
    run.b!.day = day;
    run.b!.daysLeft = daysLeft;
    return run;
  };
  const playAt = (totems: string[], day: number, daysLeft: number): Played => {
    const run = at(day, daysLeft)(scene(SOLO, { totems }));
    return place(run, 0, [1, 0]);
  };

  it('Lève-tôt only helps during the first 3 days', () => {
    cover('leve_tot');
    expect(feast(playAt(['leve_tot'], 0, 10)).z).toBe(4);
    expect(feast(playAt(['leve_tot'], 2, 8)).z).toBe(4);
    expect(feast(playAt(['leve_tot'], 3, 7)).z).toBe(1);
  });

  it('Sablier and Va-tout only count on the last day', () => {
    cover('sablier', 'va_tout');
    expect(feast(playAt(['sablier'], 9, 1)).z).toBe(7);
    expect(feast(playAt(['sablier'], 8, 2)).z).toBe(1);
    expect(feast(playAt(['va_tout'], 9, 1)).z).toBe(3);
    expect(feast(playAt(['va_tout'], 8, 2)).z).toBe(1);
  });

  it('Sieste rewards a festin on a day of rest only', () => {
    cover('sieste');
    const run = scene({ tamarins: [[0, 0]], fruits: [{ at: [1, 0], kind: 'banane' }], hand: ['banane'] }, { totems: ['sieste'] });
    expect(feast(rest(run))).toMatchObject({ p: 33, z: 4 });
    expect(feast(place(run, 0, [-3, 3]))).toMatchObject({ p: 8, z: 1 });
  });

  it('Cadence needs a festin the day before', () => {
    cover('cadence');
    const run = scene(SOLO, { totems: ['cadence'] });
    run.b!.day = 4;
    run.b!.last = { eaters: 1, kinds: ['banane'], score: 8, day: 3 };
    expect(feast(place(run, 0, [1, 0])).z).toBe(6);
    run.b!.last.day = 1;
    expect(feast(place(run, 0, [1, 0])).z).toBe(1);
  });

  it('Entrée doubles only the first festin of the branch', () => {
    cover('entree');
    const run = scene(SOLO, { totems: ['entree'] });
    expect(feast(place(run, 0, [1, 0])).z).toBe(2);
    run.b!.last = { eaters: 1, kinds: ['banane'], score: 8, day: 0 };
    expect(feast(place(run, 0, [1, 0])).z).toBe(1);
  });

  it('Patience multiplies the Zeste for each slow fruit eaten', () => {
    cover('patience');
    expect(feast(eatsOne('kiwi', ['patience']))).toMatchObject({ p: 20, z: 1.3 });
    expect(feast(eatsOne('raisin', ['patience'])).z).toBe(1);
    expect(feast(eatsOne('ananas', ['patience'])).z).toBe(1.3);
  });

  it('Jongleur pays 15 Pulpe for each Balancer used in the branch', () => {
    cover('jongleur');
    const run = scene(SOLO, { totems: ['jongleur'] });
    expect(feast(place(run, 0, [1, 0])).p).toBe(8);
    run.b!.tossesUsed = 2;
    expect(feast(place(run, 0, [1, 0])).p).toBe(38);
  });
});

describe('totems: space', () => {
  const cell = (q: number, r: number): Axial => [q, r];

  it('Cailloux pays 10 Pulpe for each rock next to the eaten fruit', () => {
    cover('cailloux');
    expect(feast(soloPlay(['cailloux'], { rocks: [cell(2, 0), cell(1, 1)] })).p).toBe(28);
    expect(feast(soloPlay(['cailloux'], { rocks: [cell(-2, 0)] })).p).toBe(8);
  });

  it('Lisière rewards fruit eaten on the rim', () => {
    cover('lisiere');
    const run = scene({ tamarins: [[2, 0]], hand: ['banane'] }, { totems: ['lisiere'] });
    expect(feast(place(run, 0, [3, 0])).z).toBe(3);
    expect(feast(soloPlay(['lisiere'])).z).toBe(1);
    expect(feast(threePlay(['lisiere'])).z).toBe(10);
  });

  it('Cœur de clairière rewards fruit within 1 cell of the center', () => {
    cover('coeur');
    expect(feast(soloPlay(['coeur'])).p).toBe(23);
    const run = scene({ tamarins: [[2, 0]], hand: ['banane'] }, { totems: ['coeur'] });
    expect(feast(place(run, 0, [3, 0])).p).toBe(8);
  });

  it('Explorateur pays 8 Pulpe per cell of distance from the center', () => {
    cover('explorateur');
    const run = scene({ tamarins: [[1, 0]], hand: ['banane'] }, { totems: ['explorateur'] });
    expect(feast(place(run, 0, [2, 0])).p).toBe(8 + 16);
    expect(feast(threePlay(['explorateur'])).p).toBe(36 + 3 * 24);
    expect(feast(soloPlay(['explorateur'])).p).toBe(16);
  });
});

describe('totems: retrigger', () => {
  it('Écho scores the first eaten fruit twice', () => {
    cover('echo');
    // The first fruit eaten is the fraise (12): 12 + 12 + 8 = 32 Pulpe.
    expect(feast(twoPlay(['echo']))).toMatchObject({ p: 32, z: 2 });
  });

  it('Éternel retour scores every fruit twice', () => {
    cover('eternel_retour');
    expect(feast(twoPlay(['eternel_retour']))).toMatchObject({ p: 40, z: 2 });
  });

  it('Rappel scores special fruits twice, mod included', () => {
    cover('rappel');
    expect(feast(eatsOne('banane', ['rappel'], { mod: 'juteux' })).p).toBe((8 + 15) * 2);
    expect(feast(eatsOne('banane', ['rappel'])).p).toBe(8);
  });

  it('Rappel does nothing under a predator that mutes the mods', () => {
    const run = scene({ tamarins: [[0, 0]], fruits: [{ at: [1, 0], kind: 'banane', mod: 'juteux' }], hand: ['banane'] }, { totems: ['rappel'], boss: 'chauve_souris' });
    expect(feast(place(run, 0, [-3, 3])).p).toBe(8);
  });
});

describe('totems: counters kept in the instance', () => {
  it('Ruche grows with the fruit eaten and pays it at the next festin', () => {
    cover('ruche');
    const run = threeRun(['ruche']);
    const day1 = place(run, 0, [0, 3]);
    expect(feast(day1).p).toBe(36);
    expect(day1.run.totems[0].data.n).toBe(3);
    expect(day1.events.some((e) => e.t === 'totemChange')).toBe(true);
    expect(totemDef('ruche').badge!(day1.run.totems[0], day1.run)).toBe('+3');
    const again = scene(SOLO, { totems: ['ruche'] });
    again.totems[0].data.n = 5;
    expect(feast(place(again, 0, [1, 0])).p).toBe(13);
  });

  it('Gardien des festins gains 1 Zeste for good at each Grand festin', () => {
    cover('gardien');
    const day1 = place(threeRun(['gardien']), 0, [0, 3]);
    expect(day1.run.totems[0].data.n).toBe(1);
    expect(feast(day1).z).toBe(4);
    const tamed = scene(SOLO, { totems: ['gardien'] });
    tamed.totems[0].data.n = 3;
    expect(feast(place(tamed, 0, [1, 0])).z).toBe(4);
    const small = place(scene({ ...TWO }, { totems: ['gardien'] }), 0, [1, 0]);
    expect(small.run.totems[0].data.n).toBe(0);
  });

  it('Idole affamée adds ×0,1 Zeste per festin of the run', () => {
    cover('idole');
    const day1 = place(scene(SOLO, { totems: ['idole'] }), 0, [1, 0]);
    expect(day1.run.totems[0].data.n).toBe(1);
    expect(feast(day1).z).toBe(1);
    const old = scene(SOLO, { totems: ['idole'] });
    old.totems[0].data.n = 5;
    expect(feast(place(old, 0, [1, 0])).z).toBeCloseTo(1.5, 5);
    expect(totemDef('idole').badge!(old.totems[0], old)).toBe('×1,5');
    // A day without a festin does not count.
    const quiet = place(scene({ tamarins: [[0, 0]], hand: ['banane'] }, { totems: ['idole'] }), 0, [-3, 3]);
    expect(noFeast(quiet)).toBe(true);
    expect(quiet.run.totems[0].data.n).toBe(0);
  });
});

describe('totems: chance', () => {
  it('Dé du singe never counts in the preview and triggers in about 2 festins of 5', () => {
    cover('de_du_singe');
    const zs: number[] = [];
    for (let i = 0; i < 60; i++) {
      const run = scene(SOLO, { totems: ['de_du_singe'], seed: `die-${i}` });
      zs.push(feast(place(run, 0, [1, 0])).z);
      const seen = previewDay(run, 0, cellOf(run, [1, 0]))!;
      expect(seen.zeste).toBe(1);
    }
    expect(new Set(zs)).toEqual(new Set([1, 2]));
    const hits = zs.filter((z) => z === 2).length;
    expect(hits).toBeGreaterThan(10);
    expect(hits).toBeLessThan(40);
  });
});

describe('totems: economy', () => {
  const win = (run: RunState): Played => {
    const easy = structuredClone(run);
    easy.b!.quota = 1;
    return place(easy, 0, [1, 0]);
  };

  it('Tirelire pays 1 noix per branch, keeps 2 and gives them back when sold', () => {
    cover('tirelire');
    const run = scene(SOLO, { totems: ['tirelire'] });
    const won = win(run);
    expect(won.run.phase).toBe('reward');
    expect(won.run.reward!.lines.find((l) => l.label === 'Tirelire')).toMatchObject({ noix: 1, slot: 0 });
    expect(won.run.totems[0].data.n).toBe(2);
    expect(totemSellValue(won.run, won.run.totems[0])).toBe(4);
    expect(totemSellValue(run, run.totems[0])).toBe(2);
  });

  it('Rentier pays 1 noix per 4 held, at most 4', () => {
    cover('rentier');
    const lines = (noix: number) => {
      const run = scene(SOLO, { totems: ['rentier'], noix });
      return win(run).run.reward!.lines.find((l) => l.label === 'Rentier')?.noix;
    };
    expect(lines(3)).toBeUndefined();
    expect(lines(9)).toBe(2);
    expect(lines(60)).toBe(4);
  });

  it('Recycleur pays 1 noix for each Balancer', () => {
    cover('recycleur');
    const run = start({ totems: ['recycleur'] });
    const tossed = act(run, { a: 'toss' });
    expect(tossed.run.noix).toBe(run.noix + 1);
    expect(tossed.events).toContainEqual({ t: 'noix', delta: 1, slot: 0 });
  });

  it('Alchimiste gives a mod to a plain fruit of the verger for good', () => {
    cover('alchimiste');
    const run = scene(SOLO, { totems: ['alchimiste'] });
    expect(run.deck.filter((t) => t.mod)).toHaveLength(0);
    const won = win(run);
    expect(won.run.phase).toBe('reward');
    expect(won.run.deck.filter((t) => t.mod)).toHaveLength(1);
    expectConsistent(won.run);
  });
});

describe('totems: rules', () => {
  const rulesOf = (id: string) => start({ totems: [id] }).b!.rules;
  const base = start().b!.rules;

  it('Fronde, Longue-vue, Panier d’osier, Calendrier and Défricheur change the rules', () => {
    cover('fronde', 'longue_vue', 'panier', 'calendrier', 'defricheur');
    expect(rulesOf('fronde').tosses).toBe(base.tosses + 1);
    expect(rulesOf('longue_vue').sight).toBe(base.sight + 1);
    expect(rulesOf('panier').hand).toBe(base.hand + 1);
    expect(rulesOf('calendrier').days).toBe(base.days + 1);
    expect(rulesOf('defricheur').rocks).toBe(base.rocks - 2);
    expect(start({ totems: ['defricheur'] }).b!.rocks.filter(Boolean)).toHaveLength(2);
    expect(start({ totems: ['panier'] }).b!.hand).toHaveLength(4);
    expect(start({ totems: ['calendrier'] }).b!.daysLeft).toBe(base.days + 1);
  });

  it('Petit dernier adds a tamarin', () => {
    cover('petit_dernier');
    const run = start({ totems: ['petit_dernier'] });
    expect(run.b!.tamarins).toHaveLength(4);
  });

  it('Serre makes fruits ripen a day sooner, Arbre-monde at once', () => {
    cover('serre', 'arbre_monde');
    const waits = (totems: string[]) => {
      const run = scene({ tamarins: [[0, 0]], hand: ['banane', 'fraise', 'kiwi'] }, { totems });
      return [0, 1, 2].map((i) => place(run, i, [-3, 3]).events.find((e) => e.t === 'place')).map((e) => (e as { wait: number }).wait);
    };
    expect(waits([])).toEqual([0, 1, 3]);
    expect(waits(['serre'])).toEqual([0, 0, 2]);
    expect(waits(['arbre_monde'])).toEqual([0, 0, 0]);
  });

  it('Arbre-monde lets a placed fruit be eaten the same day whatever its kind', () => {
    const run = scene({ tamarins: [[0, 0]], hand: ['ananas'] }, { totems: ['arbre_monde'] });
    expect(feast(place(run, 0, [1, 0]))).toMatchObject({ p: 30, z: 1 });
  });
});

describe('totems: lifecycle', () => {
  it('Amulette thaws a frozen tamarin a day early', () => {
    cover('amulette');
    const frozen = (totems: string[]) => {
      const run = scene({ tamarins: [[0, 0]], hand: ['banane'] }, { totems });
      run.b!.tamarins[0].scared = 3;
      return place(run, 0, [-3, 3]).run.b!.tamarins[0].scared;
    };
    expect(frozen([])).toBe(2);
    expect(frozen(['amulette'])).toBe(1);
  });

  it('Fruit tombé drops a ripe fruit of the verger on the clearing at the start of the branch', () => {
    cover('fruit_tombe');
    const run = start({ totems: ['fruit_tombe'] });
    const fruits = run.b!.fruits.filter(Boolean);
    expect(fruits).toHaveLength(1);
    expect(fruits[0]!.wait).toBe(0);
    expect(run.b!.hand).toHaveLength(3);
    expectConsistent(run);
    // The fruit never lands on a tamarin or a rock.
    const cellIdx = run.b!.fruits.findIndex(Boolean);
    expect(run.b!.rocks[cellIdx]).toBe(false);
    expect(run.b!.tamarins.some((t) => t.cell === cellIdx)).toBe(false);
  });

  it('Fruit tombé is drawn again with the new branch', () => {
    const run = start({ totems: ['fruit_tombe'] });
    const total = run.deck.length;
    expect(run.b!.bag.length + run.b!.hand.length + 1).toBe(total);
  });
});

describe('totems: copy', () => {
  it('Miroir d’eau repeats the totem to its right, scoring and rules alike', () => {
    cover('miroir');
    expect(feast(soloPlay(['miroir', 'gourmand'])).z).toBe(1 + 2 + 2);
    expect(feast(soloPlay(['miroir', 'pressoir'])).p).toBe(8 + 40);
    expect(start({ totems: ['miroir', 'longue_vue'] }).b!.rules.sight).toBe(4);
    // Alone, or at the right end of the row, it copies nothing.
    expect(feast(soloPlay(['gourmand', 'miroir'])).z).toBe(3);
    expect(feast(soloPlay(['miroir'])).z).toBe(1);
    // A chain of mirrors reaches the first real totem.
    expect(feast(soloPlay(['miroir', 'miroir', 'gourmand'])).z).toBe(1 + 2 + 2 + 2);
  });
});

describe('totems: the whole registry', () => {
  it('has a test above for every totem', () => {
    expect([...covered].sort()).toEqual([...REG.totems.keys()].sort());
  });

  it('previews the exact score of the day, hooks pure', () => {
    for (const def of REG.totems.values()) {
      if (def.id === 'de_du_singe' || def.copyRight) continue;
      const run = threeRun([def.id]);
      const before = JSON.stringify(run);
      const seen = previewDay(run, 0, cellOf(run, [0, 3]))!;
      expect(JSON.stringify(run), def.id).toBe(before);
      const played = place(run, 0, [0, 3]);
      expect(totalOf(played.events)?.score, def.id).toBe(seen.score);
    }
  });

  it('explains every counter in the description with a placeholder the UI strips for the collection', () => {
    for (const def of REG.totems.values()) {
      if (!def.vars) continue;
      const run = start({ totems: [def.id] });
      const vars = def.vars(run.totems[0], run);
      for (const key of Object.keys(vars)) expect(def.desc, def.id).toContain(`{${key}}`);
      expect(def.desc, def.id).toMatch(/\((?:Actuellement|Série en cours|Compteur)[^)]*\{\w+\}[^)]*\)/);
      expect(def.badge, def.id).toBeDefined();
    }
  });

  it('steps are consistent', () => {
    expect(step([0, 0], 0)).toEqual([1, 0]);
  });
});
