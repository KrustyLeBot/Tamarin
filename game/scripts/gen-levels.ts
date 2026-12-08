// Builds src/levels/levels.json: random clearings, kept only when the solver proves them solvable
// and grades them. Deterministic (seeded); run with `npm run levels` after changing the rules.
import { writeFileSync } from 'node:fs';
import { hex } from '../src/puzzles/nid/hex';
import { solve } from '../src/puzzles/nid/solver';
import type { Level } from '../src/puzzles/nid/types';

function rng(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Spec { radius: number; rocks: [number, number]; traps: [number, number]; hunters: number; minDist: number }

function random(seed: number, spec: Spec): Omit<Level, 'id' | 'par' | 'fruits'> {
  const rand = rng(seed);
  const h = hex(spec.radius);
  const n = h.cells.length;
  const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  let tamarin = 0;
  let nest = 0;
  do {
    tamarin = int(0, n - 1);
    nest = int(0, n - 1);
  } while (h.dist(tamarin, nest) < spec.minDist);
  const used = new Set([tamarin, nest]);
  const free = (ok: (c: number) => boolean = () => true): number => {
    for (;;) {
      const c = int(0, n - 1);
      if (!used.has(c) && ok(c)) {
        used.add(c);
        return c;
      }
    }
  };
  const rocks = Array.from({ length: int(...spec.rocks) }, () => free());
  const traps = Array.from({ length: int(...spec.traps) }, () => free());
  const hunters = Array.from({ length: spec.hunters }, () => free((c) => h.dist(c, tamarin) >= 3));
  return { radius: spec.radius, rocks: rocks.sort((a, b) => a - b), traps: traps.sort((a, b) => a - b), tamarin, nest, hunters };
}

/** `pars[i]` is the par wanted for the i-th level of the world. */
function world(name: string, spec: Spec, pars: number[], seed0: number): Level[] {
  const want = new Map<number, number>();
  for (const p of pars) want.set(p, (want.get(p) ?? 0) + 1);
  const found = new Map<number, { level: Level; turns: number }[]>();
  const maxPar = Math.max(...pars);
  for (let seed = seed0; [...want].some(([p, k]) => (found.get(p)?.length ?? 0) < k); seed++) {
    if (seed - seed0 > 20000) throw new Error(`${name}: not enough levels`);
    const base = random(seed, spec);
    const sol = solve({ ...base, id: '', par: 0, fruits: maxPar });
    if (!sol || !want.has(sol.fruits)) continue;
    const list = found.get(sol.fruits) ?? [];
    if (list.length >= want.get(sol.fruits)!) continue;
    list.push({ level: { ...base, id: '', par: sol.fruits, fruits: sol.fruits + 2 }, turns: sol.moves.length });
    found.set(sol.fruits, list);
  }
  // Within a par, shorter solutions first: they are easier to see.
  for (const list of found.values()) list.sort((a, b) => a.turns - b.turns);
  const out = pars.map((p) => found.get(p)!.shift()!.level);
  out.forEach((l, i) => (l.id = `${name}-${i + 1}`));
  console.log(name, out.map((l) => l.par).join(' '));
  return out;
}

const worlds = [
  { id: 'sentier', levels: world('sentier', { radius: 2, rocks: [0, 1], traps: [2, 4], hunters: 0, minDist: 3 }, [1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2], 1) },
  { id: 'rochers', levels: world('rochers', { radius: 3, rocks: [5, 8], traps: [3, 6], hunters: 0, minDist: 4 }, [1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 3, 3], 1000) },
  { id: 'ocelot', levels: world('ocelot', { radius: 3, rocks: [3, 6], traps: [2, 4], hunters: 1, minDist: 4 }, [1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4], 5000) },
  { id: 'meute', levels: world('meute', { radius: 3, rocks: [3, 6], traps: [1, 3], hunters: 2, minDist: 4 }, [2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4], 9000) },
];
const dailyPars = Array.from({ length: Number(process.argv[2] ?? 90) }, (_, i) => (i % 3 === 0 ? 4 : 3));
const daily = [
  ...world('jour-a', { radius: 3, rocks: [3, 6], traps: [2, 4], hunters: 1, minDist: 4 }, dailyPars.slice(0, dailyPars.length / 2), 20000),
  ...world('jour-b', { radius: 3, rocks: [3, 6], traps: [1, 3], hunters: 2, minDist: 4 }, dailyPars.slice(dailyPars.length / 2), 40000),
];
writeFileSync(new URL('../src/puzzles/nid/levels.json', import.meta.url), JSON.stringify({ worlds, daily }));
