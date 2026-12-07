// French number formatting. A colleague will replace this file with src/meta/format.ts (same names).
const NNBSP = ' ';

function group(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);
}

function compact(n: number): string {
  const units: [number, string][] = [[1e12, 'Bn'], [1e9, 'Md'], [1e6, 'M']];
  for (const [v, s] of units) {
    if (n >= v) {
      const x = Math.floor((n / v) * 10) / 10;
      return `${String(x).replace('.', ',')}${NNBSP}${s}`;
    }
  }
  return group(n);
}

/** Integer score or count: "12 345", compact "1,2 M" above 999 999. */
export function fmt(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const v = Math.floor(n);
  const abs = Math.abs(v);
  const text = abs > 999_999 ? compact(abs) : group(abs);
  return v < 0 ? `−${text}` : text;
}

/** Zeste: at most 2 decimals, decimal comma, no trailing zeros. */
export function fmtZeste(z: number): string {
  if (!Number.isFinite(z)) return '1';
  if (z > 999_999) return compact(z);
  const rounded = Math.round(z * 100) / 100;
  const [int, dec] = String(rounded).split('.');
  return dec ? `${group(Number(int))},${dec}` : group(Number(int));
}

export const signed = (n: number): string => (n >= 0 ? `+${fmt(n)}` : fmt(n));
