// The game store: the run, the profile, which screen shows, and the bridge between engine events and animation.
// `run` is the truth; `view` is what the screens display. They differ only while the Branch screen
// replays the events of an action against the previous state (`anim`), then `settle()` catches up.
import { act, newRun, type Action, type GameEvent, type NewRunOptions, type RunMode, type RunState, type TroupeId } from '../core';
import { audio } from '../audio';
import { dailyKeyOfSeed } from '../meta/daily';
import { defaultProfile, loadProfile, lockedIds, saveProfile } from '../meta/profile';
import { recordAbandon, recordAction } from '../meta/record';
import { loadRun, saveRun } from '../meta/runSave';
import type { AchievementDef, Profile, RunSummary, Settings } from '../meta/types';

export type Route = 'home' | 'map' | 'branch' | 'reward' | 'shop' | 'end';
/** Screens reachable from the home screen; they all live under the `home` route. */
export type HomeScreen = 'home' | 'start' | 'collection' | 'achievements' | 'settings';

export interface Anim {
  before: RunState;
  after: RunState;
  events: GameEvent[];
}

export interface StartOptions {
  mode: RunMode;
  troupe: TroupeId;
  altitude: number;
  seed?: string;
}

const ended = (run: RunState): boolean => run.phase === 'won' || run.phase === 'lost';

let toastId = 1;

class Game {
  run = $state.raw<RunState | null>(null);
  view = $state.raw<RunState | null>(null);
  anim = $state.raw<Anim | null>(null);
  /** The player left the run for the home screen (the run stays saved). */
  atHome = $state(true);
  saved = $state.raw<RunState | null>(null);
  toasts = $state<{ id: number; text: string }[]>([]);
  /** The pause sheet (Reprendre / Abandonner), shown over any run screen. */
  pauseOpen = $state(false);

  profile = $state.raw<Profile>(defaultProfile());
  settings: Settings = $derived(this.profile.settings);
  /** Summary of the run that just ended (the last one finished or abandoned); null before the first. */
  lastSummary = $state.raw<RunSummary | null>(null);
  /** Achievements earned since the current run started, in order. */
  earnedThisRun = $state.raw<AchievementDef[]>([]);
  /** Achievements waiting for their banner. */
  banners = $state.raw<AchievementDef[]>([]);
  /** A message the player must read once (unreadable profile). */
  notice = $state<string | null>(null);
  homeScreen = $state<HomeScreen>('home');

  route: Route = $derived.by(() => {
    const v = this.view;
    if (!v || this.atHome) return 'home';
    if (v.phase === 'won' || v.phase === 'lost') return 'end';
    return v.phase;
  });

  init(): void {
    const { profile, error } = loadProfile();
    this.profile = profile;
    if (error) this.notice = error;
    this.applyAudio();
    this.saved = loadRun();
    const last = this.saved;
    // An ended run still saved (closed on the End screen) keeps its summary.
    if (last && ended(last) && profile.history[0]?.seed === last.seed) this.lastSummary = profile.history[0];
  }

  // ------------------------------------------------------------ profile

  private applyAudio(): void {
    const { sound, music } = this.profile.settings;
    audio.setEnabled({ sound, music });
  }

  /** The single door for profile changes: stores, persists, applies the settings. */
  private commit(profile: Profile): void {
    const soundChanged = profile.settings.sound !== this.profile.settings.sound || profile.settings.music !== this.profile.settings.music;
    this.profile = profile;
    if (soundChanged) this.applyAudio();
    try {
      saveProfile(profile);
    } catch (e) {
      this.toast(`Sauvegarde impossible : ${(e as Error).message}`);
    }
  }

  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
    if (this.profile.settings[key] === value) return;
    this.commit({ ...this.profile, settings: { ...this.profile.settings, [key]: value } });
  }

  markTutorialDone(): void {
    if (!this.profile.tutorialDone) this.commit({ ...this.profile, tutorialDone: true });
  }

  /** Wipes the progression (settings are kept); the run in progress goes with it. */
  resetProgress(): void {
    const fresh = defaultProfile();
    fresh.settings = this.profile.settings;
    this.commit(fresh);
    this.lastSummary = null;
    this.earnedThisRun = [];
    this.banners = [];
    this.clearRun();
  }

  /** Debug hook: swaps the profile without going through the recorder. */
  setProfile(profile: Profile): void {
    this.commit(profile);
  }

  private take(res: { profile: Profile; earned: AchievementDef[]; summary: RunSummary | null }): void {
    this.commit(res.profile);
    if (res.summary) this.lastSummary = res.summary;
    if (res.earned.length) {
      this.earnedThisRun = [...this.earnedThisRun, ...res.earned];
      this.banners = [...this.banners, ...res.earned];
      audio.sfx('unlock');
    }
  }

  // ------------------------------------------------------------ run lifecycle

  /** The unfinished run the player could pick up again, if any. */
  get resumable(): RunState | null {
    const run = this.run ?? this.saved;
    return run && !ended(run) ? run : null;
  }

  /** Starts an expedition; an unfinished one still saved is abandoned (and recorded as lost) first. */
  startRun(opts: StartOptions): void {
    const old = this.run ?? this.saved;
    if (old && !ended(old)) this.take(recordAbandon(this.profile, old, new Date()));
    const seed = opts.seed ?? Math.random().toString(36).slice(2, 10);
    const run = newRun({ ...opts, seed, locked: lockedIds(this.profile) });
    this.anim = null;
    this.run = run;
    this.view = run;
    this.saved = null;
    this.atHome = false;
    this.homeScreen = 'home';
    this.lastSummary = null;
    this.earnedThisRun = [];
    this.persist(run);
  }

  /** Debug and test shortcut: a normal run with the first troupe unless told otherwise. */
  newGame(opts?: Partial<NewRunOptions>): void {
    this.startRun({ mode: 'normal', troupe: 'empereur', altitude: 0, ...opts });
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
    this.homeScreen = 'home';
    this.saved = this.run;
  }

  /** Leaves the unfinished run for good: recorded as a defeat (daily included), save forgotten. */
  abandonRun(): void {
    const run = this.run ?? this.saved;
    if (run && !ended(run)) this.take(recordAbandon(this.profile, run, new Date()));
    this.clearRun();
  }

  /** Forgets the run without recording anything (it was already recorded, or ended normally). */
  clearRun(): void {
    this.anim = null;
    this.run = null;
    this.view = null;
    this.saved = null;
    this.atHome = true;
    this.homeScreen = 'home';
    this.pauseOpen = false;
    saveRun(null);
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
      saveRun(run);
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
    this.take(recordAction(this.profile, cur, res.run, res.events, new Date()));
    return true;
  }

  /** The displayed run catches up with the truth. */
  settle(): void {
    if (!this.anim && this.view === this.run) return;
    this.anim = null;
    this.view = this.run;
  }

  /** The banner shown next leaves the queue. */
  shiftBanner(): AchievementDef | null {
    const [next, ...rest] = this.banners;
    this.banners = rest;
    return next ?? null;
  }

  /** Date key of today's daily if `run` is that daily, else null. */
  dailyKeyOf(run: RunState | null): string | null {
    return run?.mode === 'daily' ? dailyKeyOfSeed(run.seed) : null;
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
