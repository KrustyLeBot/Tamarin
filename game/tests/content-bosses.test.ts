import { describe, expect, it } from 'vitest';
import { act, hex, REG, type GameEvent, type RunState } from '../src/core';
import { cellOf, expectConsistent, feast, place, rest, scene, start, type Scene } from './content-kit';

const covered = new Set<string>();
const cover = (...ids: string[]): void => ids.forEach((id) => covered.add(id));

const withBoss = (boss: string, scn: Scene = {}, opts: Parameters<typeof scene>[1] = {}): RunState => scene(scn, { boss, ...opts });
const acts = (events: GameEvent[], boss: string, what: string) =>
  events.filter((e): e is Extract<GameEvent, { t: 'bossAct' }> => e.t === 'bossAct' && e.boss === boss && e.what === what);

describe('predators: hunters', () => {
  const scares = (run: RunState, days: number): GameEvent[] => {
    let cur = run;
    const out: GameEvent[] = [];
    for (let i = 0; i < days; i++) {
      const r = rest(cur);
      cur = r.run;
      out.push(...r.events);
    }
    return out.filter((e) => e.t === 'scare');
  };

  it.each([
    ['ocelot', 1, 2],
    ['jaguar', 2, 2],
    ['anaconda', 1, 3],
    ['braconnier', 2, 3],
  ])('%s sends %i hunter(s) who freeze for %i days', (id, count, days) => {
    cover(id);
    const run = start({ boss: id });
    expect(run.b!.hunters).toHaveLength(count);
    const h = hex(run.b!.rules.radius);
    // They enter from the rim.
    for (const hunter of run.b!.hunters) expect(h.dist(h.center, hunter.cell)).toBe(run.b!.rules.radius);
    const seen = scares(run, 8);
    expect(seen.length).toBeGreaterThan(0);
    for (const e of seen) expect(e).toMatchObject({ t: 'scare', days });
  });

  it('freezes the nearest tamarin and keeps it from eating', () => {
    const run = withBoss('ocelot', { tamarins: [[0, 0]], hunters: [[2, 0]], hand: ['banane'] });
    const day1 = place(run, 0, [-3, 3]);
    expect(day1.events.some((e) => e.t === 'hunt')).toBe(true);
    const day2 = rest(day1.run);
    expect(day2.events).toContainEqual(expect.objectContaining({ t: 'scare', tamarin: 0, days: 2 }));
    expect(day2.run.b!.tamarins[0].scared).toBe(2);
  });
});

describe('predators: placement', () => {
  it('Crocodile forbids the rim', () => {
    cover('crocodile');
    const run = withBoss('crocodile', { tamarins: [[0, 0]], hand: ['banane'] });
    expect(() => place(run, 0, [3, 0])).toThrow(/Prédateur/);
    expect(() => place(run, 0, [-1, -1])).not.toThrow();
    expect(() => place(run, 0, [2, 0])).not.toThrow();
  });

  it('Fourmis rouges forbid the cells next to a rock', () => {
    cover('fourmis');
    const run = withBoss('fourmis', { tamarins: [[0, 0]], rocks: [[2, 0]], hand: ['banane'] });
    expect(() => place(run, 0, [1, 0])).toThrow(/Prédateur/);
    expect(() => place(run, 0, [2, -1])).toThrow(/Prédateur/);
    expect(() => place(run, 0, [-1, 0])).not.toThrow();
  });
});

describe('predators: sight and ripening', () => {
  it('Harpie shrinks the sight to 1 cell', () => {
    cover('harpie');
    const scn: Scene = { tamarins: [[0, 0]], fruits: [{ at: [2, 0], kind: 'banane' }], hand: ['banane'] };
    expect(withBoss('harpie', scn).b!.rules.sight).toBe(1);
    const free = place(scene(scn, { boss: 'ocelot' }), 0, [-3, 3]);
    expect(free.events.some((e) => e.t === 'move')).toBe(true);
    const blind = place(withBoss('harpie', scn), 0, [-3, 3]);
    expect(blind.events.some((e) => e.t === 'move')).toBe(false);
  });

  it('Paresseux makes everything ripen a day later', () => {
    cover('paresseux');
    const run = withBoss('paresseux', { tamarins: [[0, 0]], hand: ['banane', 'kiwi'] });
    const wait = (i: number) => (place(run, i, [-3, 3]).events.find((e) => e.t === 'place') as { wait: number }).wait;
    expect(wait(0)).toBe(1);
    expect(wait(1)).toBe(4);
  });

  it('La Grande Sécheresse also delays ripening and cuts 20 % of the Zeste', () => {
    cover('secheresse');
    const run = withBoss('secheresse', {
      tamarins: [[0, 0], [2, 0]],
      fruits: [{ at: [-1, 0], kind: 'fraise' }, { at: [1, 0], kind: 'banane' }],
      hand: ['banane'],
    });
    expect(run.b!.rules.ripen).toBe(1);
    const day = rest(run);
    expect(feast(day)).toMatchObject({ p: 20 });
    expect(feast(day).z).toBeCloseTo(1.6, 5);
    // And it shows as the predator's own line of the festin.
    expect(day.events.some((e) => e.t === 'boss')).toBe(true);
  });
});

describe('predators: thieves, rot and webs', () => {
  const far: Scene = {
    tamarins: [[-3, 0]],
    fruits: [{ at: [-3, 3], kind: 'banane' }, { at: [3, -3], kind: 'banane' }],
    hand: ['banane'],
  };

  it('Perroquet voleur takes the ripe fruit left farthest from the troupe', () => {
    cover('perroquet');
    const run = withBoss('perroquet', far);
    const day = rest(run);
    const stolen = acts(day.events, 'perroquet', 'steal');
    expect(stolen).toHaveLength(1);
    expect(stolen[0].cells).toEqual([cellOf(run, [3, -3])]);
    expect(day.run.b!.fruits[cellOf(run, [3, -3])]).toBeNull();
    expect(day.run.b!.fruits[cellOf(run, [-3, 3])]).not.toBeNull();
    // The fruit goes back to the discard: the verger is intact.
    expectConsistent(day.run);
  });

  it('Perroquet voleur has nothing to take when no fruit is ripe', () => {
    const run = withBoss('perroquet', { tamarins: [[-3, 0]], fruits: [{ at: [3, -3], kind: 'kiwi', wait: 3 }], hand: ['banane'] });
    expect(acts(rest(run).events, 'perroquet', 'steal')).toHaveLength(0);
  });

  it('Moustiques spoil a ripe fruit left a whole day, which then attracts nobody', () => {
    cover('moustique');
    const run = withBoss('moustique', { tamarins: [[-3, 0]], fruits: [{ at: [3, -3], kind: 'banane' }], hand: ['banane'] });
    const day1 = rest(run);
    expect(acts(day1.events, 'moustique', 'rot')).toHaveLength(0);
    const day2 = rest(day1.run);
    const rot = acts(day2.events, 'moustique', 'rot');
    expect(rot).toHaveLength(1);
    expect(day2.run.b!.fruits[cellOf(run, [3, -3])]!.rotten).toBe(true);
    // Next to a tamarin, a rotten fruit is left alone.
    const near = structuredClone(day2.run);
    near.b!.tamarins[0].cell = cellOf(run, [2, -3]);
    expect(rest(near).events.some((e) => e.t === 'eat')).toBe(false);
  });

  it('Moustiques leave a fruit that is eaten the same day', () => {
    const run = withBoss('moustique', { tamarins: [[0, 0]], fruits: [{ at: [1, 0], kind: 'banane' }], hand: ['banane'] });
    const day = rest(run);
    expect(acts(day.events, 'moustique', 'rot')).toHaveLength(0);
    expect(day.events.some((e) => e.t === 'eat')).toBe(true);
  });

  it('Araignée holds a green fruit back by a day each night', () => {
    cover('araignee');
    const scn: Scene = { tamarins: [[0, 0]], fruits: [{ at: [3, -3], kind: 'kiwi', wait: 3 }], hand: ['banane'] };
    const plain = rest(withBoss('ocelot', scn));
    const webbed = rest(withBoss('araignee', scn));
    expect(plain.run.b!.fruits[cellOf(plain.run, [3, -3])]!.wait).toBe(2);
    expect(webbed.run.b!.fruits[cellOf(webbed.run, [3, -3])]!.wait).toBe(3);
    expect(acts(webbed.events, 'araignee', 'web')).toHaveLength(1);
  });
});

describe('predators: scoring twists', () => {
  it('Chauve-souris silences the mods', () => {
    cover('chauve_souris');
    const scn: Scene = { tamarins: [[0, 0]], fruits: [{ at: [1, 0], kind: 'banane', mod: 'juteux' }], hand: ['banane'] };
    expect(feast(place(withBoss('ocelot', scn), 0, [-3, 3])).p).toBe(23);
    expect(feast(place(withBoss('chauve_souris', scn), 0, [-3, 3])).p).toBe(8);
  });

  it('Iguane flattens the kind levels', () => {
    cover('iguane');
    const scn: Scene = { tamarins: [[0, 0]], fruits: [{ at: [1, 0], kind: 'banane' }], hand: ['banane'] };
    const plain = withBoss('ocelot', scn);
    plain.kindLevels.banane = 3;
    expect(feast(place(plain, 0, [-3, 3])).p).toBe(8 + 2 * 6);
    const flat = withBoss('iguane', scn);
    flat.kindLevels.banane = 3;
    expect(feast(place(flat, 0, [-3, 3])).p).toBe(8);
  });

  it('Grenouille gives nothing for a fruit eaten at the center, but it still counts as an eater', () => {
    cover('grenouille');
    const center = place(withBoss('grenouille', { tamarins: [[0, 0]], hand: ['banane'] }), 0, [1, 0]);
    expect(feast(center)).toMatchObject({ p: 0, eaters: 1 });
    expect(center.events).toContainEqual(expect.objectContaining({ t: 'fruit', dead: true }));
    const edge = place(withBoss('grenouille', { tamarins: [[2, 0]], hand: ['banane'] }), 0, [3, 0]);
    expect(feast(edge).p).toBe(8);
    // One of two fruits at the center: the other still scores, with the Zeste of 2 eaters.
    const two = place(withBoss('grenouille', { tamarins: [[0, 0], [2, 1]], fruits: [{ at: [1, 1], kind: 'fraise' }], hand: ['banane'] }), 0, [-1, 0]);
    expect(two.events.some((e) => e.t === 'total')).toBe(true);
  });

  it('Hibou mutes one totem a day, in turn', () => {
    cover('hibou');
    const day = (n: number) => {
      const run = withBoss('hibou', { tamarins: [[0, 0]], hand: ['banane'] }, { totems: ['gourmand', 'pressoir'] });
      run.b!.day = n;
      return feast(place(run, 0, [1, 0]));
    };
    expect(day(0)).toMatchObject({ p: 28, z: 1 });
    expect(day(1)).toMatchObject({ p: 8, z: 3 });
    expect(day(2)).toMatchObject({ p: 28, z: 1 });
  });

  it('Hibou leaves a lone totem alone', () => {
    const run = withBoss('hibou', { tamarins: [[0, 0]], hand: ['banane'] }, { totems: ['gourmand'] });
    expect(feast(place(run, 0, [1, 0])).z).toBe(3);
  });
});

describe('predators: La Déforestation', () => {
  it('adds rocks at the start and fells a tree every day, up to 6', () => {
    cover('deforestation');
    const run = start({ boss: 'deforestation' });
    const rocks = (r: RunState) => r.b!.rocks.filter(Boolean).length;
    expect(rocks(run)).toBe(run.b!.rules.rocks);
    expect(run.b!.rules.rocks).toBe(6);
    let cur = run;
    for (let i = 1; i <= 8; i++) {
      const day = rest(cur);
      const fell = acts(day.events, 'deforestation', 'rock');
      expect(fell).toHaveLength(i <= 6 ? 1 : 0);
      if (fell.length) {
        const cell = fell[0].cells[0];
        expect(cur.b!.rocks[cell]).toBe(false);
        expect(day.run.b!.rocks[cell]).toBe(true);
      }
      cur = day.run;
    }
    expect(rocks(cur)).toBe(6 + 6);
  });
});

describe('predators: the registry', () => {
  it('has a test above for every predator', () => {
    expect([...covered].sort()).toEqual([...REG.bosses.keys()].sort());
  });

  it('always has a predator for each étage, even with everything locked', () => {
    const locked = new Set([...REG.bosses.values()].filter((b) => b.unlock).map((b) => b.id));
    for (let etage = 1; etage <= 24; etage++) {
      const final = etage % 8 === 0;
      const pool = [...REG.bosses.values()].filter((d) => !!d.final === final && (d.minEtage ?? 1) <= etage && !locked.has(d.id));
      expect(pool.length, `étage ${etage}`).toBeGreaterThan(0);
    }
  });

  it('keeps the first étage gentle', () => {
    const first = [...REG.bosses.values()].filter((d) => !d.final && (d.minEtage ?? 1) <= 1);
    expect(first.length).toBeGreaterThanOrEqual(3);
    for (const d of first) expect(d.hunters ?? 0).toBeLessThanOrEqual(1);
  });

  it('gives each predator a one-line rule and an animal', () => {
    for (const d of REG.bosses.values()) {
      expect(d.desc, d.id).not.toContain('\n');
      expect(d.desc.length, d.id).toBeLessThan(140);
    }
  });

  it('plays a branch under every predator without breaking the verger', () => {
    for (const id of REG.bosses.keys()) {
      let run = start({ boss: id, seed: `boss-${id}`, totems: ['gourmand', 'pressoir', 'sieste'], etage: id === 'braconnier' ? 8 : 1 });
      run.b!.quota = 1e12;
      for (let d = 0; d < 10 && run.phase === 'branch'; d++) {
        const b = run.b!;
        const empty = b.fruits.map((f, c) => ({ f, c })).filter(({ f, c }) => !f && !b.rocks[c] && !b.tamarins.some((t) => t.cell === c) && !b.hunters.some((h) => h.cell === c));
        let next = null;
        for (const { c } of empty) {
          try {
            next = act(run, { a: 'place', hand: d % b.hand.length, cell: c }).run;
            break;
          } catch {
            // The predator forbids this cell: try the next one.
          }
        }
        run = next ?? act(run, { a: 'rest' }).run;
        expectConsistent(run);
      }
      expect(run.phase, id).toBe('lost');
    }
  });
});
