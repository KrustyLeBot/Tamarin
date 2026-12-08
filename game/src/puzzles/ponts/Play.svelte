<script lang="ts">
  import { onMount } from 'svelte';
  import { starsFor, type PlayProps } from '../../hub/types';
  import { haptic } from '../../platform/bridge';
  import { generate } from './generate';
  import { nextHint } from './hint';
  import { blockedBy, cycle, status } from './state';
  import type { Puzzle } from './types';
  import Board from './Board.svelte';

  let { seed, difficulty, saved, onsave, ondone, paused }: PlayProps = $props();

  interface Snapshot { counts: number[]; history: [number, number][]; hints: number; elapsed: number }
  interface Hint { focus: number[]; edge: number; value: number; text: string; kind: 'raise' | 'lower' }

  let puzzle = $state.raw<Puzzle | null>(null);
  let counts = $state<number[]>([]);
  let history = $state<[number, number][]>([]);
  let hints = $state(0);
  let elapsed = $state(0);
  let hint = $state.raw<Hint | null>(null);
  let flash = $state<number[]>([]);
  let finishing = $state(false);
  let confirming = $state(false);
  let hidden = $state(false);
  let flashTimer: ReturnType<typeof setTimeout> | undefined;

  const st = $derived(puzzle ? status(puzzle, counts) : null);
  const message = $derived.by(() => {
    if (hint) return hint.text;
    if (st?.allSatisfied && !st.connected) return 'Toutes les îles doivent être reliées entre elles.';
    return 'Glisse d’une île vers sa voisine pour poser un pont.';
  });

  onMount(() => {
    const onVis = () => (hidden = document.hidden);
    document.addEventListener('visibilitychange', onVis);
    onVis();
    // Generate after the first paint so the "Préparation…" state shows.
    const t = setTimeout(() => {
      const p = generate(seed, difficulty);
      const s = saved as Snapshot | null;
      const ok = !!s && Array.isArray(s.counts) && s.counts.length === p.edges.length;
      counts = ok ? [...s!.counts] : p.edges.map(() => 0);
      if (ok) {
        history = [...(s!.history ?? [])];
        hints = s!.hints ?? 0;
        elapsed = s!.elapsed ?? 0;
      }
      puzzle = p;
      if (import.meta.env.DEV) (window as unknown as { __puzzle: unknown }).__puzzle = { puzzle: p, solution: p.solution, get counts() { return counts; } };
    }, 30);
    let last = performance.now();
    const tick = setInterval(() => {
      const now = performance.now();
      if (puzzle && !paused && !hidden && !finishing) elapsed += now - last;
      last = now;
    }, 250);
    return () => {
      clearTimeout(t);
      clearInterval(tick);
      clearTimeout(flashTimer);
      document.removeEventListener('visibilitychange', onVis);
    };
  });

  const snapshot = (): Snapshot => ({ counts: [...counts], history: history.map((h) => [...h] as [number, number]), hints, elapsed });
  function afterMove() {
    hint = null;
    onsave(snapshot());
    if (puzzle && status(puzzle, counts).won) finish();
  }
  function finish() {
    finishing = true;
    haptic('success');
    setTimeout(() => ondone({ timeMs: Math.round(elapsed), hints, mistakes: 0, stars: starsFor(hints, 0) }), 1100);
  }

  function setCount(edge: number, value: number) {
    history.push([edge, counts[edge]]);
    counts[edge] = value;
  }
  function toggle(edge: number) {
    if (!puzzle || finishing) return;
    const next = cycle(puzzle, counts, edge);
    if (next === null) {
      flash = [edge, ...blockedBy(puzzle, counts, edge)];
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => (flash = []), 600);
      haptic('error');
      return;
    }
    haptic('tick');
    setCount(edge, next);
    afterMove();
  }
  function undo() {
    const last = history.pop();
    if (!last || finishing) return;
    counts[last[0]] = last[1];
    afterMove();
  }
  function restart() {
    confirming = false;
    counts = counts.map(() => 0);
    history = [];
    afterMove();
  }
  function useHint() {
    if (!puzzle || finishing) return;
    if (hint) {
      for (const c of blockedBy(puzzle, counts, hint.edge)) if (hint.kind === 'raise') setCount(c, 0);
      setCount(hint.edge, hint.value);
      haptic('light');
      afterMove();
      return;
    }
    const step = nextHint(puzzle, counts);
    if (!step) return;
    hints++;
    hint = { focus: step.focus, edge: step.edge, value: step.value, kind: step.kind, text: step.kind === 'lower' && counts[step.edge] > step.value ? `Ce pont est en trop. ${step.text}` : step.text };
    onsave(snapshot());
  }
</script>

<div class="play">
  {#if puzzle && st}
    <div class="area">
      <Board {puzzle} {counts} {st} hint={hint && hint.kind === 'raise' ? hint : hint ? { ...hint, value: 0 } : null} {flash} {finishing} locked={finishing || confirming} ontoggle={toggle} />
    </div>
    <p class="msg" class:warn={st.allSatisfied && !st.connected && !hint} class:tip={!!hint}>{message}</p>
    <div class="controls">
      <button class="ctl" disabled={!history.length || finishing} onclick={undo}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5M5 12h9a5 5 0 0 1 0 10h-3" /></svg>
        <span>Annuler</span>
      </button>
      <button class="ctl hint" class:active={!!hint} disabled={finishing} onclick={useHint}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" /></svg>
        <span>{hint ? 'Appliquer' : 'Indice'}</span>
      </button>
      <button class="ctl" disabled={finishing || !counts.some((c) => c > 0)} onclick={() => (confirming = true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5" /></svg>
        <span>Recommencer</span>
      </button>
    </div>
  {:else}
    <p class="prep">Préparation…</p>
  {/if}

  {#if confirming}
    <div class="veil" role="presentation" onclick={() => (confirming = false)}>
      <div class="dialog" role="alertdialog" aria-label="Recommencer" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
        <h2>Recommencer ?</h2>
        <p>Tous les ponts seront retirés.</p>
        <div class="row">
          <button class="btn" onclick={() => (confirming = false)}>Annuler</button>
          <button class="btn go" onclick={restart}>Recommencer</button>
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .play { position: absolute; inset: 0; display: flex; flex-direction: column; padding: 6px 6px calc(10px + var(--safe-bottom)); gap: 6px; }
  .area { position: relative; flex: 1; min-height: 0; }
  .msg { margin: 0; min-height: 40px; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 15px; line-height: 1.2; color: var(--ink-dim); padding: 0 8px; }
  .msg.warn { color: var(--zeste); }
  .msg.tip { color: var(--ink); }
  .controls { display: flex; gap: 8px; }
  .ctl {
    flex: 1; min-height: 52px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
    background: var(--panel); border: 1px solid var(--panel-line); border-radius: var(--radius-m); font-size: 13px; color: var(--ink);
    transition: transform 0.12s var(--ease-out), opacity 0.2s;
  }
  .ctl svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .ctl:active:not(:disabled) { transform: scale(0.95); }
  .ctl:disabled { opacity: 0.38; }
  .ctl.hint { color: var(--gold); }
  .ctl.active { background: var(--gold); color: #3a2600; border-color: var(--gold-deep); }
  .prep { margin: auto; color: var(--ink-dim); font-size: 18px; }
  .veil { position: absolute; inset: 0; background: rgba(3, 10, 7, 0.65); display: flex; align-items: center; justify-content: center; z-index: 5; }
  .dialog { background: var(--bg-2); border: 1px solid var(--panel-line); border-radius: var(--radius-l); padding: 20px; width: min(300px, 86%); text-align: center; box-shadow: var(--shadow); }
  .dialog h2 { margin: 0 0 4px; font-family: var(--font-display); font-weight: 400; font-size: 22px; }
  .dialog p { margin: 0 0 16px; color: var(--ink-dim); }
  .row { display: flex; gap: 8px; }
  .btn { flex: 1; min-height: 48px; border-radius: var(--radius-m); background: var(--panel); border: 1px solid var(--panel-line); }
  .btn.go { background: var(--zeste); color: #2d1200; border-color: var(--zeste-deep); font-weight: 700; }
</style>
