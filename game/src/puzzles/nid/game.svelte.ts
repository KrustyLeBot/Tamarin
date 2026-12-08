// One attempt at a level: the states played so far (the undo history), what is drawn while a turn
// plays out, hints, and the clock. Rules and solver come from the engine files next to it.
import { audio } from '../../audio';
import type { PlayResult } from '../../hub/types';
import { game } from '../../state/game.svelte';
import { buzz } from '../../ui/feedback';
import { canPlace, intent, start, stars, step } from './rules';
import type { HintReply, HintRequest } from './hint.worker';
import { WAIT, type GameEvent, type Intent, type Level, type Move, type State } from './types';

/** What the board draws: the state, plus the mood of the tamarin and a counter that replays the hop. */
export interface View {
  tamarin: number;
  hunters: number[];
  fruits: number[];
  left: number;
  turn: number;
  mood: 'idle' | 'won' | 'trapped' | 'caught';
  hop: number;
}

export interface Burst {
  id: number;
  cell: number;
}

interface Snapshot {
  states: State[];
  hints: number;
  ms: number;
}

const MOOD: Record<string, View['mood']> = { won: 'won', trapped: 'trapped', caught: 'caught' };
const viewOf = (s: State, hop = 0): View => ({ tamarin: s.tamarin, hunters: [...s.hunters], fruits: [...s.fruits], left: s.left, turn: s.turn, mood: MOOD[s.status] ?? 'idle', hop });

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);
const isNums = (x: unknown): x is number[] => Array.isArray(x) && x.every(isNum);

/** A saved attempt that does not fit this level is ignored rather than trusted. */
function restore(saved: unknown, level: Level): Snapshot | null {
  const s = saved as Partial<Snapshot> | null;
  if (!s || !Array.isArray(s.states) || s.states.length === 0 || !isNum(s.hints) || typeof s.ms !== 'number') return null;
  const ok = s.states.every(
    (st) => isNum(st?.tamarin) && isNums(st.hunters) && st.hunters.length === level.hunters.length && isNums(st.fruits) && isNum(st.left) && isNum(st.turn) && st.status === 'play',
  );
  return ok ? (s as Snapshot) : null;
}

let active: NidGame | null = null;

/** The attempt on screen, for the debug hook. */
export const activeNid = (): NidGame | null => active;
export const setActive = (g: NidGame | null): void => {
  active = g;
};

const WIN_DELAY = 750;

export class NidGame {
  readonly level: Level;
  /** The states of the attempt still being played, the latest last (a lost state is not in it). */
  states = $state.raw<State[]>([]);
  /** The state after the last turn, as it will be once the animation ends. */
  last = $state.raw<State>(null as unknown as State);
  view = $state.raw<View>(null as unknown as View);
  /** Cell picked for a fruit, waiting for a second tap to confirm. */
  pending = $state<number | null>(null);
  busy = $state(false);
  bursts = $state.raw<Burst[]>([]);
  hintCell = $state<number | null>(null);
  hintWait = $state(false);
  hintBusy = $state(false);
  note = $state<string | null>(null);
  hints = 0;

  private worker: Worker | null = null;
  private gen = 0;
  private burstId = 1;
  private doneTimer = 0;
  private noteTimer = 0;
  private ms = 0;
  private since: number | null = null;
  private finished = false;

  constructor(
    level: Level,
    saved: unknown,
    private readonly onsave: (s: Snapshot) => void,
    private readonly ondone: (r: PlayResult) => void,
  ) {
    this.level = level;
    const snap = restore(saved, level);
    this.states = snap ? snap.states : [start(level)];
    this.hints = snap?.hints ?? 0;
    this.ms = snap?.ms ?? 0;
    this.last = this.states[this.states.length - 1];
    this.view = viewOf(this.last);
  }

  // ------------------------------------------------------------ clock

  setPaused(paused: boolean): void {
    if (paused && this.since !== null) {
      this.ms += performance.now() - this.since;
      this.since = null;
    } else if (!paused && this.since === null && !this.finished) this.since = performance.now();
  }

  get elapsed(): number {
    return Math.round(this.ms + (this.since === null ? 0 : performance.now() - this.since));
  }

  dispose(): void {
    this.gen++;
    this.stopWorker();
    clearTimeout(this.doneTimer);
    clearTimeout(this.noteTimer);
  }

  // ------------------------------------------------------------ what the board shows

  get playing(): boolean {
    return this.last.status === 'play';
  }

  get failed(): 'trapped' | 'caught' | null {
    return !this.busy && (this.last.status === 'trapped' || this.last.status === 'caught') ? this.last.status : null;
  }

  get canUndo(): boolean {
    if (this.finished || this.last.status === 'won') return false;
    return this.last.status !== 'play' || this.states.length > 1;
  }

  /** Where everyone is heading, counting the fruit the player is about to confirm. */
  get preview(): Intent | null {
    if (this.busy || !this.playing) return null;
    const s = this.last;
    const base = this.pending === null ? s : { ...s, fruits: [...s.fruits, this.pending].sort((a, b) => a - b), left: s.left - 1 };
    return intent(this.level, base);
  }

  // ------------------------------------------------------------ input

  tap(cell: number): void {
    if (this.busy) return this.settle();
    if (!this.playing) return;
    if (!canPlace(this.level, this.last, cell)) {
      this.pending = null;
      return;
    }
    this.clearHint();
    if (this.pending === cell) return this.play(cell);
    audio.sfx('click');
    buzz('tick');
    this.pending = cell;
  }

  wait(): void {
    if (this.busy) return this.settle();
    if (this.playing) this.play(WAIT);
  }

  undo(): void {
    if (!this.canUndo) return;
    this.rewind(this.last.status === 'play' ? this.states.slice(0, -1) : this.states);
  }

  restart(): void {
    if (this.last.status === 'won') return;
    this.rewind([start(this.level)]);
  }

  private rewind(states: State[]): void {
    this.gen++;
    this.busy = false;
    this.states = states;
    this.last = states[states.length - 1];
    this.view = viewOf(this.last, this.view.hop);
    this.pending = null;
    this.clearHint();
    audio.sfx('click');
    this.save();
  }

  private save(): void {
    this.onsave({ states: this.states, hints: this.hints, ms: this.elapsed });
  }

  private play(move: Move): void {
    const { state, events } = step(this.level, this.last, move);
    this.pending = null;
    this.clearHint();
    this.last = state;
    // A lost or won state is never stored: Annuler returns to the state before the last turn.
    if (state.status === 'play') this.states = [...this.states, state];
    if (state.status !== 'won') this.save();
    void this.animate(events, state);
  }

  // ------------------------------------------------------------ animation

  /** Skips to the end of the running animation. */
  settle(): void {
    this.gen++;
    this.busy = false;
    this.view = viewOf(this.last, this.view.hop);
  }

  private async animate(events: GameEvent[], after: State): Promise<void> {
    const id = ++this.gen;
    this.busy = true;
    const k = game.settings.fast ? 0.5 : 1;
    const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms * k));
    this.view = { ...this.view, turn: after.turn };
    for (const e of events) {
      if (id !== this.gen) return;
      const v = this.view;
      switch (e.t) {
        case 'place':
          this.view = { ...v, fruits: [...v.fruits, e.cell].sort((a, b) => a - b), left: v.left - 1 };
          audio.sfx('place');
          buzz('tick');
          await pause(240);
          break;
        case 'move':
          this.view = { ...v, tamarin: e.to, hop: v.hop + 1 };
          audio.sfx('hop');
          buzz('light');
          await pause(300);
          break;
        case 'eat':
          this.view = { ...v, fruits: v.fruits.filter((c) => c !== e.cell) };
          this.burst(e.cell);
          audio.sfx('crunch');
          buzz('medium');
          await pause(220);
          break;
        case 'hunt':
          this.view = { ...v, hunters: v.hunters.map((c, i) => (i === e.hunter ? e.to : c)) };
          audio.sfx('prowl');
          await pause(280);
          break;
        case 'won':
          this.view = { ...v, mood: 'won' };
          break;
        case 'trapped':
        case 'caught':
          this.view = { ...v, mood: e.t };
          audio.sfx('lose');
          buzz('error');
          break;
      }
    }
    if (id !== this.gen) return;
    this.busy = false;
    this.view = viewOf(after, this.view.hop);
    if (after.status === 'won') this.celebrate(after);
  }

  private burst(cell: number): void {
    const b = { id: this.burstId++, cell };
    this.bursts = [...this.bursts, b];
    setTimeout(() => (this.bursts = this.bursts.filter((x) => x.id !== b.id)), 600);
  }

  private celebrate(s: State): void {
    if (this.finished) return;
    this.finished = true;
    this.setPaused(true);
    this.doneTimer = window.setTimeout(() => this.ondone({ timeMs: this.elapsed, hints: this.hints, mistakes: 0, stars: stars(this.level, s) }), WIN_DELAY);
  }

  // ------------------------------------------------------------ hint

  private clearHint(): void {
    this.stopWorker();
    this.hintCell = null;
    this.hintWait = false;
    this.note = null;
  }

  /** The solver's next move from here, searched in a worker so the screen never freezes. */
  askHint(): void {
    if (this.busy || !this.playing || this.hintBusy) return;
    this.clearHint();
    this.pending = null;
    this.hintBusy = true;
    const at = this.last;
    const worker = new Worker(new URL('./hint.worker.ts', import.meta.url), { type: 'module' });
    this.worker = worker;
    worker.onmessage = (e: MessageEvent<HintReply>) => {
      this.stopWorker();
      if (this.last !== at) return;
      if (e.data === null) return this.say('Plus de solution d’ici : annule un coup.');
      this.hints++;
      if (e.data === WAIT) this.hintWait = true;
      else this.hintCell = e.data;
      this.save();
    };
    worker.onerror = () => {
      this.stopWorker();
      this.say('L’indice est indisponible pour le moment.');
    };
    worker.postMessage({ level: this.level, state: at } satisfies HintRequest);
  }

  private stopWorker(): void {
    this.worker?.terminate();
    this.worker = null;
    this.hintBusy = false;
  }

  private say(text: string): void {
    this.note = text;
    clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => (this.note = null), 4500);
  }
}
