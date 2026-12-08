<script lang="ts">
  import { onMount } from 'svelte';
  import { starsFor, type PlayProps } from '../../hub/types';
  import { haptic } from '../../platform/bridge';
  import { explain } from './explain';
  import { generate, type Generated } from './generate';
  import { isSolved, lineCounts, violations } from './rules';
  import { makeSnapshot, readSnapshot } from './snapshot';
  import { nextStep } from './solver';
  import Symbol from './Symbol.svelte';
  import type { LineRef, Step } from './types';

  let { seed, difficulty, saved, onsave, ondone, paused }: PlayProps = $props();

  interface Hint {
    text: string;
    evidence: number[];
    targets: { idx: number; v: number }[];
  }

  let puzzle = $state<Generated | null>(null);
  let marks = $state<number[]>([]);
  let undo = $state<[number, number][][]>([]);
  let hints = $state(0);
  let hint = $state<Hint | null>(null);
  let confirming = $state(false);
  let finished = $state(false);
  let live = $state(false);
  let wave = $state<{ line: LineRef; id: number } | null>(null);
  let W = $state(0);
  let H = $state(0);
  let elapsed = 0;
  let waveId = 0;

  const n = $derived(puzzle?.n ?? 0);
  const cells = $derived(puzzle ? Array.from({ length: n * n }, (_, i) => puzzle!.givens[i] || marks[i] || 0) : []);
  const viol = $derived(puzzle ? violations(cells, n) : null);
  const rowCounts = $derived(puzzle ? Array.from({ length: n }, (_, k) => lineCounts(cells, n, 'row', k)) : []);
  const colCounts = $derived(puzzle ? Array.from({ length: n }, (_, k) => lineCounts(cells, n, 'col', k)) : []);

  const GAP = 2;
  const PAD = 10;
  const CW = $derived(n > 8 ? 22 : 28);
  const cs = $derived(n ? Math.max(16, Math.min(64, Math.floor(Math.min((W - 2 * PAD - CW - 18) / n, (H - 2 * PAD - CW - 18) / n) - GAP))) : 0);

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
    const s = readSnapshot(saved, p.givens);
    if (s) {
      marks = s.marks;
      undo = s.undo;
      hints = s.hints;
      elapsed = s.elapsed;
    }
    puzzle = p;
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__puzzle = { n: p.n, solution: Array.from(p.solution), givens: Array.from(p.givens), hardest: p.hardest };
    setTimeout(() => (live = true), 60);
    if (isSolved(cells, p.n)) finish();
  }

  function save() {
    onsave(makeSnapshot(marks, undo, hints, elapsed));
  }

  function isGiven(i: number): boolean {
    return !!puzzle && puzzle.givens[i] !== 0;
  }

  /** One undo step: every [cell, new mark] pair is applied together. */
  function apply(changes: { idx: number; v: number }[]) {
    const entry: [number, number][] = [];
    for (const { idx, v } of changes) {
      if (marks[idx] === v) continue;
      entry.push([idx, marks[idx]]);
      marks[idx] = v;
    }
    if (!entry.length) return;
    undo = [...undo, entry];
    hint = null;
    afterMove(changes.map((c) => c.idx));
  }

  function afterMove(touched: number[]) {
    save();
    if (isSolved(cells, n)) {
      finish();
      return;
    }
    const v = violations(cells, n);
    for (const idx of touched) {
      const r = Math.floor(idx / n);
      const c = idx % n;
      for (const line of [{ axis: 'row', k: r }, { axis: 'col', k: c }] as LineRef[]) {
        const full = Array.from({ length: n }, (_, i) => cells[line.axis === 'row' ? line.k * n + i : i * n + line.k]).every((x) => x !== 0);
        const bad = (line.axis === 'row' ? v.rows : v.cols)[line.k];
        if (full && !bad) {
          wave = { line, id: ++waveId };
          const mine = waveId;
          setTimeout(() => wave?.id === mine && (wave = null), 900);
          return;
        }
      }
    }
  }

  function tap(i: number) {
    if (finished || isGiven(i)) return;
    haptic('tick');
    apply([{ idx: i, v: (marks[i] + 1) % 3 }]);
  }

  function undoMove() {
    if (finished || !undo.length) return;
    const entry = undo[undo.length - 1];
    for (const [idx, prev] of entry) marks[idx] = prev;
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
      const h = hint;
      haptic('light');
      apply(h.targets.map((t) => ({ idx: t.idx, v: t.v })));
      return;
    }
    const wrong = marks.findIndex((m, i) => !isGiven(i) && m !== 0 && m !== puzzle!.solution[i]);
    if (wrong >= 0) {
      hint = { text: 'Cette case ne correspond pas à la solution\u00a0: on la retire.', evidence: [], targets: [{ idx: wrong, v: 0 }] };
    } else {
      const step: Step | null = nextStep(cells, n);
      if (step) hint = { text: explain(step, n), evidence: step.technique === 'force' || step.technique === 'unique' ? lineOf(step) : step.evidence, targets: step.sets };
      else {
        const idx = cells.findIndex((c) => c === 0);
        hint = { text: 'Cette case se déduit de l’ensemble de la grille.', evidence: [], targets: [{ idx, v: puzzle.solution[idx] }] };
      }
    }
    hints++;
    haptic('light');
    save();
  }

  /** Cells of the line a step talks about, so the player sees where to look. */
  function lineOf(step: Step): number[] {
    return Array.from({ length: n }, (_, i) => (step.line.axis === 'row' ? step.line.k * n + i : i * n + step.line.k));
  }

  function finish() {
    if (finished) return;
    finished = true;
    hint = null;
    haptic('success');
    setTimeout(() => ondone({ timeMs: Math.round(elapsed), hints, mistakes: 0, stars: starsFor(hints, 0) }), 1200);
  }

  const inWave = (i: number): boolean => {
    if (!wave) return false;
    return wave.line.axis === 'row' ? Math.floor(i / n) === wave.line.k : i % n === wave.line.k;
  };
  const waveStep = (i: number): number => (wave && wave.line.axis === 'row' ? i % n : Math.floor(i / n));
  const targetOf = (i: number) => hint?.targets.find((t) => t.idx === i);
  const name = (v: number) => (v === 1 ? 'soleil' : v === 2 ? 'lune' : 'vide');
</script>

<div class="root">
  <div class="stage" bind:clientWidth={W} bind:clientHeight={H}>
    {#if !puzzle}
      <p class="prep">Préparation…</p>
    {:else}
      <div
        class="board"
        class:live
        class:won={finished}
        class:dense={n > 8}
        style="--cs:{cs}px; --cw:{CW}px; --gap:{GAP}px; grid-template-columns: repeat({n}, {cs}px) {CW}px; grid-template-rows: repeat({n}, {cs}px) {CW}px;"
      >
        {#each cells as v, i (i)}
          {@const r = Math.floor(i / n)}
          {@const c = i % n}
          {@const t = targetOf(i)}
          <button
            class="cell"
            class:given={isGiven(i)}
            class:bad={viol?.cells.has(i)}
            class:ev={hint?.evidence.includes(i)}
            class:target={!!t}
            aria-label="Ligne {r + 1}, colonne {c + 1} : {name(v)}{isGiven(i) ? ', fixe' : ''}"
            onclick={() => tap(i)}
            style="--d:{(r + c) * 45}ms"
          >
            {#key `${v}:${inWave(i) ? wave?.id : 0}`}
              {#if v}
                <span class="sym" class:waving={inWave(i)} style="--w:{waveStep(i) * 55}ms"><Symbol kind={v as 1 | 2} /></span>
              {/if}
            {/key}
            {#if t && t.v !== 0}
              <span class="ghost"><Symbol kind={t.v as 1 | 2} /></span>
            {/if}
          </button>
          {#if c === n - 1}
            <div class="cnt" class:bad={viol?.rows[r]} aria-hidden="true">
              <span class="sunn" class:full={rowCounts[r][0] === n / 2}>{rowCounts[r][0]}</span>
              <span class="moonn" class:full={rowCounts[r][1] === n / 2}>{rowCounts[r][1]}</span>
            </div>
          {/if}
        {/each}
        {#each colCounts as cc, c (c)}
          <div class="cnt" class:bad={viol?.cols[c]} aria-hidden="true">
            <span class="sunn" class:full={cc[0] === n / 2}>{cc[0]}</span>
            <span class="moonn" class:full={cc[1] === n / 2}>{cc[1]}</span>
          </div>
        {/each}
      </div>
    {/if}
  </div>

  <div class="note" aria-live="polite">
    {#if hint}
      <p class="hint">{hint.text}</p>
    {:else}
      <p class="legend">
        Touche&nbsp;: <i><Symbol kind={1} /></i> soleil, <i><Symbol kind={2} /></i> lune, puis vide.
      </p>
    {/if}
  </div>

  <div class="controls">
    <button class="btn" onclick={undoMove} disabled={!undo.length || finished}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 0 12" transform="translate(0 -4)" /></svg>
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

  .board { display: grid; gap: var(--gap); padding: 8px; background: var(--panel); border: 1px solid var(--panel-line); border-radius: 18px; box-shadow: var(--shadow); box-sizing: content-box; }
  .cell {
    position: relative; display: grid; place-items: center; padding: 0; border-radius: calc(var(--cs) * 0.2);
    background: rgba(255, 244, 214, 0.07); border: 1px solid rgba(255, 244, 214, 0.08); touch-action: manipulation;
  }
  .cell:active:not(.given) { background: rgba(255, 244, 214, 0.15); }
  .cell.given { background: rgba(0, 0, 0, 0.3); border-color: transparent; box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.5), inset 0 -1px 0 rgba(255, 244, 214, 0.06); cursor: default; }
  .cell.given .sym { opacity: 0.8; filter: saturate(0.7) drop-shadow(0 1px 0 rgba(255, 244, 214, 0.18)); }
  .cell.bad { box-shadow: inset 0 0 0 2px var(--danger); background: rgba(255, 90, 106, 0.14); }
  .cell.ev { box-shadow: inset 0 0 0 2px var(--zeste); background: rgba(255, 138, 60, 0.12); }
  .cell.target { box-shadow: inset 0 0 0 2px var(--leaf); background: rgba(94, 224, 138, 0.18); animation: breathe 1s ease-in-out infinite; }

  .sym { width: 76%; height: 76%; display: block; filter: drop-shadow(0 0 4px rgba(255, 255, 255, 0.1)); }
  .live .sym { animation: pop 0.32s var(--ease-back); }
  .live .sym.waving { animation: wave 0.55s var(--ease-out) var(--w) both; }
  .won .sym { animation: flourish 0.9s var(--ease-out) var(--d) both; }
  .ghost { position: absolute; inset: 12%; opacity: 0.55; pointer-events: none; }

  .cnt { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; font-family: var(--font-display); font-size: 11px; line-height: 1.05; }
  .board:not(.dense) .cnt { font-size: 13px; }
  .cnt::before { content: ''; position: absolute; inset: 1px; border-radius: 6px; background: var(--danger); opacity: 0; pointer-events: none; }
  .cnt.bad::before { animation: alarm 0.9s ease-in-out infinite; }
  .sunn { color: var(--gold); }
  .moonn { color: var(--pulpe); }
  .full { opacity: 0.3; }

  .note { min-height: 52px; display: grid; place-items: center; padding: 6px 16px 0; text-align: center; }
  .note p { margin: 0; font-size: 15px; line-height: 1.25; max-width: 340px; }
  .hint { color: var(--ink); background: rgba(94, 224, 138, 0.12); border: 1px solid rgba(94, 224, 138, 0.35); border-radius: 12px; padding: 7px 12px; }
  .legend { color: var(--ink-dim); }
  .legend i { display: inline-block; width: 16px; height: 16px; vertical-align: -3px; }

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

  @keyframes pop { 0% { transform: scale(0.3); opacity: 0; } 60% { transform: scale(1.18); opacity: 1; } 100% { transform: scale(1); } }
  @keyframes wave { 0%, 100% { transform: scale(1); } 45% { transform: scale(1.32); } }
  @keyframes flourish { 0% { transform: scale(1); } 40% { transform: scale(1.35) rotate(8deg); filter: drop-shadow(0 0 8px var(--gold)); } 100% { transform: scale(1); } }
  @keyframes alarm { 0%, 100% { opacity: 0.1; } 50% { opacity: 0.55; } }
  @keyframes breathe { 0%, 100% { opacity: 1; } 50% { opacity: 0.6; } }
  @keyframes fade { from { opacity: 0; } }
</style>
