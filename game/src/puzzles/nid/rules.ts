// The whole game in one file. Each turn the player places a fruit or waits; then the tamarin takes
// one step toward the nearest fruit (toward its nest when there is none), then each predator takes
// one step toward the tamarin. The UI and the solver both go through `step`.
import { hex } from './hex';
import { WAIT, type GameEvent, type Intent, type Level, type Move, type State } from './types';

export function start(level: Level): State {
  return { tamarin: level.tamarin, hunters: [...level.hunters], fruits: [], left: level.fruits, turn: 0, status: 'play' };
}

export function canPlace(level: Level, s: State, cell: number): boolean {
  return (
    s.status === 'play' && s.left > 0 && cell >= 0 && cell < hex(level.radius).cells.length &&
    cell !== s.tamarin && cell !== level.nest && !level.rocks.includes(cell) && !level.traps.includes(cell) &&
    !s.hunters.includes(cell) && !s.fruits.includes(cell)
  );
}

/** One step from `from` that gets strictly closer to `target`; ties keep the first direction (E, NE, NW, W, SW, SE). */
function toward(level: Level, from: number, target: number, blocked: (cell: number) => boolean): number {
  const h = hex(level.radius);
  let best = from;
  let bestD = h.dist(from, target);
  for (const n of h.nb[from]) {
    if (blocked(n)) continue;
    const d = h.dist(n, target);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

/** The fruit the tamarin wants: the nearest one, the first in reading order on a tie; the nest without fruit. */
export function targetOf(level: Level, tamarin: number, fruits: number[]): number {
  const h = hex(level.radius);
  let target = level.nest;
  let best = Infinity;
  for (const f of fruits) {
    const d = h.dist(tamarin, f);
    if (d < best) {
      best = d;
      target = f;
    }
  }
  return target;
}

function tamarinStep(level: Level, tamarin: number, hunters: number[], fruits: number[]): number {
  return toward(level, tamarin, targetOf(level, tamarin, fruits), (c) => level.rocks.includes(c) || hunters.includes(c));
}

/** Predators never cross rocks, traps, fruits, the nest or each other: a fruit is also a wall. */
function hunterStep(level: Level, i: number, hunters: number[], tamarin: number, fruits: number[]): number {
  return toward(level, hunters[i], tamarin, (c) =>
    level.rocks.includes(c) || level.traps.includes(c) || fruits.includes(c) || c === level.nest || hunters.includes(c),
  );
}

/** What happens at the end of the turn if the player waits. */
export function intent(level: Level, s: State): Intent {
  const tamarinTo = tamarinStep(level, s.tamarin, s.hunters, s.fruits);
  const fruits = s.fruits.filter((f) => f !== tamarinTo);
  const hunters = [...s.hunters];
  const safe = !level.traps.includes(tamarinTo) && tamarinTo !== level.nest;
  if (safe) for (let i = 0; i < hunters.length; i++) hunters[i] = hunterStep(level, i, hunters, tamarinTo, fruits);
  return { target: targetOf(level, s.tamarin, s.fruits), tamarinTo, huntersTo: hunters };
}

export function step(level: Level, s: State, move: Move): { state: State; events: GameEvent[] } {
  if (s.status !== 'play') throw new Error('Level over');
  const events: GameEvent[] = [];
  let fruits = s.fruits;
  let left = s.left;
  if (move !== WAIT) {
    if (!canPlace(level, s, move)) throw new Error('Illegal placement');
    fruits = [...fruits, move].sort((a, b) => a - b);
    left--;
    events.push({ t: 'place', cell: move });
  }
  const state: State = { tamarin: s.tamarin, hunters: [...s.hunters], fruits, left, turn: s.turn + 1, status: 'play' };

  const to = tamarinStep(level, s.tamarin, s.hunters, fruits);
  if (to !== s.tamarin) {
    state.tamarin = to;
    events.push({ t: 'move', from: s.tamarin, to });
  }
  if (state.fruits.includes(to)) {
    state.fruits = state.fruits.filter((f) => f !== to);
    events.push({ t: 'eat', cell: to });
  }
  if (level.traps.includes(to)) {
    state.status = 'trapped';
    events.push({ t: 'trapped', cell: to });
    return { state, events };
  }
  if (to === level.nest) {
    state.status = 'won';
    events.push({ t: 'won' });
    return { state, events };
  }
  for (let i = 0; i < state.hunters.length; i++) {
    const from = state.hunters[i];
    const next = hunterStep(level, i, state.hunters, state.tamarin, state.fruits);
    if (next !== from) {
      state.hunters[i] = next;
      events.push({ t: 'hunt', hunter: i, from, to: next });
    }
    if (next === state.tamarin) {
      state.status = 'caught';
      events.push({ t: 'caught', hunter: i });
      return { state, events };
    }
  }
  return { state, events };
}

/** 3 stars at par, 2 with one fruit more, 1 otherwise. */
export function stars(level: Level, s: State): number {
  if (s.status !== 'won') return 0;
  const used = level.fruits - s.left;
  return used <= level.par ? 3 : used === level.par + 1 ? 2 : 1;
}
