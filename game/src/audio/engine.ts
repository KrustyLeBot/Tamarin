import type { AudioEngine, Music, Sfx, SfxOptions } from './index';
import { createEngine, type Core } from './core';

export { createEngine } from './core';

class WebAudioEngine implements AudioEngine {
  private ctx: AudioContext | null = null;
  private core: Core | null = null;
  private flags = { sound: true, music: true };
  private track: Music = null;
  private paused = false;
  private wasRunning = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  unlock(): void {
    try {
      if (typeof window === 'undefined') return;
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor({ latencyHint: 'interactive' });
        this.core = createEngine(this.ctx);
        this.core.setEnabled(this.flags);
        this.core.setMusic(this.track);
      }
      this.paused = false;
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
      this.ensureTimer();
    } catch {
      // audio is never allowed to break the game
    }
  }

  sfx(name: Sfx, options?: SfxOptions): void {
    if (!this.core || this.paused) return;
    try {
      this.core.sfx(name, options);
    } catch {
      /* see unlock */
    }
  }

  setMusic(track: Music): void {
    this.track = track;
    if (!this.core) return;
    try {
      this.core.setMusic(track);
      this.ensureTimer();
    } catch {
      /* see unlock */
    }
  }

  setEnabled(flags: { sound: boolean; music: boolean }): void {
    this.flags = { ...flags };
    try {
      this.core?.setEnabled(this.flags);
    } catch {
      /* see unlock */
    }
  }

  pause(): void {
    if (!this.ctx) return;
    this.paused = true;
    this.clearTimer();
    try {
      this.wasRunning = this.ctx.state === 'running';
      if (this.wasRunning) void this.ctx.suspend().catch(() => {});
    } catch {
      /* see unlock */
    }
  }

  resume(): void {
    if (!this.ctx) return;
    this.paused = false;
    try {
      if (this.wasRunning) void this.ctx.resume().catch(() => {});
      this.wasRunning = false;
      this.ensureTimer();
    } catch {
      /* see unlock */
    }
  }

  private ensureTimer() {
    if (this.timer || this.paused || !this.core?.busy) return;
    this.timer = setInterval(() => {
      const { ctx, core } = this;
      if (!ctx || !core) return;
      try {
        core.advance(ctx.currentTime + 0.3);
      } catch {
        /* see unlock */
      }
      if (!core.busy) this.clearTimer();
    }, 100);
  }

  private clearTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}

export const audio: AudioEngine = new WebAudioEngine();
