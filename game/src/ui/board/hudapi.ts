// What the day sequencer may ask of the Branch screen's HUD.
export interface ScoreView {
  mode: 'idle' | 'live' | 'count';
  label: string;
  eaters: number;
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
  setDays(n: number): void;
  setBadge(uid: number, text: string): void;
  bumpTotem(uid: number): void;
  hideTotem(uid: number): void;
  crumbleTotem(uid: number): void;
  bossPulse(): void;
  toast(text: string): void;
  shake(amount: number): void;
  flash(amount: number): void;
  /** Rectangle of a card of the hand, for the fruit that leaves it. */
  cardRect(tileId: number): DOMRect | null;
  /** The card leaves the hand without a flourish. */
  takeCard(tileId: number): void;
  /** The whole hand is thrown away. */
  clearHand(): void;
  /** New cards slide in. */
  dealCards(tiles: import('../../core').Tile[]): void;
}
