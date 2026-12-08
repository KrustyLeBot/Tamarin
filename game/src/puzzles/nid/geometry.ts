// Screen geometry of the clearing: where each hex cell sits in the board's pixel box, and back.
import { hex } from './hex';

const SQ3 = Math.sqrt(3);
/** Largest hex size, so a small clearing does not blow up on a big screen. */
const MAX_SIZE = 46;

export interface Layout {
  radius: number;
  /** Hex size: centre to corner, in px. */
  s: number;
  /** Width of one cell (flat side to flat side). */
  cw: number;
  w: number;
  h: number;
  /** Centre of every cell, in px inside the board box. */
  pos: { x: number; y: number }[];
}

export function layoutFor(radius: number, availW: number, availH: number): Layout {
  const h = hex(radius);
  const s = Math.max(8, Math.min(MAX_SIZE, availW / ((2 * radius + 1) * SQ3), availH / (3 * radius + 2)));
  const w = (2 * radius + 1) * SQ3 * s;
  const ht = (3 * radius + 2) * s;
  const pos = h.cells.map(({ q, r }) => ({ x: w / 2 + SQ3 * s * (q + r / 2), y: ht / 2 + 1.5 * s * r }));
  return { radius, s, cw: SQ3 * s, w, h: ht, pos };
}

/** Cell under a point of the board box, or -1 outside the clearing. */
export function cellAtPoint(L: Layout, x: number, y: number): number {
  const px = x - L.w / 2;
  const py = y - L.h / 2;
  const fq = ((SQ3 / 3) * px - py / 3) / L.s;
  const fr = ((2 / 3) * py) / L.s;
  const fs = -fq - fr;
  let q = Math.round(fq);
  let r = Math.round(fr);
  const s = Math.round(fs);
  const dq = Math.abs(q - fq);
  const dr = Math.abs(r - fr);
  const ds = Math.abs(s - fs);
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return hex(L.radius).index(q, r) ?? -1;
}

/** Corner points of a pointy-top hexagon of radius `r` around (cx, cy), as an SVG `points` string. */
export function hexPoints(cx: number, cy: number, r: number): string {
  let out = '';
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 180) * (60 * k - 30);
    out += `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)} `;
  }
  return out.trim();
}
