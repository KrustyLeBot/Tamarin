// Replays the engine's GameEvent list as animation against the PREVIOUS run state. The store swaps
// to the new state when it ends (or when the player taps to skip: `cancel()` stops it at once).
import { audio } from '../../audio';
import { hex, kindDef, modDef, totemDef, type Fx, type GameEvent, type RunState, type Tile } from '../../core';
import { buzz } from '../feedback';
import { fmt, fmtZeste } from '../fmt';
import type { HudApi } from './hudapi';

export interface BoardApi {
  cellCenter(cell: number): { x: number; y: number };
  placeFruit(cell: number, tile: Tile, wait: number, from: DOMRect | null, ms: number): Promise<void>;
  hop(id: number, to: number, ms: number): Promise<void>;
  eat(cell: number, ms: number): Promise<void>;
  bump(cell: number): void;
  ripen(cells: number[]): void;
  tickDown(after: RunState): void;
  huntStep(id: number, to: number, ms: number): Promise<void>;
  scare(hunter: number, tamarin: number, days: number): void;
  pulseCells(cells: number[]): void;
  greyOut(): void;
}

export interface FxApi {
  burst(x: number, y: number, color: string, n?: number, power?: number): void;
  sparkle(x: number, y: number, n?: number): void;
  ring(x: number, y: number, color: string, size?: number): void;
  confetti(): void;
  float(text: string, x: number, y: number, cls: string, size?: number, rise?: number, ms?: number): Promise<void>;
  fly(from: { x: number; y: number }, to: { x: number; y: number }, cls: string, text: string, size?: number, ms?: number): Promise<void>;
}

export interface SeqCtx {
  before: RunState;
  after: RunState;
  /** 1 = normal, 2 = « animations rapides ». */
  speed: number;
  board: BoardApi;
  fx: FxApi;
  hud: HudApi;
  ctl: { cancelled: boolean; wake: Set<() => void> };
}

export function makeControl(): SeqCtx['ctl'] {
  return { cancelled: false, wake: new Set() };
}

export function cancelSequence(ctl: SeqCtx['ctl']): void {
  ctl.cancelled = true;
  for (const w of [...ctl.wake]) w();
}

const center = (el: HTMLElement | null | undefined): { x: number; y: number } => {
  if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const ACT_COLOR: Record<string, string> = { rot: '#9a7b3c', poison: '#8fe04a', web: '#f2f2f2', raze: '#9aa59e' };

export async function playEvents(events: GameEvent[], c: SeqCtx): Promise<void> {
  const { before, after, board, fx, hud, ctl } = c;
  const dead = () => ctl.cancelled;
  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      if (ctl.cancelled) return resolve();
      const done = () => {
        clearTimeout(t);
        ctl.wake.delete(done);
        resolve();
      };
      const t = setTimeout(done, ms / c.speed);
      ctl.wake.add(done);
    });
  const ms = (n: number) => n / c.speed;

  const tiles = new Map<number, Tile>();
  const bb = before.b;
  bb?.hand.forEach((t) => tiles.set(t.id, t));
  bb?.fruits.forEach((f) => f && tiles.set(f.tile.id, f.tile));
  const liveTotems = before.totems.slice();
  const compress = events.length > 60 ? Math.max(0.5, 60 / events.length) : 1;
  let rank = 0;
  const stepMs = () => Math.max(45, 110 * Math.pow(0.93, rank)) * compress;
  let noixShown = before.noix;
  let daysShown = bb?.daysLeft ?? 0;

  const colorOf = (id: number) => (tiles.get(id) ? kindDef(tiles.get(id)!.kind).color : '#ffffff');
  const uid = (slot: number) => liveTotems[slot]?.uid;
  const totemPos = (slot: number) => center(uid(slot) !== undefined ? hud.totemEl(uid(slot)!) : null);

  /** Spawns the tokens of an effect at `from`: they fly to their counters, which then update. */
  function spawn(f: Fx, from: { x: number; y: number }, p: number, z: number, big = false, floatAbove = false): void {
    const jobs: { text: string; cls: string; size: number; land: () => void }[] = [];
    if (f.pulpe) jobs.push({ text: `${f.pulpe > 0 ? '+' : ''}${fmt(f.pulpe)}`, cls: 'p', size: big ? 30 : 22, land: () => { hud.setScore({ pulpe: p }); hud.bump('pulpe'); } });
    if (f.zeste) jobs.push({ text: `${f.zeste > 0 ? '+' : ''}${fmtZeste(f.zeste)}`, cls: 'z', size: big ? 30 : 22, land: () => { hud.setScore({ zeste: z }); hud.bump('zeste'); } });
    if (f.xZeste !== undefined && f.xZeste !== 1) jobs.push({ text: `×${fmtZeste(f.xZeste)}`, cls: 'z', size: big ? 44 : 32, land: () => { hud.setScore({ zeste: z }); hud.bump('zeste'); } });
    jobs.forEach((j, i) => {
      const off = (i - (jobs.length - 1) / 2) * 34;
      const origin = { x: from.x + off, y: from.y };
      const target = center(hud.el(j.cls === 'p' ? 'pulpe' : 'zeste'));
      const go = () => fx.fly(origin, target, j.cls, j.text, j.size, 340).then(() => !dead() && j.land());
      if (floatAbove) {
        void fx.float(j.text, origin.x, origin.y - 30, j.cls, j.size + 6, 38, 700);
        setTimeout(() => !dead() && go(), 260 / c.speed);
      } else void go();
    });
    if (f.noix) coins(f.noix, from);
  }

  function coins(delta: number, from: { x: number; y: number }): void {
    const target = center(hud.el('noix'));
    const n = clamp(Math.abs(delta), 1, 6);
    const per = delta / n;
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        if (dead()) return;
        void fx.fly({ x: from.x + (i - n / 2) * 8, y: from.y }, target, 'n', '●', 20, 420).then(() => {
          if (dead()) return;
          noixShown += per;
          hud.setNoix(Math.round(noixShown));
          audio.sfx('noix');
        });
      }, (i * 70) / c.speed);
    }
    fx.sparkle(from.x, from.y, 5);
  }

  for (let i = 0; i < events.length && !dead(); i++) {
    const e = events[i];
    switch (e.t) {
      case 'place': {
        const tile = tiles.get(e.tileId);
        const rect = hud.cardRect(e.tileId);
        hud.takeCard(e.tileId);
        daysShown = Math.max(0, daysShown);
        audio.sfx('place');
        buzz('light');
        if (tile) await board.placeFruit(e.cell, tile, e.wait, rect, ms(360));
        await sleep(380);
        break;
      }
      case 'rest': {
        const p = board.cellCenter(hex(bb?.rules.radius ?? 3).center);
        void fx.float('Repos', p.x, p.y, 'w', 24, 30, 700);
        await sleep(300);
        break;
      }
      case 'move': {
        audio.sfx('hop', { step: e.tamarin });
        void board.hop(e.tamarin, e.to, ms(270));
        await sleep(250);
        break;
      }
      case 'eat': {
        const pos = board.cellCenter(e.cell);
        const color = colorOf(e.tileId);
        void board.eat(e.cell, ms(260));
        board.bump(e.cell);
        fx.burst(pos.x, pos.y, color, 10, 0.9);
        fx.ring(pos.x, pos.y, color, 40);
        audio.sfx('crunch');
        buzz('tick');
        await sleep(230);
        break;
      }
      case 'ripen': {
        board.ripen(e.cells);
        for (const cell of e.cells) {
          const p = board.cellCenter(cell);
          fx.sparkle(p.x, p.y, 4);
        }
        audio.sfx('ripen');
        await sleep(260);
        break;
      }
      case 'base': {
        hud.setScore({ mode: 'count', label: e.label, eaters: e.eaters, pulpe: e.p, zeste: e.z, nectar: null });
        hud.bump('label');
        hud.bump('pulpe');
        hud.bump('zeste');
        await sleep(200);
        break;
      }
      case 'fruit': {
        const pos = board.cellCenter(e.cell);
        const ms2 = stepMs();
        if (e.dead) {
          audio.sfx('error');
          void fx.float('0', pos.x, pos.y - 10, 'w', 22, 26, 600);
          await sleep(ms2);
          break;
        }
        if (e.src.by === 'totem') {
          const u = uid(e.src.slot);
          if (u !== undefined) hud.bumpTotem(u);
          audio.sfx(e.fx.xZeste && e.fx.xZeste > 1 ? 'mult' : 'totem');
          spawn(e.fx, totemPos(e.src.slot), e.p, e.z, false, true);
          fx.ring(pos.x, pos.y, '#ffc94a', 34);
          await sleep(ms2 * 1.5);
        } else {
          const color = colorOf(e.tileId);
          fx.burst(pos.x, pos.y, color, 9);
          const mod = tiles.get(e.tileId)?.mod;
          if (mod && modDef(mod).noix) fx.sparkle(pos.x, pos.y, 6);
          if (e.again) void fx.float('Encore !', pos.x, pos.y - 22, 'w', 18, 26, 650);
          audio.sfx('tile', { step: e.index });
          buzz('tick');
          spawn(e.fx, pos, e.p, e.z);
          rank++;
          await sleep(ms2);
        }
        break;
      }
      case 'totem': {
        const u = uid(e.slot);
        const pos = totemPos(e.slot);
        if (u !== undefined) hud.bumpTotem(u);
        const x = e.fx.xZeste !== undefined && e.fx.xZeste !== 1 ? e.fx.xZeste : 0;
        audio.sfx(x ? 'mult' : 'totem');
        if (x) {
          hud.shake(clamp(Math.log2(x) / 3, 0.15, 0.7));
          buzz('heavy');
        } else buzz('medium');
        fx.burst(pos.x, pos.y, '#ffc94a', 8);
        spawn(e.fx, pos, e.p, e.z, true, true);
        await sleep(x ? 520 : 380);
        break;
      }
      case 'boss': {
        hud.bossPulse();
        const pos = center(hud.el('boss'));
        audio.sfx('bossAct');
        spawn(e.fx, pos, e.p, e.z, true, true);
        await sleep(420);
        break;
      }
      case 'bonus': {
        const pos = center(hud.el('score'));
        void fx.float(e.label, pos.x, pos.y - 34, 'w', 20, 30, 800);
        audio.sfx('mult');
        spawn(e.fx, pos, e.p, e.z, true);
        await sleep(420);
        break;
      }
      case 'total': {
        hud.setScore({ pulpe: e.pulpe, zeste: e.zeste, nectar: 0 });
        const intensity = clamp((Math.log10(Math.max(10, e.score)) - 1.5) / 4.5, 0.1, 1);
        await sleep(160);
        if (dead()) break;
        hud.slam();
        audio.sfx('total', { intensity });
        await sleep(170);
        if (dead()) break;
        hud.setScore({ nectar: e.score });
        hud.shake(intensity);
        hud.flash(intensity);
        buzz(intensity > 0.55 ? 'heavy' : 'medium');
        const np = center(hud.el('nectar'));
        fx.burst(np.x, np.y, '#ffc94a', Math.round(10 + 22 * intensity), 0.8 + intensity);
        fx.ring(np.x, np.y, '#ffe9a0', 50 + 80 * intensity);
        await sleep(480);
        if (dead()) break;
        const q = hud.el('quota');
        if (q) {
          const qr = q.getBoundingClientRect();
          const target = { x: qr.left + qr.width * clamp(e.branchScore / e.quota, 0.04, 1), y: qr.top + qr.height / 2 };
          void fx.fly(np, target, 'n', `+${fmt(e.score)}`, 24, 380).then(() => {
            if (dead()) return;
            hud.setQuota(e.branchScore);
            audio.sfx('noix');
          });
        } else hud.setQuota(e.branchScore);
        await sleep(780);
        break;
      }
      case 'noix': {
        const from = e.slot !== undefined && uid(e.slot) !== undefined ? totemPos(e.slot) : center(hud.el('nectar'));
        if (e.delta > 0) coins(e.delta, from);
        else {
          noixShown += e.delta;
          hud.setNoix(Math.max(0, Math.round(noixShown)));
        }
        await sleep(e.delta > 0 ? 240 : 100);
        break;
      }
      case 'scare': {
        board.scare(e.hunter, e.tamarin, e.days);
        const p = board.cellCenter(after.b?.tamarins.find((t) => t.id === e.tamarin)?.cell ?? 0);
        fx.burst(p.x, p.y, '#bfe9ff', 16, 1.1);
        fx.ring(p.x, p.y, '#cdeeff', 70);
        audio.sfx('ice');
        buzz('medium');
        await sleep(420);
        break;
      }
      case 'hunt': {
        audio.sfx('prowl');
        void board.huntStep(e.hunter, e.to, ms(300));
        await sleep(300);
        break;
      }
      case 'draw': {
        board.tickDown(after);
        daysShown = after.b?.daysLeft ?? daysShown;
        hud.setDays(daysShown);
        const drawn = e.tileIds.map((id) => after.b?.hand.find((t) => t.id === id)).filter((t): t is Tile => !!t);
        for (const t of drawn) tiles.set(t.id, t);
        hud.dealCards(drawn);
        if (drawn.length) audio.sfx('fall');
        await sleep(180 + drawn.length * 70);
        break;
      }
      case 'tossed': {
        audio.sfx('toss');
        hud.clearHand();
        await sleep(340);
        break;
      }
      case 'totemChange': {
        const u = uid(e.slot);
        if (u === undefined) break;
        const inst = after.totems.find((t) => t.uid === u);
        if (inst) hud.setBadge(u, totemDef(inst.id).badge?.(inst, after) ?? '');
        hud.bumpTotem(u);
        audio.sfx('levelUp');
        await sleep(160);
        break;
      }
      case 'totemGone': {
        const u = uid(e.slot);
        if (u !== undefined) hud.crumbleTotem(u);
        liveTotems.splice(e.slot, 1);
        audio.sfx('sell');
        await sleep(420);
        break;
      }
      case 'bossAct': {
        hud.bossPulse();
        if (e.what === 'mute') {
          // `cells` are totem slots here, not clearing cells.
          for (const slot of e.cells) {
            const u = after.totems[slot]?.uid;
            if (u !== undefined) hud.bumpTotem(u);
          }
          audio.sfx('bossAct');
        } else {
          const color = ACT_COLOR[e.what] ?? '#ff5a6a';
          for (const cell of e.cells) {
            const p = board.cellCenter(cell);
            fx.burst(p.x, p.y, color, 12, 1);
            fx.ring(p.x, p.y, color, 70);
          }
          board.pulseCells(e.cells);
        }
        await sleep(320);
        break;
      }
      case 'branchWon': {
        fx.confetti();
        audio.sfx('win');
        buzz('success');
        await sleep(1300);
        break;
      }
      case 'branchLost': {
        board.greyOut();
        audio.sfx('lose');
        buzz('error');
        await sleep(1100);
        break;
      }
      case 'item': {
        audio.sfx('levelUp');
        await sleep(160);
        break;
      }
    }
  }
  if (!dead()) board.tickDown(after);
}
