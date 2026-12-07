// The scripted first branch: it crafts situations on the real clearing (a ripe fruit next to a tamarin…)
// so each lesson can be played for real, and finds the placement worth pointing at.
import { cleanTile, hex, isEmpty, placeError, previewDay, type RunState, type Tile } from '../../core';

export type Finger = { kind: 'taps'; points: () => { x: number; y: number }[] } | { kind: 'tap' } | null;

export interface Suggestion {
  hand: number;
  cell: number;
  eaters: number;
  score: number;
}

/** The legal placement of a fruit of `kind` (any if omitted) that feeds the most tamarins, then scores the most. */
export function suggest(run: RunState, opts: { kind?: string; minEaters?: number } = {}): Suggestion | null {
  const b = run.b;
  if (!b) return null;
  let best: Suggestion | null = null;
  for (let hand = 0; hand < b.hand.length; hand++) {
    if (opts.kind && b.hand[hand].kind !== opts.kind) continue;
    for (let cell = 0; cell < b.fruits.length; cell++) {
      const p = previewDay(run, hand, cell);
      if (!p || p.eaters < (opts.minEaters ?? 0)) continue;
      if (!best || p.eaters > best.eaters || (p.eaters === best.eaters && p.score > best.score)) best = { hand, cell, eaters: p.eaters, score: p.score };
    }
  }
  return best;
}

/** A calm cell for a fruit that must not feed anyone today: close to the troupe, on a free cell. */
export function suggestWait(run: RunState, kind: string): Suggestion | null {
  const b = run.b;
  if (!b) return null;
  const h = hex(b.rules.radius);
  const rest = previewDay(run, null, null)?.eaters ?? 0;
  const hand = b.hand.findIndex((t) => t.kind === kind);
  if (hand < 0) return null;
  const spots: { cell: number; d: number }[] = [];
  for (let cell = 0; cell < b.fruits.length; cell++) {
    if (placeError(b, cell, b.hand[hand])) continue;
    const p = previewDay(run, hand, cell);
    if (!p || p.eaters !== rest) continue;
    spots.push({ cell, d: Math.min(...b.tamarins.map((t) => h.dist(t.cell, cell))) });
  }
  spots.sort((a, c) => Math.abs(a.d - 2) - Math.abs(c.d - 2) || a.cell - c.cell);
  return spots[0] ? { hand, cell: spots[0].cell, eaters: rest, score: 0 } : null;
}

/** Takes one card of `kind` out of the bag or the discard (any card if none is left). */
function draw(b: NonNullable<RunState['b']>, kind: string): Tile | null {
  for (const pile of [b.bag, b.discard]) {
    const i = pile.findIndex((t) => t.kind === kind && !t.mod);
    if (i >= 0) return pile.splice(i, 1)[0];
  }
  return b.bag.pop() ?? b.discard.pop() ?? null;
}

/** The first branch of the tutorial: no rocks, a hand of banane / fraise / banane, then bananas to keep the lessons simple. */
export function craftStart(run: RunState): RunState {
  const sim = structuredClone(run);
  const b = sim.b!;
  b.rocks.fill(false);
  b.bag.push(...b.hand.map(cleanTile));
  b.hand = [];
  const hand = ['banane', 'fraise', 'banane'].map((k) => draw(b, k)).filter((t): t is Tile => !!t);
  b.hand = hand;
  // The bag is drawn from its end: the next fruits come in this order.
  const next = ['banane', 'banane', 'raisin', 'banane', 'kiwi', 'banane', 'fraise'].map((k) => draw(b, k)).filter((t): t is Tile => !!t);
  b.bag.push(...next.reverse());
  return sim;
}

/**
 * A clearing where `eaters` tamarins can eat today: ripe fruits wait next to all but one tamarin, and a
 * banane is in hand for the last one. Null when no such layout exists.
 */
export function craftFeast(run: RunState, eaters: number): RunState | null {
  const base = structuredClone(run);
  const b0 = base.b!;
  const h = hex(b0.rules.radius);
  // Clean slate: fruits on the clearing go back to the discard.
  b0.fruits.forEach((f, i) => {
    if (f) b0.discard.push(cleanTile(f.tile));
    b0.fruits[i] = null;
  });
  const free = b0.tamarins.filter((t) => t.scared === 0);
  if (free.length < eaters) return null;
  const need = free.slice(1, eaters);
  const options = need.map((t) =>
    h.nb[t.cell].filter((c) => isEmpty(b0, c) && free.every((o) => o.id === t.id || h.dist(o.cell, c) >= 2)),
  );
  if (options.some((o) => o.length === 0)) return null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const sim = structuredClone(base);
    const b = sim.b!;
    const used = new Set<number>();
    let ok = true;
    need.forEach((_, k) => {
      const cell = options[k].filter((c) => !used.has(c))[attempt % options[k].length] ?? options[k].find((c) => !used.has(c));
      if (cell === undefined) return void (ok = false);
      used.add(cell);
      const tile = draw(b, k % 2 ? 'raisin' : 'fraise');
      if (!tile) return void (ok = false);
      b.fruits[cell] = { tile, wait: 0 };
    });
    if (!ok) continue;
    if (!b.hand.some((t) => t.kind === 'banane')) {
      const banane = draw(b, 'banane');
      if (banane) {
        const old = b.hand.pop();
        if (old) b.discard.push(cleanTile(old));
        b.hand.unshift(banane);
      }
    }
    if (suggest(sim, { kind: 'banane', minEaters: eaters })) return sim;
  }
  return null;
}
