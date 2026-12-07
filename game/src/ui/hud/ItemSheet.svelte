<script lang="ts">
  import { itemDef, itemSellValue, kindDef, type RunState } from '../../core';
  import { game } from '../../state/game.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import Modal from '../components/Modal.svelte';
  import Rich from '../components/Rich.svelte';
  import TotemCard from '../components/TotemCard.svelte';

  let { run, index, onclose, ontiles, canUseHere = true }: { run: RunState; index: number; onclose: () => void; ontiles: (index: number, max: number) => void; canUseHere?: boolean } = $props();
  const id = $derived(run.items[index]);
  const def = $derived(id ? itemDef(id) : null);
  let stage = $state<'info' | 'kind' | 'totem'>('info');
  const usable = $derived(!!def && canUseHere && (def.where === 'any' || run.phase === 'branch') && (!def.canUse || def.canUse(run)));

  function use(extra?: { kind?: string; slot?: number }) {
    if (game.dispatch({ a: 'item', index, use: extra })) onclose();
  }
  function start() {
    if (!def) return;
    if (def.target === 'none') use();
    else if (def.target === 'kind') stage = 'kind';
    else if (def.target === 'totem') stage = 'totem';
    else {
      const i = index;
      const max = def.maxTiles ?? 1;
      onclose();
      ontiles(i, max);
    }
  }
</script>

<Modal onclose={onclose}>
  {#if def}
    <div class="wrap">
      <Art name={def.art} size={76} />
      <h3>{def.name}</h3>
      <p class="desc"><Rich text={def.desc} /></p>
      {#if stage === 'info'}
        <Button size="l" full disabled={!usable} onclick={start}>Utiliser</Button>
        {#if !usable}<span class="why">{def.where === 'branch' && run.phase !== 'branch' ? 'À utiliser pendant une branche' : 'Inutilisable maintenant'}</span>{/if}
        <Button variant="ghost" full sound="sell" onclick={() => { game.dispatch({ a: 'sellItem', index }); onclose(); }}>Vendre pour {itemSellValue(def.id)} <Art name="chestnut" size={20} /></Button>
      {:else if stage === 'kind'}
        <div class="kinds">
          {#each run.kinds as k (k)}
            <button class="kind" style="--kc:{kindDef(k).color}" onclick={() => use({ kind: k })}>
              <Art name={kindDef(k).art} size={44} /><span>{kindDef(k).plural}</span>
            </button>
          {/each}
        </div>
      {:else}
        <div class="totems">
          {#each run.totems as t, i (t.uid)}<div class="tc"><TotemCard inst={t} {run} onclick={() => use({ slot: i })} /></div>{/each}
        </div>
      {/if}
    </div>
  {/if}
</Modal>

<style>
  .wrap { display: flex; flex-direction: column; align-items: center; gap: 10px; padding-top: 8px; }
  h3 { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 24px; }
  .desc { margin: 0 0 6px; text-align: center; font-size: 17px; line-height: 1.3; max-width: 340px; }
  .why { color: var(--ink-faint); font-size: 14px; font-weight: 700; }
  .kinds { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; width: 100%; }
  .kind { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px 4px 8px; border-radius: 16px; background: color-mix(in srgb, var(--kc) 16%, #10281c); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--kc) 55%, transparent), 0 4px 0 rgba(0, 0, 0, 0.3); font-weight: 700; font-size: 14px; text-transform: capitalize; }
  .kind:active { transform: translateY(3px); }
  .totems { display: grid; grid-template-columns: repeat(auto-fill, minmax(64px, 1fr)); gap: 10px; width: 100%; }
</style>
