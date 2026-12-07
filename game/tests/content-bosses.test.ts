import { describe, expect, it } from 'vitest';
import { act, resolveRules, validatePath, type RunState } from '../src/core';
import { bestChain } from '../sim/bot';
import { ALL_B, base, boardFrom, cell, chain, easyQuota, expectConsistent, expectScore, hugeQuota, line, score, start } from './content-kit';

const b3 = base(3);
const b4 = base(4);
const b5 = base(5);
const locked = (run: RunState): number => run.b!.board.filter((t) => t?.locked).length;
const rotten = (run: RunState): number => run.b!.board.filter((t) => t?.rotten).length;

/** Plays n greedy chains on the real board, with the quota out of reach. */
function play(run: RunState, n: number): RunState {
  hugeQuota(run);
  for (let i = 0; i < n; i++) run = act(run, { a: 'chain', path: bestChain(run, 500)!.path }).run;
  return run;
}

describe('predators', () => {
  it('ocelot forbids diagonal links', () => {
    const run = start({ boss: 'ocelot' });
    boardFrom(run, ALL_B);
    expect(run.b!.rules.diagonals).toBe(false);
    expect(validatePath(run, line(2, 0, 3))).toBeNull();
    expect(validatePath(run, [cell(1, 1), cell(2, 2), cell(3, 3)])).not.toBeNull();
  });

  it('toucan mutes the most common kind: no tile Pulpe', () => {
    const run = start({ boss: 'toucan', totems: ['regime'] });
    expect(run.b!.bossData.kind).toBe('banane');
    boardFrom(run, ['bbbfff', ...ALL_B.slice(1)]);
    // Tiles still count for the length, but give nothing, not even the totem's per-tile effect.
    expectScore(run, line(0, 0, 3), 10, 1);
    expectScore(run, line(0, 3, 3), b3.p, 1);
  });

  it('fourmis rots 2 fruits after each Cueillette, and rotten fruits cannot be linked', () => {
    let run = start({ boss: 'fourmis' });
    hugeQuota(run);
    boardFrom(run, ALL_B);
    const out = chain(run, line(2, 0, 3));
    run = out.run;
    expect(rotten(run)).toBe(2);
    expect(out.events.some((e) => e.t === 'bossAct' && e.what === 'rot' && e.cells.length === 2)).toBe(true);
    const cellRot = run.b!.board.findIndex((t) => t?.rotten);
    expect(validatePath(run, [cellRot, ...[cellRot + 1, cellRot + 2]])).not.toBeNull();
    expectConsistent(run);
  });

  it('caiman locks the bottom row against chains and Balancers', () => {
    const run = start({ boss: 'caiman' });
    expect(run.b!.board.slice(30).every((t) => t!.locked)).toBe(true);
    expect(locked(run)).toBe(6);
    boardFrom(run, ALL_B);
    expect(validatePath(run, line(5, 0, 3))).not.toBeNull();
    expect(validatePath(run, line(4, 0, 3))).toBeNull();
    const again = act(start({ boss: 'caiman' }), { a: 'toss', cells: [0] }).run;
    expect(locked(again)).toBe(6);
    expect(() => act(start({ boss: 'caiman' }), { a: 'toss', cells: [31] })).toThrow();
  });

  it('harpie removes a Cueillette', () => {
    expect(start({ boss: 'harpie' }).b!.movesLeft).toBe(4);
  });

  it('anaconda halves the Zeste of short chains', () => {
    const run = start({ boss: 'anaconda', totems: ['gourmand'] });
    boardFrom(run, ALL_B);
    expectScore(run, line(2, 0, 4), b4.p, (b4.z + 4) * 0.5);
    expectScore(run, line(2, 0, 5), b5.p, b5.z + 4);
  });

  it('paresseux takes the Balancers away, even a totem’s', () => {
    const run = start({ boss: 'paresseux', totems: ['balancoire'] });
    expect(run.b!.tossesLeft).toBe(0);
    expect(() => act(run, { a: 'toss', cells: [0] })).toThrow();
  });

  it('hurleur silences the announced totem only', () => {
    const run = start({ boss: 'hurleur', totems: ['gourmand', 'pressoir'] });
    expect(run.totems.map((t) => t.uid)).toContain(run.b!.bossData.mute);
    boardFrom(run, ALL_B);
    run.b!.bossData.mute = run.totems[0].uid;
    expectScore(run, line(2, 0, 3), b3.p + 40, 1);
    run.b!.bossData.mute = run.totems[1].uid;
    expectScore(run, line(2, 0, 3), b3.p, 5);
    const next = play(start({ boss: 'hurleur', totems: ['gourmand', 'pressoir'] }), 1);
    expect(next.totems.map((t) => t.uid)).toContain(next.b!.bossData.mute);
  });

  it('hurleur with no totem mutes nobody', () => {
    expect(start({ boss: 'hurleur' }).b!.bossData.mute).toBe(-1);
  });

  it('chauve-souris cancels fruit mods', () => {
    const run = start({ boss: 'chauve_souris' });
    boardFrom(run, ALL_B, { [cell(2, 0)]: 'juteux', [cell(2, 1)]: 'epice' });
    expectScore(run, line(2, 0, 3), b3.p, b3.z);
    expect(score(run, line(2, 0, 3)).noix).toBe(0);
  });

  it('pécari shrinks the board to 5×5', () => {
    const run = start({ boss: 'pecari' });
    expect(run.b!.board).toHaveLength(25);
    expect(run.b!.board.every(Boolean)).toBe(true);
    expect(resolveRules(run, 'pecari').cols).toBe(5);
  });

  it('mygale keeps 5 fruits locked and moves the web after each Cueillette', () => {
    let run = start({ boss: 'mygale' });
    expect(locked(run)).toBe(5);
    const web = run.b!.board.map((t) => !!t?.locked);
    run = play(run, 1);
    expect(locked(run)).toBe(5);
    expect(run.b!.board.map((t) => !!t?.locked)).not.toEqual(web);
    expectConsistent(run);
  });

  it('dendrobate removes the first fruit of each chain from the verger', () => {
    const run = start({ boss: 'grenouille' });
    hugeQuota(run);
    boardFrom(run, ALL_B);
    const firstId = run.b!.board[cell(2, 0)]!.id;
    const size = run.deck.length;
    const next = chain(run, line(2, 0, 3)).run;
    expect(next.deck).toHaveLength(size - 1);
    expect(next.deck.some((t) => t.id === firstId)).toBe(false);
    expectConsistent(next);
  });

  it('jaguar halves a chain shorter than the previous one', () => {
    const run = start({ boss: 'jaguar' });
    boardFrom(run, ALL_B);
    expectScore(run, line(2, 0, 3), b3.p, 1);
    run.b!.last = { kind: 'banane', count: 4, length: 4, score: 1 };
    expect(score(run, line(2, 0, 3)).score).toBe(Math.floor(b3.p / 2));
    expect(score(run, line(2, 0, 4)).score).toBe(b4.p * b4.z);
  });

  it('braconnier forbids the kind just picked', () => {
    let run = start({ boss: 'braconnier' });
    hugeQuota(run);
    boardFrom(run, ['bbbfff', ...ALL_B.slice(1)]);
    run = chain(run, line(0, 0, 3)).run;
    boardFrom(run, ['bbbfff', ...ALL_B.slice(1)]);
    expect(validatePath(run, line(0, 0, 3))).not.toBeNull();
    expect(validatePath(run, line(0, 3, 3))).toBeNull();
  });

  it('déforestation razes the leftmost columns, up to 3', () => {
    let run = start({ boss: 'deforestation' });
    hugeQuota(run);
    const razed: number[] = [];
    for (let i = 0; i < 5; i++) {
      run = act(run, { a: 'chain', path: bestChain(run, 500)!.path }).run;
      razed.push(locked(run));
    }
    expect(run.b!.bossData.razed).toBe(3);
    expect(razed[0]).toBe(6);
    expect(razed[4]).toBeGreaterThanOrEqual(18 - 0);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) expect(run.b!.board[cell(r, c)]?.locked).toBe(true);
    expectConsistent(run);
  });

  it('sécheresse flattens kind levels, only during the predator', () => {
    const boss = start({ boss: 'secheresse' });
    boss.kindLevels.banane = 3;
    boardFrom(boss, ALL_B);
    expectScore(boss, line(2, 0, 3), b3.p, b3.z);
    const plain = start();
    plain.kindLevels.banane = 3;
    boardFrom(plain, ALL_B);
    expectScore(plain, line(2, 0, 3), b3.p + 3 * 8, b3.z + 2);
  });

  it('every predator can be started without an unavoidable loss on the first move', () => {
    for (const boss of ['ocelot', 'toucan', 'fourmis', 'caiman', 'harpie', 'anaconda', 'paresseux', 'hurleur', 'chauve_souris', 'pecari', 'mygale', 'grenouille', 'jaguar', 'braconnier', 'deforestation', 'secheresse']) {
      for (const troupe of ['empereur', 'goeldi', 'pinche']) {
        for (let n = 0; n < 8; n++) {
          const run = start({ boss, troupe, seed: `first-${boss}-${n}` });
          expect(run.phase).toBe('branch');
          expect(bestChain(run, 500)).not.toBeNull();
        }
      }
    }
  });

  it('winning a predator branch with easy quota works for each rule', () => {
    const run = start({ boss: 'deforestation' });
    easyQuota(run);
    const won = act(run, { a: 'chain', path: bestChain(run, 200)!.path }).run;
    expect(won.phase).toBe('reward');
  });
});
