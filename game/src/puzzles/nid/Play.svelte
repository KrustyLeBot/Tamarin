<script lang="ts">
  import { onDestroy } from 'svelte';
  import type { PlayProps } from '../../hub/types';
  import { game } from '../../state/game.svelte';
  import Art from '../../ui/components/Art.svelte';
  import Button from '../../ui/components/Button.svelte';
  import Board from './Board.svelte';
  import { coachFor } from './coach';
  import { NidGame, setActive } from './game.svelte';
  import { levelOf } from './levels';

  let { seed, difficulty, saved, onsave, ondone, paused }: PlayProps = $props();

  // The hub remounts the puzzle for another grid: these props never change during the life of the component.
  /* svelte-ignore state_referenced_locally */
  const level = levelOf(seed, difficulty);
  /* svelte-ignore state_referenced_locally */
  const nid = new NidGame(level, saved, onsave, ondone);
  const coach = coachFor(level.id);
  const stepMs = $derived(game.settings.fast ? 150 : 300);

  $effect(() => nid.setPaused(paused));
  setActive(nid);
  onDestroy(() => {
    nid.dispose();
    setActive(null);
  });

  const placed = $derived(level.fruits - nid.view.left);
  const failed = $derived(nid.failed);
</script>

<div class="nid">
  {#if coach}<p class="coach">{coach}</p>{/if}

  <div class="hud">
    <div class="stock" aria-label="Bananes restantes : {nid.view.left}">
      {#each Array.from({ length: level.fruits }, (_, i) => i) as i (i)}
        <span class="slot" class:par={i < level.par} class:two={i === level.par}>
          <span class="pip" class:used={i < placed}><Art name="banana" size={30} /></span>
          <i class="bar"></i>
        </span>
      {/each}
    </div>
    <div class="turn"><small>Tour</small><b class="num">{nid.view.turn}</b></div>
  </div>
  <p class="legend"><span class="g">★★★</span> jusqu’à {level.par}&nbsp;{level.par > 1 ? 'bananes' : 'banane'} · <span class="s">★★</span> {level.par + 1}</p>

  <div class="board">
    <Board
      {level}
      view={nid.view}
      intent={nid.preview}
      pending={nid.pending}
      hintCell={nid.hintCell}
      bursts={nid.bursts}
      ms={stepMs}
      oncell={(c) => nid.tap(c)}
    />
  </div>

  <div class="bottom">
    {#if failed}
      <div class="fail">
        <p>{failed === 'trapped' ? 'Le tamarin est tombé dans le piège.' : 'Le léopard a rattrapé le tamarin.'} Ce n’est pas grave !</p>
        <div class="row">
          <Button full onclick={() => nid.undo()}>Annuler</Button>
          <Button full variant="secondary" onclick={() => nid.restart()}>Recommencer</Button>
        </div>
      </div>
    {:else}
      <p class="note" class:on={nid.note}>{nid.note ?? ''}</p>
      <div class="wait" class:hint={nid.hintWait}>
        <Button size="l" full disabled={!nid.playing} onclick={() => nid.wait()}>
          <svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" /></svg>
          Attendre
        </Button>
      </div>
      <div class="tools">
        <button class="tool" disabled={!nid.canUndo} onclick={() => nid.undo()}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 010 12h-3" /></svg>
          <span>Annuler</span>
        </button>
        <button class="tool" disabled={!nid.playing || nid.hintBusy} onclick={() => nid.askHint()}>
          <Art name="magnifying_glass_tilted_left" size={22} /><span>Indice</span>
        </button>
        <button class="tool" disabled={nid.states.length === 1 && nid.last.status === 'play'} onclick={() => nid.restart()}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 11-2.6-5.9" /><path d="M20 4v5h-5" /></svg>
          <span>Recommencer</span>
        </button>
      </div>
    {/if}
  </div>
</div>

<style>
  .nid { position: absolute; inset: 0; display: flex; flex-direction: column; padding: 8px 14px calc(10px + var(--safe-bottom)); gap: 6px; }
  .nid > * { width: min(100%, 460px); margin-inline: auto; }
  .coach { flex: none; margin: 0; padding: 9px 14px; border-radius: 16px; background: rgba(255, 201, 74, 0.12); box-shadow: inset 0 0 0 1.5px rgba(255, 201, 74, 0.4); font-size: 15px; font-weight: 700; line-height: 1.25; text-align: center; color: #fff1c9; }
  .hud { flex: none; display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; padding-top: 2px; }
  .stock { display: flex; gap: 2px; min-width: 0; flex-wrap: nowrap; }
  .slot { display: flex; flex-direction: column; align-items: center; gap: 1px; }
  .pip { display: grid; place-items: center; width: 34px; height: 34px; transition: opacity 0.25s, filter 0.25s, transform 0.25s var(--ease-back); }
  .pip.used { opacity: 0.22; filter: grayscale(1); transform: scale(0.8); }
  .bar { display: block; width: 28px; height: 4px; border-radius: 2px; background: rgba(255, 244, 214, 0.14); }
  .slot.par .bar { background: var(--gold); box-shadow: 0 0 6px rgba(255, 201, 74, 0.5); }
  .slot.two .bar { background: #c9d3cc; }
  .turn { display: flex; flex-direction: column; align-items: flex-end; line-height: 1; padding-bottom: 2px; }
  .turn small { font-size: 12px; font-weight: 800; color: var(--ink-faint); text-transform: uppercase; letter-spacing: 0.06em; }
  .turn b { font-size: 26px; font-weight: 400; }
  .legend { flex: none; margin: 0; font-size: 12.5px; font-weight: 700; color: var(--ink-dim); }
  .legend .g { color: var(--gold); } .legend .s { color: #c9d3cc; }

  .board { flex: 1; min-height: 0; }
  .bottom { flex: none; display: flex; flex-direction: column; gap: 8px; min-height: 164px; justify-content: flex-end; }
  .note { margin: 0; min-height: 20px; text-align: center; font-size: 14px; font-weight: 700; color: var(--ink-dim); opacity: 0; transition: opacity 0.2s; }
  .note.on { opacity: 1; color: var(--gold); }
  .wait.hint :global(.btn) { animation: pulse 0.8s ease-in-out infinite alternate; }
  @keyframes pulse { to { filter: brightness(1.25) drop-shadow(0 0 10px rgba(94, 224, 138, 0.9)); transform: scale(1.02); } }
  .tools { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .tool { min-height: 52px; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 0 6px; border-radius: 16px; background: rgba(255, 244, 214, 0.07); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 4px 0 rgba(0, 0, 0, 0.28); font-weight: 800; font-size: 14px; transition: transform 0.08s var(--ease-out); }
  .tool:active:not(:disabled) { transform: translateY(3px); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 1px 0 rgba(0, 0, 0, 0.28); }
  .tool:disabled { opacity: 0.4; cursor: default; }
  .fail { display: flex; flex-direction: column; gap: 12px; padding: 14px; border-radius: 20px; background: rgba(94, 14, 28, 0.35); box-shadow: inset 0 0 0 1.5px rgba(255, 90, 106, 0.4); animation: failin 0.3s var(--ease-out); }
  .fail p { margin: 0; text-align: center; font-size: 16px; font-weight: 700; line-height: 1.25; }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  @keyframes failin { from { opacity: 0; transform: translateY(10px); } }
</style>
