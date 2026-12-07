// Contract between the web game and its host. On Android the shell injects `window.TamarinNative`
// (app/src/main/java/app/tamarin/NativeBridge.kt); in a plain browser a local fallback is used.

export type UpdatePhase = 'idle' | 'checking' | 'upToDate' | 'available' | 'downloading' | 'ready' | 'failed';

export interface UpdateState {
  phase: UpdatePhase;
  installedBuild: number;
  /** Build number of the release on offer (available, downloading, ready, failed-with-release). */
  build?: number;
  /** 0..1 while downloading. */
  progress?: number;
  /** Why the install did not start (permission to grant). */
  note?: string | null;
  /** Error text when phase is `failed`. */
  message?: string;
  /** Whether the update banner shows (an offer not put off with "Plus tard", or a download under way). */
  showBanner: boolean;
}

export type UpdateAction = 'checkOnOpen' | 'check' | 'download' | 'install' | 'later' | 'cancel';
export type Haptic = 'tick' | 'light' | 'medium' | 'heavy' | 'success' | 'error';

interface NativeApi {
  getInfo(): string;
  getUpdateState(): string;
  updateAction(action: string): void;
  saveData(key: string, value: string): void;
  loadData(key: string): string | null;
  haptic(kind: string): void;
}

declare global {
  interface Window {
    TamarinNative?: NativeApi;
    /** Called by the shell whenever the update state changes. */
    __tamarinUpdate?: (state: UpdateState) => void;
    /** Called by the shell on the system back gesture; return true when the game handled it. */
    __tamarinBack?: () => boolean;
    __tamarinPause?: () => void;
    __tamarinResume?: () => void;
  }
}

const native = typeof window !== 'undefined' ? window.TamarinNative : undefined;

export const isNative = native !== undefined;

export function getInfo(): { build: number; version: string } {
  return native ? JSON.parse(native.getInfo()) : { build: 0, version: 'dev' };
}

export function getUpdateState(): UpdateState {
  return native ? JSON.parse(native.getUpdateState()) : { phase: 'idle', installedBuild: 0, showBanner: false };
}

export function updateAction(action: UpdateAction): void {
  native?.updateAction(action);
}

export function onUpdateState(listener: (state: UpdateState) => void): void {
  window.__tamarinUpdate = listener;
}

export function saveData(key: string, value: string): void {
  if (native) native.saveData(key, value);
  else localStorage.setItem(`tamarin:${key}`, value);
}

export function loadData(key: string): string | null {
  return native ? native.loadData(key) : localStorage.getItem(`tamarin:${key}`);
}

const BROWSER_PATTERNS: Record<Haptic, number | number[]> = {
  tick: 4, light: 8, medium: 16, heavy: 30, success: [10, 40, 20], error: [30, 40, 30],
};

export function haptic(kind: Haptic): void {
  if (native) native.haptic(kind);
  else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(BROWSER_PATTERNS[kind]);
}
