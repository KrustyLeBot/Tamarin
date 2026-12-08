// The hub store: profile, which screen shows, the play session wrapped around a puzzle, toasts.
import { audio } from '../audio';
import { dailySeed, levelSeed, type PlayResult, type PuzzleDef } from '../hub/types';
import { localDateKey, recordDaily, weekdayOf } from '../meta/daily';
import { defaultProfile, loadProfile, saveProfile } from '../meta/profile';
import { dropSave, putSave, recordSolve } from '../meta/progress';
import type { Profile, Settings } from '../meta/types';

export interface PlaySession {
  def: PuzzleDef;
  difficulty: string;
  /** 0-based grid number, null for a daily grid. */
  n: number | null;
  /** Date key of a daily grid, null otherwise. */
  date: string | null;
  seed: string;
  saved: unknown | null;
  /** Changes to remount the puzzle (replay, next grid). */
  nonce: number;
}

export type Screen = { name: 'home' } | { name: 'settings' } | { name: 'puzzle'; id: string } | { name: 'play'; session: PlaySession };

export interface Win {
  result: PlayResult;
  /** First solve of this daily grid, which is the one recorded. */
  firstDaily: boolean;
}

let toastId = 1;

class Game {
  profile = $state<Profile>(defaultProfile());
  screen = $state.raw<Screen>({ name: 'home' });
  pauseOpen = $state(false);
  won = $state.raw<Win | null>(null);
  toasts = $state<{ id: number; text: string }[]>([]);
  /** Set when the saved profile could not be read: shown once. */
  notice = $state<string | null>(null);
  today = $state(localDateKey(new Date()));

  get settings(): Settings {
    return this.profile.settings;
  }

  init(): void {
    const { profile, error } = loadProfile();
    this.profile = profile;
    this.notice = error;
    this.applyAudio();
  }

  /** A new day may have started while the app was in the background. */
  refreshDay(): void {
    this.today = localDateKey(new Date());
  }

  setProfile(p: Profile): void {
    this.profile = p;
    this.applyAudio();
    this.persist();
  }

  persist(): void {
    try {
      saveProfile(this.profile);
    } catch (e) {
      this.toast(`Sauvegarde impossible : ${(e as Error).message}`);
    }
  }

  private applyAudio(): void {
    audio.setEnabled({ sound: this.settings.sound, music: this.settings.music });
  }

  setSetting(key: keyof Settings, value: boolean): void {
    this.profile.settings[key] = value;
    this.applyAudio();
    this.persist();
  }

  /** Erases progress, attempts and the daily record; settings stay. */
  resetProgress(): void {
    this.setProfile({ ...defaultProfile(), settings: this.profile.settings });
  }

  // ------------------------------------------------------------ navigation

  home(): void {
    this.leavePlay();
    this.screen = { name: 'home' };
  }

  openSettings(): void {
    this.screen = { name: 'settings' };
  }

  openPuzzle(id: string): void {
    this.leavePlay();
    this.screen = { name: 'puzzle', id };
  }

  private leavePlay(): void {
    this.pauseOpen = false;
    this.won = null;
  }

  private start(session: Omit<PlaySession, 'saved' | 'nonce'>): void {
    this.leavePlay();
    this.screen = { name: 'play', session: { ...session, saved: this.profile.saves[session.seed] ?? null, nonce: 0 } };
  }

  openGrid(def: PuzzleDef, difficulty: string, n: number): void {
    this.start({ def, difficulty, n, date: null, seed: levelSeed(def.id, difficulty, n) });
  }

  openDaily(def: PuzzleDef): void {
    const date = this.today;
    this.start({ def, difficulty: def.dailyDifficulty(weekdayOf(date)), n: null, date, seed: dailySeed(def.id, date) });
  }

  /** The system back gesture and the back arrows. */
  back(): void {
    const s = this.screen;
    if (s.name === 'play') this.openPuzzle(s.session.def.id);
    else this.home();
  }

  // ------------------------------------------------------------ play session

  get session(): PlaySession | null {
    return this.screen.name === 'play' ? this.screen.session : null;
  }

  /** Grid that follows the current one, if it exists. */
  get nextGrid(): number | null {
    const s = this.session;
    if (!s || s.n === null) return null;
    const count = s.def.count?.(s.difficulty);
    return count !== undefined && s.n + 1 >= count ? null : s.n + 1;
  }

  onsave(snapshot: unknown): void {
    const s = this.session;
    if (!s || this.won) return;
    putSave(this.profile, s.seed, snapshot);
    this.persist();
  }

  ondone(result: PlayResult): void {
    const s = this.session;
    if (!s || this.won) return;
    dropSave(this.profile, s.seed);
    const rec = { stars: result.stars, timeMs: result.timeMs };
    let firstDaily = false;
    if (s.date) firstDaily = recordDaily(this.profile, s.date, s.def.id, rec);
    else if (s.n !== null) recordSolve(this.profile, s.def.id, s.difficulty, s.n, rec);
    this.persist();
    this.won = { result, firstDaily };
    audio.sfx('win');
  }

  private remount(session: PlaySession): void {
    this.leavePlay();
    this.screen = { name: 'play', session: { ...session, nonce: session.nonce + 1 } };
  }

  replay(): void {
    const s = this.session;
    if (!s) return;
    dropSave(this.profile, s.seed);
    this.persist();
    this.remount({ ...s, saved: null });
  }

  next(): void {
    const s = this.session;
    const n = this.nextGrid;
    if (s && n !== null) this.openGrid(s.def, s.difficulty, n);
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
