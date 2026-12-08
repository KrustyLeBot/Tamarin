<script lang="ts">
  import { PEERS, bit, boxOf, colOf, rowOf } from './board';
  import type { Hint } from './game';

  interface Props {
    vals: number[];
    given: boolean[];
    wrong: boolean[];
    notes: number[];
    selected: number;
    /** Digit whose cells and notes are highlighted: the selected cell's, or the locked pad digit. */
    focusDigit: number;
    hint: Hint | null;
    /** Cell that just received a digit, for the pop. */
    popped: number;
    /** Cell -> wave delay in ms, for completed houses and the finish. */
    waves: Record<number, number>;
    onpick: (cell: number) => void;
  }
  let { vals, given, wrong, notes, selected, focusDigit, hint, popped, waves, onpick }: Props = $props();

  const peers = $derived(selected >= 0 ? new Set(PEERS[selected]) : new Set<number>());
  const hintHouse = $derived.by(() => {
    const s = new Set<number>();
    if (hint) for (const h of hint.houses) for (let i = 0; i < 81; i++) if ((h < 9 && rowOf(i) === h) || (h >= 9 && h < 18 && colOf(i) === h - 9) || (h >= 18 && boxOf(i) === h - 18)) s.add(i);
    return s;
  });
  const hintCells = $derived(new Set(hint?.cells ?? []));
  const hintElim = $derived.by(() => {
    const m = new Map<number, number>();
    for (const e of hint?.step?.elim ?? []) m.set(e.cell, e.mask);
    return m;
  });
  const hintDigits = $derived(hint?.step ? hint.step.digits.reduce((m, d) => m | bit(d), 0) : 0);
  const showHintCand = (i: number): boolean => !!hint?.step && vals[i] === 0 && (hintCells.has(i) || hintElim.has(i));
  const shown = (i: number): number => (showHintCand(i) ? hint!.cand[i] : notes[i]);
  const label = (i: number): string => `Ligne ${rowOf(i) + 1}, colonne ${colOf(i) + 1}${vals[i] ? `, ${vals[i]}` : ', vide'}`;

  function noteClass(i: number, d: number): string {
    if (showHintCand(i)) {
      if (hintElim.get(i)! & bit(d)) return 'out';
      if (hintDigits & bit(d)) return 'key';
      return '';
    }
    return focusDigit === d ? 'key' : '';
  }
</script>

<div class="board" role="grid" aria-label="Grille de Sudoku">
  {#each [0, 1, 2, 3, 4, 5, 6, 7, 8] as b (b)}
    <div class="box">
      {#each [0, 1, 2, 3, 4, 5, 6, 7, 8] as k (k)}
        {@const i = (Math.floor(b / 3) * 3 + Math.floor(k / 3)) * 9 + (b % 3) * 3 + (k % 3)}
        <button
          type="button"
          class="cell"
          class:given={given[i]}
          class:wrong={wrong[i]}
          class:peer={peers.has(i)}
          class:same={focusDigit > 0 && vals[i] === focusDigit && !wrong[i]}
          class:sel={selected === i}
          class:hh={hintHouse.has(i)}
          class:hc={hintCells.has(i)}
          class:target={hint?.target === i}
          class:wave={waves[i] !== undefined}
          style:--wd={`${waves[i] ?? 0}ms`}
          aria-label={label(i)}
          onclick={() => onpick(i)}
        >
          {#if vals[i]}
            {#key vals[i]}<span class="d" class:pop={popped === i}>{vals[i]}</span>{/key}
          {:else if shown(i)}
            <span class="notes">
              {#each [1, 2, 3, 4, 5, 6, 7, 8, 9] as d (d)}
                <span class={noteClass(i, d)}>{shown(i) & bit(d) ? d : ''}</span>
              {/each}
            </span>
          {/if}
        </button>
      {/each}
    </div>
  {/each}
</div>

<style>
  .board {
    container-type: inline-size;
    width: 100%;
    height: 100%;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(3, 1fr);
    gap: 3px;
    padding: 3px;
    background: rgba(255, 214, 130, 0.7);
    border-radius: 14px;
    box-shadow: var(--shadow);
    overflow: hidden;
  }
  .box {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(3, 1fr);
    gap: 1px;
    background: #2f5d45;
    min-width: 0;
    min-height: 0;
  }
  .cell {
    position: relative;
    display: grid;
    place-items: center;
    min-width: 0;
    min-height: 0;
    background: #112c20;
    color: var(--ink);
    transition: background-color 0.12s;
    touch-action: manipulation;
  }
  .cell.peer { background: #17392a; }
  .cell.hh { background: #1a3c2c; }
  .cell.same { background: #1b4d60; }
  .cell.sel { background: #2e7350; box-shadow: inset 0 0 0 2.5px var(--gold); z-index: 1; }
  .cell.wrong { background: #4d1f29; }
  .cell.hc { box-shadow: inset 0 0 0 2px var(--gold); background: #3a3612; }
  .cell.target { background: #5a4a10; animation: pulse 1s ease-in-out infinite; }
  .cell.wave::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--gold);
    opacity: 0;
    pointer-events: none;
    animation: wave 0.7s var(--ease-out) var(--wd) both;
  }
  .d {
    font-family: var(--font-display);
    font-size: 6.9cqw;
    line-height: 1;
    color: var(--pulpe);
    transform-origin: center;
  }
  .given .d { color: var(--ink); }
  .wrong .d { color: var(--danger); }
  .d.pop { animation: pop 0.28s var(--ease-back); }
  .notes {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    width: 92%;
    height: 92%;
    font-family: var(--font);
    font-weight: 700;
    font-size: 3.4cqw;
    line-height: 1;
    color: var(--ink-dim);
  }
  .notes span { display: grid; place-items: center; }
  .notes .key { color: var(--gold); font-weight: 800; }
  .notes .out { color: var(--danger); text-decoration: line-through; font-weight: 800; }

  @keyframes pop { 0% { transform: scale(0.45); opacity: 0.2; } 100% { transform: scale(1); opacity: 1; } }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.78; } }
  @keyframes wave { 0% { opacity: 0; } 35% { opacity: 0.55; } 100% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .d.pop, .cell.target, .cell.wave::after { animation: none; }
  }
</style>
