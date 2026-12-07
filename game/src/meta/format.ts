// French number formatting for the whole UI.
const THIN = ' ';
const NBSP = ' ';
const MINUS = '−';

function group(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, THIN);
}

function trimDecimals(n: number, max: number): string {
  return n.toFixed(max).replace(/\.?0+$/, '').replace('.', ',');
}

/** Integers up to 999 999, then `1,25 M`, `3,4 Md`, then `1,2e15`. */
export function fmt(n: number): string {
  if (Number.isNaN(n)) return '0';
  if (!Number.isFinite(n)) return n > 0 ? '∞' : `${MINUS}∞`;
  const rounded = Math.round(n);
  if (rounded === 0) return '0';
  const sign = rounded < 0 ? MINUS : '';
  const abs = Math.abs(rounded);
  if (abs < 1e6) return sign + group(String(abs));
  const millions = Math.round((abs / 1e6) * 100) / 100;
  if (millions < 1000) return `${sign}${trimDecimals(millions, 2)}${NBSP}M`;
  const billions = Math.round((abs / 1e9) * 100) / 100;
  if (billions < 1000) return `${sign}${trimDecimals(billions, 2)}${NBSP}Md`;
  const [mantissa, exp] = abs.toExponential(2).split('e');
  return `${sign}${trimDecimals(Number(mantissa), 2)}e${Number(exp)}`;
}

/** Zeste multiplier without the `×`: at most 2 decimals, comma, no trailing zeros. */
export function fmtZeste(n: number): string {
  if (!Number.isFinite(n)) return fmt(n);
  const [int, dec] = trimDecimals(Math.abs(n), 2).split(',');
  const text = group(int) + (dec ? `,${dec}` : '');
  return n < 0 && text !== '0' ? MINUS + text : text;
}

export function fmtSigned(n: number): string {
  const text = fmt(n);
  return n > 0 && text !== '0' ? `+${text}` : text;
}

/** The word to use with `n` (French: 0 and 1 are singular). */
export const plural = (n: number, singular: string, pluralForm: string): string => (Math.abs(n) < 2 ? singular : pluralForm);
