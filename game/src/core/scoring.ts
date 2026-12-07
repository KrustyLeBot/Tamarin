// Scoring of one chain. Pure: it reads the run and returns the result plus the ordered events the
// UI replays. `rand` is null for the live preview, where random effects count as not triggered.
import { LEVEL_TILE_PULPE, LEVEL_ZESTE, TILE_PULPE, chainLabel, lengthPulpe, lengthZeste } from './balance';
import { analyseShape, chainKind, neighbours } from './board';
import { bossDef, modDef, totemDef } from './registry';
import type { Rand } from './rng';
import type { Fx, GameEvent, RunState, ScoreCtx, Tile, TotemDef, TotemInst } from './types';

export interface ScoreResult {
  ctx: ScoreCtx;
  events: GameEvent[];
  pulpe: number;
  zeste: number;
  score: number;
  noix: number;
}

export function kindLevel(run: RunState, kind: string): number {
  if (run.b?.boss && bossDef(run.b.boss).flatLevels) return 1;
  return run.kindLevels[kind] ?? 1;
}

/** Pulpe a tile brings on its own, before its mod. */
export function tilePulpe(run: RunState, tile: Tile): number {
  if (tile.rotten) return 0;
  return TILE_PULPE + (kindLevel(run, tile.kind) - 1) * LEVEL_TILE_PULPE + (tile.bonus ?? 0);
}

export interface ScoringTotem {
  slot: number;
  def: TotemDef;
  inst: TotemInst;
}

/** Totems in slot order, with copies resolved to the totem they imitate. */
export function scoringTotems(run: RunState): ScoringTotem[] {
  const out: ScoringTotem[] = [];
  for (let slot = 0; slot < run.totems.length; slot++) {
    let target = slot;
    let def = totemDef(run.totems[target].id);
    // A copy follows the row to the right until it finds a real effect.
    while (def.copyRight && target + 1 < run.totems.length) {
      target++;
      def = totemDef(run.totems[target].id);
    }
    if (def.copyRight) continue;
    out.push({ slot, def, inst: run.totems[target] });
  }
  return out;
}

export function buildCtx(run: RunState, path: number[], rand: Rand | null): ScoreCtx {
  const b = run.b!;
  const rules = b.rules;
  const mods = !(b.boss && bossDef(b.boss).noMods);
  const tiles = path.map((cell) => b.board[cell]!);
  const kind = chainKind(tiles);
  const inPath = new Set(path);
  const blasted: { cell: number; tile: Tile; from: number }[] = [];
  const blastedCells = new Set<number>();
  for (let i = 0; i < path.length; i++) {
    const mod = mods && tiles[i].mod ? modDef(tiles[i].mod!) : null;
    if (!mod?.blast) continue;
    for (const n of neighbours(path[i], rules)) {
      const t = b.board[n];
      if (!t || t.locked || inPath.has(n) || blastedCells.has(n)) continue;
      blastedCells.add(n);
      blasted.push({ cell: n, tile: t, from: path[i] });
    }
  }
  let length = tiles.length + rules.extraLength;
  if (mods) for (const t of tiles) if (t.mod) length += modDef(t.mod).extraLength ?? 0;
  let onBoard = 0;
  let taken = 0;
  for (let cell = 0; cell < b.board.length; cell++) {
    const t = b.board[cell];
    if (!t || t.rotten || t.kind !== kind) continue;
    onBoard++;
    if (inPath.has(cell) || blastedCells.has(cell)) taken++;
  }
  return {
    run,
    branch: b,
    rules,
    path,
    tiles,
    kind,
    count: tiles.length,
    length,
    shape: analyseShape(path, rules),
    blasted,
    moveIndex: b.moveIndex,
    movesLeft: b.movesLeft,
    isFirst: b.moveIndex === 0,
    isLast: b.movesLeft === 1,
    tossesLeft: b.tossesLeft,
    tossesUsed: b.tossesUsed,
    sweep: onBoard > 0 && taken === onBoard,
    sameKindLeft: onBoard - taken,
    prev: b.last,
    rand,
    pulpe: 0,
    zeste: 0,
  };
}

const hasFx = (fx: Fx | void): fx is Fx => !!fx && (!!fx.pulpe || !!fx.zeste || (fx.xZeste !== undefined && fx.xZeste !== 1) || !!fx.noix);

/** `quiet` skips building the events: the simulator scores thousands of candidate chains and only reads the numbers. */
export function scoreChain(run: RunState, path: number[], rand: Rand | null, quiet = false): ScoreResult {
  const c = buildCtx(run, path, rand);
  const events: GameEvent[] = [];
  const boss = c.branch.boss ? bossDef(c.branch.boss) : null;
  const totems = scoringTotems(run).filter((tt) => !boss?.totemMuted?.(c, tt.slot));
  const modOf = (tile: Tile) => (tile.mod && !boss?.noMods ? modDef(tile.mod) : null);
  let noix = 0;

  const apply = (fx: Fx): void => {
    c.pulpe = Math.max(0, c.pulpe + (fx.pulpe ?? 0));
    c.zeste = Math.max(1, (c.zeste + (fx.zeste ?? 0)) * (fx.xZeste ?? 1));
    noix += fx.noix ?? 0;
  };

  const basePulpe = lengthPulpe(c.length);
  const baseZeste = lengthZeste(c.length) + (kindLevel(run, c.kind) - 1) * LEVEL_ZESTE;
  c.pulpe = Math.max(0, basePulpe);
  c.zeste = Math.max(1, baseZeste);
  if (!quiet) events.push({ t: 'base', label: chainLabel(c.length), pulpe: c.pulpe, zeste: c.zeste, p: c.pulpe, z: c.zeste });

  c.tiles.forEach((tile, index) => {
    const cell = path[index];
    if (boss?.tileScores && !boss.tileScores(c, tile, index)) {
      if (!quiet) events.push({ t: 'tile', index, cell, tileId: tile.id, fx: {}, src: { by: 'tile' }, again: false, dead: true, p: c.pulpe, z: c.zeste });
      return;
    }
    let triggers = 1;
    for (const tt of totems) triggers += tt.def.retrigger?.(c, tile, index, tt.inst) ?? 0;
    for (let k = 0; k < triggers; k++) {
      const mod = modOf(tile);
      const own: Fx = { pulpe: tilePulpe(run, tile) + (mod?.pulpe ?? 0) };
      if (mod?.zeste) own.zeste = mod.zeste;
      if (mod?.xZeste) own.xZeste = mod.xZeste;
      if (mod?.noix) own.noix = mod.noix;
      apply(own);
      if (!quiet) events.push({ t: 'tile', index, cell, tileId: tile.id, fx: own, src: { by: 'tile' }, again: k > 0, p: c.pulpe, z: c.zeste });
      for (const tt of totems) {
        const fx = tt.def.onTile?.(c, tile, index, tt.inst);
        if (!hasFx(fx)) continue;
        apply(fx);
        if (!quiet) events.push({ t: 'tile', index, cell, tileId: tile.id, fx, src: { by: 'totem', slot: tt.slot }, again: k > 0, p: c.pulpe, z: c.zeste });
      }
    }
  });

  for (const hit of c.blasted) {
    const fx: Fx = { pulpe: tilePulpe(run, hit.tile) + (modOf(hit.tile)?.pulpe ?? 0) };
    apply(fx);
    if (!quiet) events.push({ t: 'blast', cell: hit.cell, tileId: hit.tile.id, from: hit.from, fx, p: c.pulpe, z: c.zeste });
  }

  for (const tt of totems) {
    const fx = tt.def.onScore?.(c, tt.inst);
    if (!hasFx(fx)) continue;
    apply(fx);
    if (!quiet) events.push({ t: 'totem', slot: tt.slot, fx, p: c.pulpe, z: c.zeste });
  }

  const bossFx = boss?.onScore?.(c);
  if (hasFx(bossFx)) {
    apply(bossFx);
    if (!quiet) events.push({ t: 'boss', fx: bossFx, p: c.pulpe, z: c.zeste });
  }

  if (c.branch.nextX !== 1) {
    const fx: Fx = { xZeste: c.branch.nextX };
    apply(fx);
    if (!quiet) events.push({ t: 'bonus', label: 'Sève dorée', fx, p: c.pulpe, z: c.zeste });
  }

  const score = Math.floor(c.pulpe * c.zeste);
  if (!quiet) events.push({ t: 'total', pulpe: c.pulpe, zeste: c.zeste, score, branchScore: c.branch.score + score, quota: c.branch.quota, kind: c.kind, count: c.count, length: c.length });
  return { ctx: c, events, pulpe: c.pulpe, zeste: c.zeste, score, noix };
}
