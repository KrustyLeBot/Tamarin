<script lang="ts">
  import { audio } from '../../audio';
  import { canExtend, chainKind, kindDef, type RunState, type Tile } from '../../core';
  import { debugEnabled } from '../../state/debug';
  import { buzz } from '../feedback';
  import BoardTile from './BoardTile.svelte';

  interface Props {
    /** The displayed run: its `b.board` is what shows. */
    run: RunState;
    mode?: 'play' | 'select';
    disabled?: boolean;
    path?: number[];
    selection?: number[];
    maxSelect?: number;
    oncommit?: (path: number[]) => void;
  }
  let { run, mode = 'play', disabled = false, path = $bindable([]), selection = $bindable([]), maxSelect = 5, oncommit }: Props = $props();

  interface Entry { key: string; tile: Tile; cell: number; enter: number | null; delay: number }

  const cols = $derived(run.b?.rules.cols ?? 6);
  const rows = $derived(run.b?.rules.rows ?? 6);

  // ---------------------------------------------------------------- tiles
  let entries = $state.raw<Entry[]>([]);
  let prevIds = new Set<number>();
  let epoch = 0;
  let dropAll = false;
  let intro = true;
  const els = new Map<number, HTMLElement>();
  const anims = new Set<Animation>();
  let pendingAct: { cells: number[]; what: string } | null = null;
  let grey = $state(false);
  let committed = $state.raw<number[] | null>(null);
  let trailFaded = $state(false);

  function track(a: Animation): Animation {
    anims.add(a);
    a.finished.then(() => anims.delete(a), () => anims.delete(a));
    return a;
  }

  /** Cancels every animation started through the board (their `forwards` fills included). */
  export function cancelAnims(): void {
    for (const a of anims) a.cancel();
    anims.clear();
  }

  $effect.pre(() => {
    const b = run.b;
    const board = b?.board ?? [];
    cancelAnims();
    if (dropAll) epoch++;
    const newInCol = new Array<number>(cols).fill(0);
    const fresh = (t: Tile) => dropAll || !prevIds.has(t.id);
    board.forEach((t, cell) => {
      if (t && fresh(t)) newInCol[cell % cols]++;
    });
    let anyFresh = false;
    const next: Entry[] = [];
    board.forEach((t, cell) => {
      if (!t) return;
      const col = cell % cols;
      const row = Math.floor(cell / cols);
      const isFresh = fresh(t);
      anyFresh ||= isFresh;
      next.push({
        key: `${epoch}:${t.id}`,
        tile: t,
        cell,
        enter: isFresh ? (intro ? rows : newInCol[col]) : null,
        delay: intro ? col * 28 + (rows - 1 - row) * 34 : col * 16 + Math.max(0, newInCol[col] - 1 - row) * 22,
      });
    });
    entries = next;
    prevIds = new Set(next.map((e) => e.tile.id));
    if (anyFresh) setTimeout(() => audio.sfx('fall'), intro ? 260 : 190);
    dropAll = false;
    intro = false;
    committed = null;
    trailFaded = false;
    grey = false;
    const act = pendingAct;
    pendingAct = null;
    if (act) setTimeout(() => pulseCells(act.cells, act.what), 420);
  });

  function reg(id: number, el: HTMLElement, add: boolean): void {
    if (add) els.set(id, el);
    else if (els.get(id) === el) els.delete(id);
  }

  // ---------------------------------------------------------------- derived display state
  const drawing = $derived(path.length > 0);
  const shownPath = $derived(committed ?? path);
  const linkedSet = $derived(new Set(shownPath));
  const extendable = $derived.by(() => {
    const set = new Set<number>();
    if (path.length === 0) return set;
    for (let c = 0; c < cols * rows; c++) if (canExtend(run, path, c)) set.add(c);
    return set;
  });
  const unusable = $derived.by(() => {
    const set = new Set<number>();
    if (mode !== 'play' || !run.b) return set;
    run.b.board.forEach((t, c) => {
      if (t && !t.locked && !t.rotten && !canExtend(run, [], c)) set.add(c);
    });
    return set;
  });
  const selSet = $derived(new Set(selection));
  const trailColor = $derived.by(() => {
    if (shownPath.length === 0 || !run.b) return '#fff';
    const tiles = shownPath.map((c) => run.b!.board[c]).filter((t): t is Tile => !!t);
    return tiles.length ? kindDef(chainKind(tiles)).color : '#fff';
  });
  const points = $derived(shownPath.map((c) => `${(c % cols) + 0.5},${Math.floor(c / cols) + 0.5}`).join(' '));

  function isDim(cell: number): boolean {
    if (mode === 'select') return false;
    if (drawing && !committed) return !linkedSet.has(cell) && !extendable.has(cell);
    return unusable.has(cell);
  }

  // ---------------------------------------------------------------- input
  let gridEl: HTMLElement;
  let dotEl: SVGCircleElement;
  let rect: DOMRect | null = null;
  let activeId = -1;
  let lastX = 0;
  let lastY = 0;
  let paint: 'add' | 'remove' | null = null;

  function cellAt(x: number, y: number, radius: number): number {
    const r = rect!;
    const cw = r.width / cols;
    const ch = r.height / rows;
    const lx = x - r.left;
    const ly = y - r.top;
    const cx = Math.floor(lx / cw);
    const cy = Math.floor(ly / ch);
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return -1;
    const dx = lx - (cx + 0.5) * cw;
    const dy = ly - (cy + 0.5) * ch;
    return dx * dx + dy * dy <= radius * radius * cw * cw ? cy * cols + cx : -1;
  }

  function moveDot(x: number, y: number): void {
    const r = rect!;
    dotEl.setAttribute('cx', String(((x - r.left) / r.width) * cols));
    dotEl.setAttribute('cy', String(((y - r.top) / r.height) * rows));
  }

  function consider(cell: number): void {
    const len = path.length;
    if (cell === path[len - 1]) return;
    if (len >= 2 && cell === path[len - 2]) {
      path = path.slice(0, -1);
      audio.sfx('unlink');
      return;
    }
    if (path.includes(cell) || !canExtend(run, path, cell)) return;
    path = [...path, cell];
    audio.sfx('link', { step: path.length - 1 });
    buzz('tick');
  }

  function advance(x: number, y: number): void {
    const cw = rect!.width / cols;
    const n = Math.max(1, Math.ceil(Math.hypot(x - lastX, y - lastY) / (cw * 0.2)));
    for (let i = 1; i <= n; i++) {
      const c = cellAt(lastX + ((x - lastX) * i) / n, lastY + ((y - lastY) * i) / n, 0.42);
      if (c >= 0) consider(c);
    }
    lastX = x;
    lastY = y;
    moveDot(x, y);
  }

  function toggle(cell: number, force: 'add' | 'remove' | null): 'add' | 'remove' | null {
    const t = run.b?.board[cell];
    if (!t || t.locked) return force;
    const has = selection.includes(cell);
    const want = force ?? (has ? 'remove' : 'add');
    if (want === 'remove' && has) selection = selection.filter((c) => c !== cell);
    else if (want === 'add' && !has) {
      if (selection.length >= maxSelect) {
        audio.sfx('invalid');
        return want;
      }
      selection = [...selection, cell];
      audio.sfx('click');
      buzz('tick');
    }
    return want;
  }

  function down(e: PointerEvent): void {
    if (disabled || activeId !== -1 || !e.isPrimary) return;
    rect = gridEl.getBoundingClientRect();
    if (mode === 'select') {
      const cell = cellAt(e.clientX, e.clientY, 0.62);
      if (cell < 0) return;
      activeId = e.pointerId;
      gridEl.setPointerCapture(e.pointerId);
      paint = toggle(cell, null);
      return;
    }
    const cell = cellAt(e.clientX, e.clientY, 0.5);
    if (cell < 0 || !canExtend(run, [], cell)) return;
    activeId = e.pointerId;
    gridEl.setPointerCapture(e.pointerId);
    committed = null;
    path = [cell];
    audio.sfx('link', { step: 0 });
    buzz('tick');
    lastX = e.clientX;
    lastY = e.clientY;
    moveDot(lastX, lastY);
  }

  function move(e: PointerEvent): void {
    if (e.pointerId !== activeId || !rect) return;
    if (mode === 'select') {
      const cell = cellAt(e.clientX, e.clientY, 0.42);
      if (cell >= 0 && paint) toggle(cell, paint);
      return;
    }
    const samples = e.getCoalescedEvents?.() ?? [];
    if (samples.length === 0) samples.push(e);
    for (const s of samples) advance(s.clientX, s.clientY);
  }

  function up(e: PointerEvent): void {
    if (e.pointerId !== activeId) return;
    activeId = -1;
    paint = null;
    if (gridEl.hasPointerCapture(e.pointerId)) gridEl.releasePointerCapture(e.pointerId);
    if (mode === 'select') return;
    const minChain = run.b?.rules.minChain ?? 3;
    const p = path;
    if (p.length >= minChain) {
      committed = p;
      path = [];
      audio.sfx('release');
      buzz('light');
      oncommit?.(p);
    } else {
      path = [];
      if (p.length >= 2) {
        audio.sfx('invalid');
        buzz('error');
        for (const cell of p) shakeCell(cell);
      }
    }
  }

  function cancel(e: PointerEvent): void {
    if (e.pointerId !== activeId) return;
    activeId = -1;
    paint = null;
    path = [];
  }

  // ---------------------------------------------------------------- effects driven by the sequencer
  const idAt = (cell: number): number | null => run.b?.board[cell]?.id ?? null;
  const innerAt = (cell: number): HTMLElement | null => {
    const id = idAt(cell);
    return id === null ? null : (els.get(id) ?? null);
  };

  export function tileEl(id: number): HTMLElement | null {
    return els.get(id) ?? null;
  }

  export function cellCenter(cell: number): { x: number; y: number } {
    const r = gridEl.getBoundingClientRect();
    return { x: r.left + ((cell % cols) + 0.5) * (r.width / cols), y: r.top + (Math.floor(cell / cols) + 0.5) * (r.height / rows) };
  }

  export function cellSize(): number {
    return gridEl.getBoundingClientRect().width / cols;
  }

  /** A scored fruit bumps; the last trigger of a fruit also sends it away. */
  export function bumpTile(id: number, opts: { leave: boolean; dead?: boolean; ms: number }): void {
    const el = els.get(id);
    if (!el) return;
    const lifted = 'translateY(-4%) scale(1.14)';
    if (opts.dead) {
      track(
        el.animate(
          [
            { transform: lifted, filter: 'grayscale(1) brightness(0.6)' },
            { transform: 'translateX(-6%) scale(1.05)', offset: 0.2, filter: 'grayscale(1) brightness(0.6)' },
            { transform: 'translateX(6%) scale(1.05)', offset: 0.4, filter: 'grayscale(1) brightness(0.6)' },
            { transform: 'translateX(-4%) scale(1.05)', offset: 0.6, filter: 'grayscale(1) brightness(0.6)' },
            opts.leave ? { transform: 'scale(0.4)', opacity: 0, filter: 'grayscale(1) brightness(0.6)' } : { transform: lifted, filter: 'grayscale(1) brightness(0.6)' },
          ],
          { duration: Math.max(260, opts.ms * 2.4), easing: 'ease-out', fill: 'forwards' },
        ),
      );
      return;
    }
    const peak = 'translateY(-10%) scale(1.5)';
    track(
      el.animate(
        opts.leave
          ? [
              { transform: lifted, opacity: 1 },
              { transform: peak, opacity: 1, offset: 0.35, easing: 'ease-in' },
              { transform: 'translateY(-14%) scale(0.2)', opacity: 0 },
            ]
          : [{ transform: lifted }, { transform: peak, offset: 0.4 }, { transform: lifted }],
        { duration: opts.leave ? Math.max(240, opts.ms * 2.2) : 220, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)', fill: 'forwards' },
      ),
    );
  }

  /** Brief white-hot flash of a fruit (a totem acted on it). */
  export function flashTile(id: number): void {
    const el = els.get(id);
    if (!el) return;
    track(el.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(2.2) saturate(1.4)', offset: 0.3 }, { filter: 'brightness(1)' }], { duration: 280, fill: 'none' }));
  }

  function shakeCell(cell: number): void {
    innerAt(cell)?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7%)' }, { transform: 'translateX(7%)' }, { transform: 'translateX(-4%)' }, { transform: 'translateX(0)' }], { duration: 240, easing: 'ease-in-out' });
  }

  export function fadeTrail(): void {
    trailFaded = true;
  }

  export function swirlOut(): void {
    for (const [, el] of els) {
      track(el.animate([{ transform: 'rotate(0deg) scale(1)', opacity: 1 }, { transform: 'rotate(220deg) scale(0.05)', opacity: 0 }], {
        duration: 420, delay: Math.random() * 120, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)', fill: 'forwards',
      }));
    }
    dropAll = true;
  }

  export function flyAway(cells: number[]): void {
    cells.forEach((cell, i) => {
      const el = innerAt(cell);
      if (!el) return;
      const dx = (Math.random() - 0.3) * 260;
      track(el.animate([{ transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1 }, { transform: `translate(${dx}px, -${180 + Math.random() * 120}px) rotate(${(Math.random() - 0.5) * 540}deg) scale(0.6)`, opacity: 0 }], {
        duration: 460, delay: i * 45, easing: 'cubic-bezier(0.3, 0, 0.8, 0.6)', fill: 'forwards',
      }));
    });
  }

  export function greyOut(): void {
    grey = true;
  }

  /** Called when a predator changed these cells of the NEW board: pulses them once they landed. */
  export function queueAct(cells: number[], what: string): void {
    pendingAct = { cells, what };
  }

  function pulseCells(cells: number[], what: string): void {
    for (const c of cells) {
      const el = innerAt(c);
      if (!el) continue;
      const tint = what === 'rot' ? 'sepia(1) brightness(0.6)' : 'brightness(1.8) saturate(0.4)';
      el.animate([{ transform: 'scale(1)', filter: 'none' }, { transform: 'scale(1.25) rotate(-6deg)', filter: tint, offset: 0.4 }, { transform: 'scale(1)', filter: 'none' }], { duration: 480, easing: 'ease-out' });
    }
    if (cells.length) audio.sfx('bossAct');
  }
</script>

<div class="board" class:grey style="--cols:{cols};--rows:{rows}">
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="grid"
    data-board
    bind:this={gridEl}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={cancel}
    onlostpointercapture={cancel}
  >
    {#each entries as e (e.key)}
      <BoardTile
        tile={e.tile}
        cell={e.cell}
        {cols}
        {rows}
        linked={linkedSet.has(e.cell)}
        dim={isDim(e.cell)}
        selected={selSet.has(e.cell)}
        enter={e.enter}
        delay={e.delay}
        debug={debugEnabled}
        {reg}
      />
    {/each}
    <svg class="trail" class:faded={trailFaded} viewBox="0 0 {cols} {rows}" aria-hidden="true">
      {#if shownPath.length > 1}
        <polyline {points} fill="none" stroke={trailColor} stroke-opacity="0.28" stroke-width="0.46" stroke-linecap="round" stroke-linejoin="round" />
        <polyline {points} fill="none" stroke={trailColor} stroke-opacity="0.9" stroke-width="0.13" stroke-linecap="round" stroke-linejoin="round" />
      {/if}
      <circle bind:this={dotEl} r="0.2" fill="#fff" fill-opacity="0.85" class="dot" class:on={drawing} />
    </svg>
  </div>
</div>

<style>
  .board {
    width: min(96cqw, calc(100cqh * var(--cols) / var(--rows))); aspect-ratio: var(--cols) / var(--rows); padding: 5px; border-radius: 22px;
    background: linear-gradient(180deg, rgba(14, 38, 27, 0.78), rgba(8, 24, 17, 0.82)); border: 1px solid var(--panel-line);
    box-shadow: 0 6px 0 rgba(0, 0, 0, 0.3), 0 16px 30px rgba(0, 0, 0, 0.35); transition: filter 0.5s;
  }
  .board.grey { filter: grayscale(1) brightness(0.7); }
  .grid { position: relative; width: 100%; height: 100%; touch-action: none; clip-path: inset(0 -16px -16px -16px round 18px); }
  .trail { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 8; transition: opacity 0.3s; }
  .trail.faded { opacity: 0; }
  .dot { opacity: 0; transition: opacity 0.1s; }
  .dot.on { opacity: 1; }
</style>
