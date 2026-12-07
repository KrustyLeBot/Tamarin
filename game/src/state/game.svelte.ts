// The game store: the run, which screen shows, and the bridge between engine events and animation.
// `run` is the truth; `view` is what the screens display. They differ only while the Branch screen
// replays the events of an action against the previous state (`anim`), then `settle()` catches up.
import { SAVE_VERSION, act, newRun, type Action, type GameEvent, type NewRunOptions, type RunState } from '../core';
import { audio } from '../audio';
import { loadData, saveData } from '../platform/bridge';

export type Route = 'home' | 'map' | 'branch' | 'reward' | 'shop' | 'end';

export interface Anim {
  before: RunState;
  after: RunState;
  events: GameEvent[];
}

const SAVE_KEY = 'run';

// ---------------------------------------------------------------- META INTEGRATION POINT
// The meta layer (profile, unlocks, daily, statistics) plugs in here and nowhere else.
/** Content ids the profile has not unlocked: passed to every `newRun`. */
export let locked: string[] = [];
export function setLocked(ids: string[]): void {
  locked = ids;
}
/** Called after every successful action, with the states before and after and the engine events. */
export function afterAction(_before: RunState, _after: RunState, _events: GameEvent[]): void {}
// ----------------------------------------------------------------

function readSave(): RunState | null {
  const raw = loadData(SAVE_KEY);
  if (!raw) return null;
  try {
    const run = JSON.parse(raw) as RunState;
    if (run.v !== SAVE_VERSION || typeof run.phase !== 'string' || !run.rng) return null;
    return run;
  } catch {
    return null;
  }
}

let toastId = 1;

class Game {
  run = $state.raw<RunState | null>(null);
  view = $state.raw<RunState | null>(null);
  anim = $state.raw<Anim | null>(null);
  /** The player left the run for the home screen (the run stays saved). */
  atHome = $state(true);
  saved = $state.raw<RunState | null>(null);
  toasts = $state<{ id: number; text: string }[]>([]);
  /** Placeholder for the profile's settings. */
  settings = $state({ fast: false, haptics: true });
  /** Set by the Branch screen: true while an external sync or a modal wants input off. */
  paused = $state(false);
  /** The pause sheet (Reprendre / Abandonner), shown over any run screen. */
  pauseOpen = $state(false);

  route: Route = $derived.by(() => {
    const v = this.view;
    if (!v || this.atHome) return 'home';
    if (v.phase === 'won' || v.phase === 'lost') return 'end';
    return v.phase;
  });

  init(): void {
    this.saved = readSave();
  }

  newGame(opts?: Partial<NewRunOptions>): void {
    const seed = opts?.seed ?? Math.random().toString(36).slice(2, 10);
    const run = newRun({ seed, mode: 'normal', troupe: 'empereur', altitude: 0, ...opts, locked });
    this.anim = null;
    this.run = run;
    this.view = run;
    this.atHome = false;
    this.persist(run);
  }

  continueGame(): void {
    const run = this.run ?? this.saved;
    if (!run) return;
    this.run = run;
    this.view = run;
    this.anim = null;
    this.atHome = false;
  }

  /** Back to the home screen, run kept. */
  goHome(): void {
    this.settle();
    this.atHome = true;
    this.saved = this.run;
  }

  /** Ends the expedition for good and forgets the save. */
  clearRun(): void {
    this.anim = null;
    this.run = null;
    this.view = null;
    this.saved = null;
    this.atHome = true;
    saveData(SAVE_KEY, '');
  }

  /** Debug hook: swaps the run without going through the engine. */
  setRun(run: RunState): void {
    this.anim = null;
    this.run = run;
    this.view = run;
    this.atHome = false;
    this.persist(run);
  }

  private persist(run: RunState): void {
    try {
      saveData(SAVE_KEY, JSON.stringify(run));
    } catch (e) {
      this.toast(`Sauvegarde impossible : ${(e as Error).message}`);
    }
  }

  dispatch(action: Action): boolean {
    const cur = this.run;
    if (!cur) return false;
    if (this.anim) this.settle();
    let res;
    try {
      res = act(cur, action);
    } catch (e) {
      this.toast((e as Error).message);
      audio.sfx('error');
      return false;
    }
    this.run = res.run;
    this.persist(res.run);
    if (cur.phase === 'branch' && res.events.length > 0) this.anim = { before: cur, after: res.run, events: res.events };
    else this.view = res.run;
    afterAction(cur, res.run, res.events);
    return true;
  }

  /** The displayed run catches up with the truth. */
  settle(): void {
    if (!this.anim && this.view === this.run) return;
    this.anim = null;
    this.view = this.run;
  }

  toast(text: string): void {
    const id = toastId++;
    this.toasts = [...this.toasts.slice(-2), { id, text }];
    setTimeout(() => {
      this.toasts = this.toasts.filter((t) => t.id !== id);
    }, 2400);
  }
}

export const game = new Game();
