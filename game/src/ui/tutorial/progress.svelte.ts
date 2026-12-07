// Tutorial progress. The profile flag (when the store has one) says "finished"; the steps already shown
// live in localStorage so a reload resumes where the player was.
import { ext } from '../gameExt';

const KEY = 'tamarin:tuto';

interface Saved { done: boolean; seen: string[] }

function load(): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    return { done: !!raw?.done, seen: Array.isArray(raw?.seen) ? raw.seen : [] };
  } catch {
    return { done: false, seen: [] };
  }
}

class Tutorial {
  private saved = $state<Saved>(load());
  /** The scoring numbers stay on the score line (step 2 points at them). */
  hold = $state(false);

  get active(): boolean {
    return !this.saved.done && !(ext.profile?.tutorialDone ?? false);
  }
  has(id: string): boolean {
    return this.saved.seen.includes(id);
  }
  mark(id: string): void {
    if (this.has(id)) return;
    this.saved = { ...this.saved, seen: [...this.saved.seen, id] };
    this.write();
  }
  finish(): void {
    this.saved = { ...this.saved, done: true };
    this.hold = false;
    this.write();
    ext.markTutorialDone?.();
  }
  /** Called when a scoring animation ends: the first chain's numbers stay for step 2. */
  maybeHold(): void {
    if (this.active && !this.has('score')) this.hold = true;
  }
  private write(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.saved));
    } catch {
      /* private mode: the tutorial simply restarts */
    }
  }
}

export const tuto = new Tutorial();
