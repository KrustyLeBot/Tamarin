<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { starsFor, type PlayProps } from '../../hub/types';
  import { haptic } from '../../platform/bridge';
  import Board from './Board.svelte';
  import Icon from './Icon.svelte';
  import { Game, type Hint, type PlaceResult } from './game';
  import { MAX_ATTEMPTS, LEVEL_OF, attemptAt, nearer, type Puzzle } from './generate';
  import { HOUSES } from './board';

  let { seed, difficulty, saved, onsave, ondone, paused }: PlayProps = $props();

  const cache = new Map<string, Puzzle>();
  let game = $state.raw<Game | null>(null);
  let vals = $state<number[]>(new Array(81).fill(0));
  let given = $state<boolean[]>(new Array(81).fill(false));
  let wrong = $state<boolean[]>(new Array(81).fill(false));
  let notes = $state<number[]>(new Array(81).fill(0));
  let left = $state<number[]>([9, 9, 9, 9, 9, 9, 9, 9, 9]);
  let mistakes = $state(0);
  let hintCount = $state(0);
  let canUndo = $state(false);
  let selected = $state(-1);
  let locked = $state(0);
  let notesMode = $state(false);
  let hint = $state.raw<Hint | null>(null);
  let popped = $state(-1);
  let waves = $state<Record<number, number>>({});
  let elapsed = $state(0);
  let finished = $state(false);
  let confirmRestart = $state(false);
  let puzzle: Puzzle | null = null;
  let alive = true;
  let waveTimer: ReturnType<typeof setTimeout> | undefined;

  const focusDigit = $derived(locked || (selected >= 0 ? vals[selected] : 0));
  const clock = $derived(`${Math.floor(elapsed / 60000)}:${String(Math.floor(elapsed / 1000) % 60).padStart(2, '0')}`);
  const info = $derived(
    hint ? hint.text
      : locked ? `Chiffre ${locked} verrouillé : touchez les cases pour le poser. Touchez-le de nouveau pour le libérer.`
      : notesMode ? 'Mode notes : les chiffres se posent en petit, comme des candidats.'
      : ''
  );

  function sync(): void {
    const g = game!;
    vals = Array.from(g.vals);
    notes = Array.from(g.notes);
    wrong = vals.map((_, i) => g.isWrong(i));
    left = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => g.remaining(d));
    mistakes = g.mistakes;
    hintCount = g.hints;
    canUndo = g.canUndo();
    if (locked && left[locked - 1] === 0) locked = 0;
  }

  function save(): void {
    if (game) onsave(game.snapshot(elapsed));
  }

  function startWave(delays: Record<number, number>, ms: number): void {
    waves = { ...waves, ...delays };
    clearTimeout(waveTimer);
    waveTimer = setTimeout(() => (waves = {}), ms);
  }

  function celebrate(result: PlaceResult): void {
    if (result.solved) return void finish();
    if (!result.completed.length) return;
    const delays: Record<number, number> = {};
    for (const h of result.completed) HOUSES[h].forEach((c, i) => (delays[c] = Math.min(delays[c] ?? 1e9, i * 45)));
    startWave(delays, 1100);
    haptic('light');
  }

  function finish(): void {
    finished = true;
    selected = -1;
    locked = 0;
    hint = null;
    haptic('success');
    const delays: Record<number, number> = {};
    for (let i = 0; i < 81; i++) delays[i] = (Math.floor(i / 9) + (i % 9)) * 42;
    startWave(delays, 1500);
    save();
    const g = game!;
    setTimeout(() => alive && ondone({ timeMs: Math.round(elapsed), hints: g.hints, mistakes: g.mistakes, stars: starsFor(g.hints, g.mistakes) }), 1250);
  }

  function afterMove(result: PlaceResult | null = null, cell = -1): void {
    hint = null;
    popped = result ? cell : -1;
    sync();
    if (result) {
      if (!result.correct) haptic('error');
      else haptic('tick');
      celebrate(result);
    }
    save();
  }

  function enter(c: number, d: number): void {
    const g = game!;
    if (notesMode) {
      if (g.toggleNote(c, d)) afterMove();
      return;
    }
    const r = g.place(c, d);
    if (r) afterMove(r, c);
  }

  function pick(c: number): void {
    if (finished || !game) return;
    confirmRestart = false;
    if (hint) hint = null;
    selected = c;
    if (locked && game.editable(c)) enter(c, locked);
  }

  let longPressed = false;
  let pressTimer: ReturnType<typeof setTimeout> | undefined;
  function padDown(d: number): void {
    longPressed = false;
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => {
      longPressed = true;
      if (game && left[d - 1] > 0) lockDigit(d);
    }, 450);
  }
  function padUp(): void {
    clearTimeout(pressTimer);
  }
  function lockDigit(d: number): void {
    haptic('light');
    locked = d;
    selected = -1;
    hint = null;
  }

  function padTap(d: number): void {
    if (longPressed) return void (longPressed = false);
    if (finished || !game || left[d - 1] === 0) return;
    confirmRestart = false;
    if (locked === d) {
      locked = 0;
      return;
    }
    if (!locked && selected >= 0 && game.editable(selected)) return enter(selected, d);
    lockDigit(d);
  }

  function erase(): void {
    if (finished || !game) return;
    if (locked) {
      locked = 0;
      return;
    }
    if (selected >= 0 && game.erase(selected)) {
      haptic('tick');
      afterMove();
    }
  }

  function undo(): void {
    if (finished || !game || !game.undo()) return;
    haptic('tick');
    afterMove();
  }

  function autoNotes(): void {
    if (finished || !game) return;
    if (game.autoNotes()) {
      haptic('light');
      afterMove();
    }
  }

  function useHint(): void {
    if (finished || !game) return;
    confirmRestart = false;
    if (hint) {
      const h = hint;
      const r = game.applyHint(h);
      afterMove(r, h.target ?? -1);
      selected = h.target ?? -1;
      return;
    }
    hint = game.hint();
    locked = 0;
    selected = hint.target ?? -1;
    hintCount = game.hints;
    haptic('light');
    save();
  }

  function restart(): void {
    confirmRestart = false;
    if (!puzzle) return;
    game = new Game(puzzle);
    elapsed = 0;
    selected = -1;
    locked = 0;
    hint = null;
    popped = -1;
    sync();
    save();
  }

  function begin(p: Puzzle, restored: Game | null): void {
    puzzle = p;
    game = restored ?? new Game(p);
    given = Array.from(game.givens, (v) => v !== 0);
    sync();
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__puzzle = { solution: Array.from(game.solution), givens: Array.from(game.givens), level: p.level, game };
  }

  async function build(): Promise<void> {
    const key = `${seed}|${difficulty}`;
    let p = cache.get(key) ?? null;
    if (!p) {
      await new Promise((r) => setTimeout(r, 40));
      let best: Puzzle | null = null;
      for (let k = 0; k < MAX_ATTEMPTS && alive; k++) {
        const cand = attemptAt(seed, difficulty, k);
        best = nearer(best, cand, difficulty);
        if (cand.level === LEVEL_OF[difficulty]) break;
        if (k % 2 === 1) await new Promise((r) => setTimeout(r, 0));
      }
      p = best!;
      cache.set(key, p);
    }
    if (alive) begin(p, null);
  }

  onMount(() => {
    alive = true;
    const restored = Game.restore(saved);
    if (restored) {
      const p: Puzzle = { givens: Array.from(restored.givens), solution: Array.from(restored.solution), level: LEVEL_OF[difficulty] };
      elapsed = (saved as { elapsed?: number }).elapsed ?? 0;
      begin(p, restored);
    } else void build();

    let last = performance.now();
    const tick = setInterval(() => {
      const now = performance.now();
      if (game && !paused && !document.hidden && !finished) elapsed += Math.min(now - last, 1000);
      last = now;
    }, 250);
    const onHide = (): void => {
      if (document.hidden) save();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      alive = false;
      clearInterval(tick);
      clearTimeout(waveTimer);
      clearTimeout(pressTimer);
      document.removeEventListener('visibilitychange', onHide);
    };
  });

  $effect(() => {
    if (paused) untrack(save);
  });
</script>

<div class="root">
  {#if confirmRestart}
    <div class="strip confirm">
      <span>Recommencer cette grille&nbsp;?</span>
      <button type="button" class="yes" onclick={restart}>Oui</button>
      <button type="button" onclick={() => (confirmRestart = false)}>Non</button>
    </div>
  {:else}
    <div class="strip">
      <span class="stat num" aria-label="Temps">{clock}</span>
      <span class="stat" class:bad={mistakes > 0}>Erreurs <b class="num">{mistakes}</b></span>
      <span class="stat">Indices <b class="num">{hintCount}</b></span>
      <button type="button" class="ghost" aria-label="Recommencer" onclick={() => game && (confirmRestart = true)}><Icon name="restart" /></button>
    </div>
  {/if}

  <div class="stage">
    <div class="hero">
      <div class="square">
        {#if game}
          <Board {vals} {given} {wrong} {notes} {selected} {focusDigit} {hint} {popped} {waves} onpick={pick} />
        {:else}
          <div class="prep"><span>Préparation…</span></div>
        {/if}
      </div>
      <p class="info" class:hint={!!hint} aria-live="polite">{info}</p>
    </div>
  </div>

  <div class="pad" class:notes={notesMode}>
    {#each [1, 2, 3, 4, 5] as d (d)}
      {@render digit(d)}
    {/each}
    {#each [6, 7, 8, 9] as d (d)}
      {@render digit(d)}
    {/each}
    <button type="button" class="key tool" aria-label="Effacer" onclick={erase}><Icon name="eraser" /></button>
  </div>

  <div class="actions">
    <button type="button" class="act" disabled={!canUndo} onclick={undo}><Icon name="undo" /><span>Annuler</span></button>
    <button type="button" class="act" class:on={notesMode} aria-pressed={notesMode} onclick={() => (notesMode = !notesMode)}><Icon name="pencil" /><span>Notes</span></button>
    <button type="button" class="act" onclick={autoNotes}><Icon name="sparkles" /><span>Notes auto</span></button>
    <button type="button" class="act hintbtn" class:on={!!hint} onclick={useHint}><Icon name={hint ? 'check' : 'bulb'} /><span>{hint ? 'Appliquer' : 'Indice'}</span></button>
  </div>
</div>

{#snippet digit(d: number)}
  <button
    type="button"
    class="key"
    class:locked={locked === d}
    class:done={left[d - 1] === 0}
    aria-label={`Chiffre ${d}, ${left[d - 1]} restant${left[d - 1] > 1 ? 's' : ''}`}
    aria-pressed={locked === d}
    onpointerdown={() => padDown(d)}
    onpointerup={padUp}
    onpointerleave={padUp}
    onpointercancel={padUp}
    onclick={() => padTap(d)}
  >
    <span class="n num">{d}</span>
    <span class="r num">{left[d - 1] > 0 ? left[d - 1] : ''}</span>
  </button>
{/snippet}

<style>
  .root {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 6px 10px calc(8px + var(--safe-bottom));
    user-select: none;
  }
  .strip {
    flex: none;
    height: 36px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 4px 0 12px;
    background: var(--panel);
    border: 1px solid var(--panel-line);
    border-radius: var(--radius-m);
    font-size: 14px;
    color: var(--ink-dim);
  }
  .stat { flex: 1; white-space: nowrap; }
  .stat:first-child { color: var(--ink); font-size: 18px; flex: 0 0 56px; }
  .stat b { color: var(--ink); font-weight: 700; margin-left: 2px; }
  .stat.bad b { color: var(--danger); }
  .ghost { width: 44px; height: 36px; display: grid; place-items: center; color: var(--ink-dim); }
  .confirm { justify-content: flex-end; color: var(--ink); padding-right: 6px; }
  .confirm span { flex: 1; }
  .confirm button { min-width: 56px; height: 28px; border-radius: var(--radius-s); background: rgba(255, 255, 255, 0.08); font-weight: 700; }
  .confirm .yes { background: var(--zeste); color: #2b1303; }

  .stage { flex: 1; min-height: 0; container-type: size; display: grid; place-items: center; }
  .hero { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 8px; }
  .square { width: min(100cqw, calc(100cqh - 68px)); height: min(100cqw, calc(100cqh - 68px)); }
  .prep { width: 100%; height: 100%; display: grid; place-items: center; background: var(--panel); border-radius: 14px; color: var(--ink-dim); font-size: 18px; animation: breathe 1.4s ease-in-out infinite; }

  .info {
    flex: none;
    width: 100%;
    height: 60px;
    margin: 0;
    padding: 0 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    font-size: 14px;
    line-height: 1.25;
    color: var(--ink-faint);
  }
  .info.hint { color: var(--ink); background: rgba(255, 201, 74, 0.1); border: 1px solid rgba(255, 201, 74, 0.35); border-radius: var(--radius-m); padding: 0 12px; }

  .pad { flex: none; display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .key {
    position: relative;
    height: 48px;
    display: grid;
    place-items: center;
    background: var(--panel);
    border: 1px solid var(--panel-line);
    border-radius: var(--radius-m);
    box-shadow: 0 3px 0 rgba(0, 0, 0, 0.3);
    transition: transform 0.08s, background-color 0.12s, opacity 0.2s;
    touch-action: manipulation;
  }
  .key:active { transform: translateY(2px); box-shadow: 0 1px 0 rgba(0, 0, 0, 0.3); }
  .key .n { font-size: 26px; line-height: 1; color: var(--pulpe); }
  .pad.notes .key .n { font-size: 20px; color: var(--gold); }
  .key .r { position: absolute; top: 3px; right: 7px; font-size: 11px; color: var(--ink-faint); }
  .key.tool { color: var(--ink-dim); }
  .key.locked { background: rgba(255, 201, 74, 0.22); border-color: var(--gold); box-shadow: 0 0 0 1px var(--gold), 0 3px 0 rgba(0, 0, 0, 0.3); }
  .key.done { opacity: 0.25; pointer-events: none; }

  .actions { flex: none; display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  .act {
    height: 54px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    border-radius: var(--radius-m);
    color: var(--ink-dim);
    font-size: 12px;
    font-weight: 600;
    touch-action: manipulation;
  }
  .act:active { background: rgba(255, 255, 255, 0.06); }
  .act:disabled { opacity: 0.35; }
  .act.on { color: var(--gold); background: rgba(255, 201, 74, 0.14); }
  .hintbtn { color: var(--gold); }

  @keyframes breathe { 0%, 100% { opacity: 0.6; } 50% { opacity: 1; } }
</style>
