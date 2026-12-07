<script lang="ts">
  import { onMount } from 'svelte';
  import { audio } from '../../audio';
  import { game } from '../../state/game.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import Num from '../components/Num.svelte';
  import { useRun } from '../useRun';

  const rs = useRun((r) => !!r.reward);
  const run = $derived(rs.run);
  const reward = $derived(run.reward!);
  const boss = $derived(run.branch === 2);
  let shown = $state(0);
  let running = 0;

  onMount(() => {
    const tick = () => {
      if (shown >= reward.lines.length + 1) return;
      shown++;
      audio.sfx(shown > reward.lines.length ? 'win' : 'noix');
      running = window.setTimeout(tick, 420);
    };
    running = window.setTimeout(tick, 380);
    return () => clearTimeout(running);
  });

  const done = $derived(shown > reward.lines.length);
  const sum = $derived(reward.lines.slice(0, shown).reduce((s, l) => s + l.noix, 0));
  function revealAll() {
    clearTimeout(running);
    shown = reward.lines.length + 1;
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="reward" onclick={() => !done && revealAll()}>
  <div class="title">
    <Art name={boss ? 'monkey' : 'seedling'} size={72} />
    <h1>{boss ? 'Prédateur repoussé !' : 'Branche franchie !'}</h1>
  </div>
  <div class="card">
    {#each reward.lines as l, i (i)}
      {#if i < shown}
        <div class="line"><span>{l.label}</span><b class="num noix">+{l.noix}</b></div>
      {/if}
    {/each}
    <div class="total" class:on={done}>
      <span>Total</span>
      <span class="sum"><Art name="chestnut" size={30} /><Num class="n" value={done ? reward.total : sum} duration={300} /></span>
    </div>
  </div>
  <div class="cta">
    <Button size="l" full disabled={!done} onclick={() => game.dispatch({ a: 'collect' })}>Encaisser</Button>
  </div>
</div>

<style>
  .reward { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: calc(var(--safe-top) + 4vh) 24px calc(var(--safe-bottom) + 22px); gap: 22px; }
  .title { display: flex; flex-direction: column; align-items: center; gap: 6px; animation: pop 0.5s var(--ease-back); }
  h1 { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 34px; text-align: center; color: var(--gold); text-shadow: 0 4px 0 var(--gold-deep), 0 8px 16px rgba(0, 0, 0, 0.4); }
  .card { width: min(100%, 380px); min-height: 250px; display: flex; flex-direction: column; gap: 4px; padding: 16px 18px; border-radius: 24px; background: var(--panel); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 6px 0 rgba(0, 0, 0, 0.28); overflow: hidden; }
  .line { display: flex; justify-content: space-between; align-items: baseline; padding: 8px 2px; border-bottom: 1px dashed var(--panel-line); font-size: 18px; font-weight: 700; animation: slide 0.3s var(--ease-out); }
  .line b { font-size: 24px; font-weight: 400; }
  .total { margin-top: 14px; display: flex; justify-content: space-between; align-items: center; padding-top: 10px; font-family: var(--font-display); font-size: 24px; opacity: 0.6; transition: opacity 0.3s; }
  .total.on { opacity: 1; }
  .sum { display: flex; align-items: center; gap: 6px; color: var(--gold); }
  .sum :global(.n) { font-size: 38px; }
  .cta { width: min(100%, 380px); }
  @keyframes slide { from { transform: translateX(-24px); opacity: 0; } }
  @keyframes pop { from { transform: scale(0.4); opacity: 0; } }
</style>
