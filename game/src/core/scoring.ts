// Scoring of one festin. Pure: it reads the run and returns the result plus the ordered events the
// UI replays. `rand` is null for the live preview, where random effects count as not triggered.
import { LEVEL_PULPE, SAME_KIND_ZESTE, festinLabel, festinZeste } from './balance';
import { bossDef, kindDef, modDef, totemDef } from './registry';
import type { Rand } from './rng';
import type { Eaten, FeastCtx, Fx, GameEvent, RunState, Tile, TotemDef, TotemInst } from './types';

export interface ScoreResult {
  ctx: FeastCtx;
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

/** Pulpe a fruit brings on its own, before its mod. */
export function fruitPulpe(run: RunState, tile: Tile): number {
  return kindDef(tile.kind).pulpe + (kindLevel(run, tile.kind) - 1) * LEVEL_PULPE + (tile.bonus ?? 0);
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

export function buildCtx(run: RunState, eaten: Eaten[], placed: FeastCtx['placed'], rand: Rand | null): FeastCtx {
  const b = run.b!;
  const mods = !(b.boss && bossDef(b.boss).noMods);
  let eaters = eaten.length;
  if (mods) for (const e of eaten) if (e.tile.mod) eaters += modDef(e.tile.mod).feeds ?? 0;
  const plain = eaten.filter((e) => !(mods && e.tile.mod && modDef(e.tile.mod).wild));
  const kinds = [...new Set(eaten.map((e) => e.tile.kind))];
  const sameKind = eaten.length >= 2 && new Set(plain.map((e) => e.tile.kind)).size <= 1;
  return {
    run,
    branch: b,
    rules: b.rules,
    eaten,
    eaters,
    sameKind,
    kinds,
    placed,
    day: b.day,
    daysLeft: b.daysLeft,
    isFirst: b.day === 0,
    isLast: b.daysLeft === 1,
    tossesLeft: b.tossesLeft,
    tossesUsed: b.tossesUsed,
    prev: b.last,
    rand,
    pulpe: 0,
    zeste: 0,
  };
}

const hasFx = (fx: Fx | void): fx is Fx => !!fx && (!!fx.pulpe || !!fx.zeste || (fx.xZeste !== undefined && fx.xZeste !== 1) || !!fx.noix);

/** `quiet` skips building the events: the simulator scores thousands of candidate days and only reads the numbers. */
export function scoreFeast(run: RunState, eaten: Eaten[], placed: FeastCtx['placed'], rand: Rand | null, quiet = false): ScoreResult {
  const c = buildCtx(run, eaten, placed, rand);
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

  c.pulpe = 0;
  c.zeste = Math.max(1, festinZeste(c.eaters) + (c.sameKind ? SAME_KIND_ZESTE : 0));
  if (!quiet) events.push({ t: 'base', label: festinLabel(c.eaters), eaters: c.eaters, pulpe: 0, zeste: c.zeste, p: c.pulpe, z: c.zeste });

  c.eaten.forEach((e, index) => {
    if (boss?.fruitScores && !boss.fruitScores(c, e, index)) {
      if (!quiet) events.push({ t: 'fruit', index, cell: e.cell, tileId: e.tile.id, fx: {}, src: { by: 'fruit' }, again: false, dead: true, p: c.pulpe, z: c.zeste });
      return;
    }
    let triggers = 1;
    for (const tt of totems) triggers += tt.def.retrigger?.(c, e, index, tt.inst) ?? 0;
    for (let k = 0; k < triggers; k++) {
      const mod = modOf(e.tile);
      const own: Fx = { pulpe: fruitPulpe(run, e.tile) + (mod?.pulpe ?? 0) };
      if (mod?.zeste) own.zeste = mod.zeste;
      if (mod?.xZeste) own.xZeste = mod.xZeste;
      if (mod?.noix) own.noix = mod.noix;
      apply(own);
      if (!quiet) events.push({ t: 'fruit', index, cell: e.cell, tileId: e.tile.id, fx: own, src: { by: 'fruit' }, again: k > 0, p: c.pulpe, z: c.zeste });
      for (const tt of totems) {
        const fx = tt.def.onFruit?.(c, e, index, tt.inst);
        if (!hasFx(fx)) continue;
        apply(fx);
        if (!quiet) events.push({ t: 'fruit', index, cell: e.cell, tileId: e.tile.id, fx, src: { by: 'totem', slot: tt.slot }, again: k > 0, p: c.pulpe, z: c.zeste });
      }
    }
  });

  for (const tt of totems) {
    const fx = tt.def.onFeast?.(c, tt.inst);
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
  if (!quiet) events.push({ t: 'total', pulpe: c.pulpe, zeste: c.zeste, score, branchScore: c.branch.score + score, quota: c.branch.quota, eaters: c.eaters });
  return { ctx: c, events, pulpe: c.pulpe, zeste: c.zeste, score, noix };
}
