<script lang="ts">
  import { onMount } from 'svelte';
  import { starsFor, type PlayProps } from '../../hub/types';
  import { haptic } from '../../platform/bridge';
  import { explain } from './explain';
  import { generate, type Generated } from './generate';
  import { lineStatus, type LineStatus } from './lineState';
  import { actionFor, axisOf, dragCells, paint, type Action, type DragAxis, type Tool } from './paint';
  import { makeSnapshot, readSnapshot } from './snapshot';
  import { nextStep } from './solver';
  import type { LineRef } from './types';

  let { seed, difficulty, saved, onsave, ondone, paused }: PlayProps = $props();

  interface Hint {
    text: string;
    line: LineRef | null;
    targets: { idx: number; v: number }[];
  }
  interface Drag {
    start: number;
    base: number[];
    action: Action;
    axis: DragAxis | null;
    last: number;
    before: { rows: LineStatus[]; cols: LineStatus[] };
  }

  let puzzle = $state<Generated | null>(null);
  let marks = $state<number[]>([]);
  let undo = $state<[number, number][][]>([]);
  let hints = $state(0);
  let hint = $state<Hint | null>(null);
  let tool = $state<Tool>('fill');
  let confirming = $state(false);
  let finished = $state(false);
  let live = $state(false);
  let pulse = $state<{ rows: number[]; cols: number[]; id: number } | null>(null);
  let W = $state(0);
  let H = $state(0);
  let gridEl = $state<HTMLDivElement | null>(null);
  let drag: Drag | null = null;
  let elapsed = 0;
  let pulseId = 0;

  const GAP = 1;
  const PAD = 10;
  const n = $derived(puzzle?.n ?? 0);
  const f = $derived(n >= 10 ? 11 : n >= 8 ? 13 : 17);
  const numW = (v: number): number => String(v).length * f * 0.62 + 5;
  const leftW = $derived(puzzle ? Math.max(...puzzle.rows.map((r) => r.reduce((a, b) => a + numW(b), 0))) + 10 : 0);
  const topH = $derived(puzzle ? Math.max(...puzzle.cols.map((c) => c.length)) * (f + 3) + 8 : 0);
  const cs = $derived(
    n ? Math.max(14, Math.min(52, Math.floor(Math.min((W - 2 * PAD - leftW - 18 - (n - 1) * GAP) / n, (H - 2 * PAD - topH - 18 - (n - 1) * GAP) / n)))) : 0,
  );

  const masks = $derived.by(() => {
    const rows = new Array(n).fill(0);
    const cols = new Array(n).fill(0);
    for (let i = 0; i < n * n; i++)
      if (marks[i] === 1) {
        rows[Math.floor(i / n)] |= 1 << i % n;
        cols[i % n] |= 1 << Math.floor(i / n);
      }
    return { rows, cols };
  });
  const status = $derived(puzzle ? { rows: puzzle.rows.map((c, k) => lineStatus(n, c, masks.rows[k])), cols: puzzle.cols.map((c, k) => lineStatus(n, c, masks.cols[k])) } : { rows: [], cols: [] });

  onMount(() => {
    const timer = setInterval(tick, 250);
    let last = performance.now();
    function tick() {
      const now = performance.now();
      if (!paused && !document.hidden && puzzle && !finished) elapsed += now - last;
      last = now;
    }
    // Generation waits for a first paint so the « Préparation… » state is visible.
    const raf = requestAnimationFrame(() => setTimeout(start, 0));
    return () => {
      clearInterval(timer);
      cancelAnimationFrame(raf);
    };
  });

  function start() {
    const p = generate(seed, difficulty);
    marks = new Array(p.n * p.n).fill(0);
    const s = readSnapshot(saved, p.n * p.n);
    if (s) {
      marks = s.marks;
      undo = s.undo;
      hints = s.hints;
      elapsed = s.elapsed;
    }
    puzzle = p;
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__puzzle = { n: p.n, solution: Array.from(p.solution), passes: p.passes, advanced: p.advanced };
    setTimeout(() => (live = true), 60);
    if (isDone()) finish();
  }

  const isDone = (): boolean => !!puzzle && puzzle.solution.every((s, i) => (marks[i] === 1) === (s === 1));
  const save = () => onsave(makeSnapshot(marks, undo, hints, elapsed));

  function cellAt(e: PointerEvent): number | null {
    if (!gridEl) return null;
    const rect = gridEl.getBoundingClientRect();
    const step = cs + GAP;
    const c = Math.floor((e.clientX - rect.left) / step);
    const r = Math.floor((e.clientY - rect.top) / step);
    if (c < 0 || r < 0 || c >= n || r >= n) return null;
    return r * n + c;
  }

  function down(e: PointerEvent) {
    if (finished || e.button > 0) return;
    const i = cellAt(e);
    if (i === null) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    hint = null;
    drag = { start: i, base: [...marks], action: actionFor(tool, marks[i]), axis: null, last: i, before: { rows: [...status.rows], cols: [...status.cols] } };
    paintTo(i);
    haptic('tick');
  }

  function move(e: PointerEvent) {
    if (!drag) return;
    const i = cellAt(e);
    if (i === null || i === drag.last) return;
    drag.last = i;
    if (!drag.axis && i !== drag.start) drag.axis = axisOf(n, drag.start, i);
    paintTo(i);
    haptic('tick');
  }

  /** Repaints the whole drag from its base, so dragging back gives the cells back. */
  function paintTo(cur: number) {
    if (!drag) return;
    const next = [...drag.base];
    for (const i of dragCells(n, drag.start, cur, drag.axis ?? 'row')) next[i] = paint(drag.base[i], tool, drag.action);
    marks = next;
  }

  function up() {
    if (!drag) return;
    const { base, before } = drag;
    drag = null;
    const entry: [number, number][] = [];
    marks.forEach((m, i) => m !== base[i] && entry.push([i, base[i]]));
    if (!entry.length) return;
    undo = [...undo, entry];
    afterMove(before);
  }

  function afterMove(before: { rows: LineStatus[]; cols: LineStatus[] }) {
    save();
    if (isDone()) {
      finish();
      return;
    }
    const rows = status.rows.flatMap((s, k) => (s === 'done' && before.rows[k] !== 'done' ? [k] : []));
    const cols = status.cols.flatMap((s, k) => (s === 'done' && before.cols[k] !== 'done' ? [k] : []));
    if (rows.length || cols.length) {
      pulse = { rows, cols, id: ++pulseId };
      const mine = pulseId;
      setTimeout(() => pulse?.id === mine && (pulse = null), 900);
    }
  }

  /** Applies one hint or fix as a single undo step. */
  function setMarks(changes: { idx: number; v: number }[]) {
    const before = { rows: [...status.rows], cols: [...status.cols] };
    const entry: [number, number][] = [];
    const next = [...marks];
    for (const { idx, v } of changes)
      if (next[idx] !== v) {
        entry.push([idx, next[idx]]);
        next[idx] = v;
      }
    hint = null;
    if (!entry.length) return;
    marks = next;
    undo = [...undo, entry];
    afterMove(before);
  }

  function undoMove() {
    if (finished || !undo.length) return;
    for (const [idx, prev] of undo[undo.length - 1]) marks[idx] = prev;
    undo = undo.slice(0, -1);
    hint = null;
    haptic('light');
    save();
  }

  function restart() {
    confirming = false;
    marks = new Array(n * n).fill(0);
    undo = [];
    hint = null;
    save();
  }

  function useHint() {
    if (finished || !puzzle) return;
    if (hint) {
      haptic('light');
      setMarks(hint.targets);
      return;
    }
    const p = puzzle;
    const wrongFill = marks.findIndex((m, i) => m === 1 && p.solution[i] === 0);
    const wrongCross = marks.findIndex((m, i) => m === 2 && p.solution[i] === 1);
    if (wrongFill >= 0 || wrongCross >= 0) {
      const idx = wrongFill >= 0 ? wrongFill : wrongCross;
      hint = { text: wrongFill >= 0 ? 'Cette case ne fait pas partie du dessin : on la retire.' : 'Cette croix cache une case pleine : on la retire.', line: null, targets: [{ idx, v: 0 }] };
    } else {
      const step = nextStep(marks, n, p);
      if (step) hint = { text: explain(step, n, step.line.axis === 'row' ? p.rows[step.line.k] : p.cols[step.line.k]), line: step.line, targets: [...step.fill.map((idx) => ({ idx, v: 1 })), ...step.empty.map((idx) => ({ idx, v: 2 }))] };
      else {
        const idx = marks.findIndex((m, i) => p.solution[i] === 1 && m !== 1);
        hint = { text: 'Cette case se déduit de l’ensemble de la grille.', line: null, targets: [{ idx, v: 1 }] };
      }
    }
    hints++;
    haptic('light');
    save();
  }

  function finish() {
    if (finished) return;
    finished = true;
    hint = null;
    haptic('success');
    setTimeout(() => ondone({ timeMs: Math.round(elapsed), hints, mistakes: 0, stars: starsFor(hints, 0) }), 1700);
  }

  const inHintLine = (i: number): boolean => !!hint?.line && (hint.line.axis === 'row' ? Math.floor(i / n) === hint.line.k : i % n === hint.line.k);
  const targetOf = (i: number) => hint?.targets.find((t) => t.idx === i);
  const pulsing = (i: number): boolean => !!pulse && (pulse.rows.includes(Math.floor(i / n)) || pulse.cols.includes(i % n));
  const hintClue = (axis: 'row' | 'col', k: number): boolean => hint?.line?.axis === axis && hint.line.k === k;
</script>

<div class="root">
  <div class="stage" bind:clientWidth={W} bind:clientHeight={H}>
    {#if !puzzle}
      <p class="prep">Préparation…</p>
    {:else}
      <div class="board" class:live class:reveal={finished} style="--cs:{cs}px; --f:{f}px; --gap:{GAP}px; grid-template-columns: {leftW}px auto; grid-template-rows: {topH}px auto;">
        <div class="cols" style="grid-column: 2; grid-template-columns: repeat({n}, {cs}px); gap: {GAP}px;">
          {#each puzzle.cols as clue, k (k)}
            <div class="clue col" class:done={status.cols[k] === 'done'} class:bad={status.cols[k] === 'bad'} class:hl={hintClue('col', k)}>
              {#each clue as v, j (j)}<span>{v}</span>{/each}
            </div>
          {/each}
        </div>
        <div class="rows" style="grid-row: 2; grid-template-rows: repeat({n}, {cs}px); gap: {GAP}px;">
          {#each puzzle.rows as clue, k (k)}
            <div class="clue row" class:done={status.rows[k] === 'done'} class:bad={status.rows[k] === 'bad'} class:hl={hintClue('row', k)}>
              {#each clue as v, j (j)}<span>{v}</span>{/each}
            </div>
          {/each}
        </div>
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          class="grid"
          bind:this={gridEl}
          style="grid-row: 2; grid-column: 2; grid-template-columns: repeat({n}, {cs}px); grid-template-rows: repeat({n}, {cs}px); gap: {GAP}px;"
          onpointerdown={down}
          onpointermove={move}
          onpointerup={up}
          onpointercancel={up}
        >
          <div class="lines"></div>
          {#each marks as m, i (i)}
            {@const r = Math.floor(i / n)}
            {@const c = i % n}
            {@const t = targetOf(i)}
            <div
              class="cell"
              class:f={m === 1}
              class:x={m === 2}
              class:vr={c % 5 === 4 && c < n - 1}
              class:hr={r % 5 === 4 && r < n - 1}
              class:ev={inHintLine(i)}
              class:target={!!t}
              class:ghostf={t?.v === 1}
              class:ghostx={t?.v === 2}
              class:ghosto={t?.v === 0}
              class:pulse={pulsing(i)}
              style="--d:{(r + c) * 40}ms"
            ></div>
          {/each}
        </div>
      </div>
    {/if}
  </div>

  <div class="note" aria-live="polite">
    {#if hint}
      <p class="hint">{hint.text}</p>
    {:else}
      <p class="legend">Glisse pour peindre une ligne d’un coup.</p>
    {/if}
  </div>

  <div class="tools" role="radiogroup" aria-label="Outil">
    <button class="seg" class:on={tool === 'fill'} role="radio" aria-checked={tool === 'fill'} onclick={() => (tool = 'fill')}>
      <i class="sq"></i> Remplir
    </button>
    <button class="seg" class:on={tool === 'cross'} role="radio" aria-checked={tool === 'cross'} onclick={() => (tool = 'cross')}>
      <i class="xx"></i> Croix
    </button>
  </div>

  <div class="controls">
    <button class="btn" onclick={undoMove} disabled={!undo.length || finished}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3 4 8l5 5M4 8h10a6 6 0 0 1 0 12" /></svg>
      Annuler
    </button>
    <button class="btn main" class:ready={!!hint} onclick={useHint} disabled={finished || !puzzle}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /></svg>
      {hint ? 'Placer' : 'Indice'}
    </button>
    <button class="btn" onclick={() => (confirming = true)} disabled={finished || !puzzle}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5" /></svg>
      Recommencer
    </button>
  </div>

  {#if confirming}
    <div class="veil">
      <div class="dialog" role="alertdialog" aria-label="Recommencer">
        <p>Recommencer cette grille&nbsp;?</p>
        <span>Toutes tes cases seront effacées.</span>
        <div class="row">
          <button class="btn" onclick={() => (confirming = false)}>Annuler</button>
          <button class="btn main" onclick={restart}>Recommencer</button>
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .root { position: absolute; inset: 0; display: flex; flex-direction: column; padding-bottom: calc(10px + var(--safe-bottom)); }
  .stage { flex: 1; min-height: 0; display: grid; place-items: center; }
  .prep { color: var(--ink-dim); font-family: var(--font-display); font-size: 20px; margin: 0; animation: breathe 1.2s ease-in-out infinite; }

  .board { display: grid; padding: 8px; background: var(--panel); border: 1px solid var(--panel-line); border-radius: 18px; box-shadow: var(--shadow); box-sizing: content-box; }
  .cols, .rows, .grid { display: grid; }
  .cols { align-items: end; }
  .rows { justify-items: end; padding-right: 6px; }

  .clue { display: flex; font-family: var(--font-display); font-size: var(--f); line-height: 1; color: var(--ink); transition: opacity 0.2s; }
  .clue.col { flex-direction: column; justify-content: flex-end; align-items: center; gap: 3px; padding-bottom: 5px; }
  .clue.row { flex-direction: row; align-items: center; gap: 5px; }
  .clue.done { opacity: 0.28; }
  .clue.bad { color: var(--danger); animation: breathe 1s ease-in-out infinite; }
  .clue.hl { color: var(--zeste); }
  .reveal .clue { opacity: 0; transition: opacity 0.6s; }

  .grid { position: relative; touch-action: none; cursor: pointer; }
  .lines { position: absolute; inset: 0; background: rgba(255, 244, 214, 0.26); border-radius: 3px; transition: opacity 0.7s 0.15s; }
  .reveal .lines { opacity: 0; }
  .cell { position: relative; background: #153a27; border-radius: 2px; }
  .cell.vr::after, .cell.hr::before { content: ''; position: absolute; background: rgba(255, 244, 214, 0.65); transition: opacity 0.6s; pointer-events: none; z-index: 1; }
  .cell.vr::after { right: -1.5px; top: 0; bottom: 0; width: 2px; }
  .cell.hr::before { bottom: -1.5px; left: 0; right: 0; height: 2px; }
  .cell.vr.hr::before { right: -1.5px; }
  .reveal .cell::after, .reveal .cell::before { opacity: 0; }

  .cell.f { background: linear-gradient(160deg, #9af5b6, var(--leaf) 55%, #2fa95c); box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.2); }
  .live .cell.f { animation: pop 0.2s var(--ease-out); }
  .cell.x { background: linear-gradient(45deg, transparent 43%, var(--ink-dim) 43% 57%, transparent 57%) center / 48% 48% no-repeat, linear-gradient(-45deg, transparent 43%, var(--ink-dim) 43% 57%, transparent 57%) center / 48% 48% no-repeat, #153a27; }
  .cell.ev:not(.f):not(.x):not(.target) { background-color: #3a3a24; }
  .cell.f.ev { filter: brightness(1.05); }
  .cell.target { outline: 2px solid var(--zeste); outline-offset: -2px; z-index: 2; animation: breathe 0.9s ease-in-out infinite; }
  .cell.target.ghostf { background: rgba(94, 224, 138, 0.6); }
  .cell.ghostx { background: linear-gradient(45deg, transparent 43%, var(--zeste) 43% 57%, transparent 57%) center / 60% 60% no-repeat, linear-gradient(-45deg, transparent 43%, var(--zeste) 43% 57%, transparent 57%) center / 60% 60% no-repeat, #153a27; }
  .cell.target.ghosto { background: rgba(255, 90, 106, 0.45); }
  .live .cell.pulse { animation: wave 0.5s var(--ease-out) var(--d) both; }

  .reveal .cell:not(.f) { opacity: 0; transition: opacity 0.5s; }
  .reveal .cell.f { background: linear-gradient(160deg, #ffe08a, var(--gold) 60%, var(--gold-deep)); box-shadow: none; animation: settle 0.9s var(--ease-out) var(--d) both; }

  .note { min-height: 48px; display: grid; place-items: center; padding: 6px 16px 0; text-align: center; }
  .note p { margin: 0; font-size: 15px; line-height: 1.25; max-width: 340px; }
  .hint { color: var(--ink); background: rgba(94, 224, 138, 0.12); border: 1px solid rgba(94, 224, 138, 0.35); border-radius: 12px; padding: 7px 12px; }
  .legend { color: var(--ink-dim); }

  .tools { display: flex; margin: 6px 12px 0; padding: 4px; gap: 4px; background: var(--panel); border: 1px solid var(--panel-line); border-radius: var(--radius-m); }
  .seg { flex: 1; min-height: 46px; display: flex; align-items: center; justify-content: center; gap: 8px; border-radius: 12px; font-size: 16px; font-weight: 700; color: var(--ink-dim); transition: transform 0.12s var(--ease-out); }
  .seg.on { background: rgba(255, 201, 74, 0.16); box-shadow: inset 0 0 0 2px var(--gold); color: var(--ink); }
  .seg:active { transform: scale(0.97); }
  .sq { width: 18px; height: 18px; border-radius: 4px; background: linear-gradient(160deg, #9af5b6, var(--leaf) 55%, #2fa95c); }
  .xx { position: relative; width: 18px; height: 18px; }
  .xx::before, .xx::after { content: ''; position: absolute; left: 1px; right: 1px; top: 8px; height: 2.5px; border-radius: 2px; background: currentColor; transform: rotate(45deg); }
  .xx::after { transform: rotate(-45deg); }

  .controls { display: flex; gap: 8px; padding: 8px 12px 0; }
  .btn {
    flex: 1; min-height: 48px; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 0 8px;
    background: var(--panel); border: 1px solid var(--panel-line); border-radius: var(--radius-m); font-size: 15px; font-weight: 700; color: var(--ink);
    box-shadow: 0 3px 0 rgba(0, 0, 0, 0.28); transition: transform 0.12s var(--ease-out);
  }
  .btn:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 rgba(0, 0, 0, 0.28); }
  .btn:disabled { opacity: 0.4; }
  .btn svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  .btn.main { background: linear-gradient(var(--gold), var(--gold-deep)); color: #2a1a00; border-color: transparent; }
  .btn.main.ready { background: linear-gradient(#8cf0ad, var(--leaf)); }

  .veil { position: absolute; inset: 0; background: rgba(6, 18, 13, 0.7); display: grid; place-items: center; animation: fade 0.18s ease-out; z-index: 5; }
  .dialog { background: var(--bg-2); border: 1px solid var(--panel-line); border-radius: var(--radius-l); padding: 20px; width: min(86%, 320px); display: flex; flex-direction: column; gap: 6px; text-align: center; box-shadow: var(--shadow); }
  .dialog p { margin: 0; font-family: var(--font-display); font-size: 22px; }
  .dialog span { color: var(--ink-dim); font-size: 15px; }
  .dialog .row { display: flex; gap: 8px; margin-top: 12px; }

  @keyframes pop { 0% { transform: scale(0.5); } 60% { transform: scale(1.12); } 100% { transform: scale(1); } }
  @keyframes wave { 0%, 100% { transform: scale(1); } 45% { transform: scale(1.2); } }
  @keyframes settle { 0% { transform: scale(1); } 45% { transform: scale(1.18); } 100% { transform: scale(1.08); } }
  @keyframes breathe { 0%, 100% { opacity: 1; } 50% { opacity: 0.6; } }
  @keyframes fade { from { opacity: 0; } }
</style>
