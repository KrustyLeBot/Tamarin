import { describe, expect, it } from 'vitest';
import { act, newRun, preview, REG, type RunState } from '../src/core';
import { bestChain } from '../sim/bot';

function start(seed = 'test'): RunState {
  const run = newRun({ seed, mode: 'normal', troupe: 'empereur', altitude: 0 });
  return act(run, { a: 'start' }).run;
}

describe('engine', () => {
  it('deals a full, playable board', () => {
    const run = start();
    expect(run.phase).toBe('branch');
    expect(run.b!.board.filter(Boolean)).toHaveLength(36);
    expect(run.b!.bag).toHaveLength(14);
    expect(bestChain(run)).not.toBeNull();
  });

  it('is deterministic for a seed', () => {
    expect(start('abc')).toEqual(start('abc'));
    expect(start('abc').b!.board).not.toEqual(start('abd').b!.board);
  });

  it('scores a chain as previewed and refills the board', () => {
    const run = start();
    const best = bestChain(run)!;
    const seen = preview(run, best.path)!;
    const { run: next, events } = act(run, { a: 'chain', path: best.path });
    const total = events.find((e) => e.t === 'total')!;
    expect(total.t === 'total' && total.score).toBe(seen.score);
    expect(next.b!.score).toBe(seen.score);
    expect(next.b!.movesLeft).toBe(4);
    expect(next.b!.board.filter(Boolean)).toHaveLength(36);
    expect(run.b!.score).toBe(0);
  });

  it('rejects an illegal chain', () => {
    const run = start();
    expect(() => act(run, { a: 'chain', path: [0, 35, 17] })).toThrow();
    expect(() => act(run, { a: 'chain', path: [0, 1] })).toThrow();
  });

  it('plays whole runs with a greedy bot without breaking an invariant', () => {
    for (let n = 0; n < 12; n++) {
      let run = newRun({ seed: `bot-${n}`, mode: 'normal', troupe: 'empereur', altitude: 0 });
      for (let guard = 0; guard < 3000 && run.phase !== 'lost' && run.phase !== 'won'; guard++) {
        if (run.phase === 'map') run = act(run, { a: 'start' }).run;
        else if (run.phase === 'branch') run = act(run, { a: 'chain', path: bestChain(run, 600)!.path }).run;
        else if (run.phase === 'reward') run = act(run, { a: 'collect' }).run;
        else if (run.phase === 'shop') {
          for (const offer of run.shop!.offers) {
            if (offer.type === 'totem' && run.noix >= offer.cost && run.totems.length < run.totemSlots) {
              run = act(run, { a: 'buy', uid: offer.uid }).run;
            }
          }
          run = act(run, { a: 'leaveShop' }).run;
        }
        const tiles = run.b ? [...run.b.bag, ...run.b.discard, ...run.b.board.filter(Boolean)] : run.deck;
        expect(tiles.length).toBe(run.deck.length);
        expect(new Set(tiles.map((t) => t!.id)).size).toBe(tiles.length);
        expect(run.noix).toBeGreaterThanOrEqual(0);
      }
      expect(['lost', 'won']).toContain(run.phase);
    }
  });

  it('has content registered', () => {
    expect(REG.totems.size).toBeGreaterThan(5);
    expect(REG.bosses.size).toBeGreaterThan(2);
  });
});
