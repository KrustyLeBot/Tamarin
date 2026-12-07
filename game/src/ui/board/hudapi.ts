// What the scoring sequencer may ask of the Branch screen's HUD.
export interface ScoreView {
  mode: 'idle' | 'live' | 'count';
  label: string;
  length: number;
  pulpe: number;
  zeste: number;
  nectar: number | null;
}

export type HudEl = 'pulpe' | 'zeste' | 'nectar' | 'noix' | 'quota' | 'boss' | 'score';

export interface HudApi {
  el(name: HudEl): HTMLElement | null;
  totemEl(uid: number): HTMLElement | null;
  setScore(patch: Partial<ScoreView>): void;
  bump(which: 'pulpe' | 'zeste' | 'nectar' | 'label'): void;
  slam(): void;
  setQuota(score: number): void;
  setNoix(n: number): void;
  setMoves(n: number): void;
  setBadge(uid: number, text: string): void;
  bumpTotem(uid: number): void;
  hideTotem(uid: number): void;
  crumbleTotem(uid: number): void;
  bossPulse(): void;
  toast(text: string): void;
  shake(amount: number): void;
  flash(amount: number): void;
}
