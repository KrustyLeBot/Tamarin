// Sound contract used by the UI. Everything is synthesised with WebAudio: no audio files.

export type Sfx =
  | 'link' // a fruit joins the chain being drawn; `step` = its position, the pitch climbs with it
  | 'unlink' // the chain is shortened by dragging back
  | 'invalid' // released a chain that is too short
  | 'release' // a valid chain is launched
  | 'tile' // one fruit scores; `step` climbs along the chain
  | 'totem' // a totem triggers
  | 'mult' // a ×Zeste effect lands
  | 'total' // the final score slams in; `intensity` 0..1 from its size
  | 'noix'
  | 'toss'
  | 'fall' // new fruits land
  | 'reshuffle'
  | 'bossAct'
  | 'win'
  | 'lose'
  | 'climbWon' // the whole climb is won
  | 'buy'
  | 'sell'
  | 'reroll'
  | 'pack'
  | 'levelUp'
  | 'unlock'
  | 'click'
  | 'error'
  | 'place' // a fruit lands on the clearing
  | 'hop' // a tamarin jumps; `step` = its rank in the troupe
  | 'crunch' // a fruit is eaten
  | 'ice' // a tamarin is frozen
  | 'prowl' // a hunter steps closer
  | 'ripen'; // fruits become ripe

export type Music = 'menu' | 'run' | 'boss' | 'shop' | null;

export interface SfxOptions {
  step?: number;
  intensity?: number;
}

export interface AudioEngine {
  /** Must be called from a user gesture before anything can sound. */
  unlock(): void;
  sfx(name: Sfx, options?: SfxOptions): void;
  setMusic(track: Music): void;
  setEnabled(flags: { sound: boolean; music: boolean }): void;
  /** App sent to the background / brought back. */
  pause(): void;
  resume(): void;
}

export { audio } from './engine';
