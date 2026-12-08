// French formatting for the UI.
const NBSP = ' ';

/** 75 000 ms → "1:15". */
export function formatTime(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The word to use with `n` (French: 0 and 1 are singular). */
export const plural = (n: number, singular: string, pluralForm: string): string => (Math.abs(n) < 2 ? singular : pluralForm);

export const count = (n: number, singular: string, pluralForm: string): string => `${n}${NBSP}${plural(n, singular, pluralForm)}`;
