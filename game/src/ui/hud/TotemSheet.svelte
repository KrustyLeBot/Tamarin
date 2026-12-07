<script lang="ts">
  import { totemDef, totemSellValue, type RunState } from '../../core';
  import { game } from '../../state/game.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import Modal from '../components/Modal.svelte';
  import Rich from '../components/Rich.svelte';
  import TotemCard from '../components/TotemCard.svelte';
  import { totemWhen } from '../shop/info';

  let { run, slot, onclose, canSell = true, onbeforesell }: { run: RunState; slot: number; onclose: () => void; canSell?: boolean; onbeforesell?: (slot: number) => void } = $props();
  const inst = $derived(run.totems[slot]);
  const def = $derived(inst ? totemDef(inst.id) : null);
</script>

<Modal onclose={onclose}>
  {#if inst && def}
    <div class="wrap">
      <TotemCard {inst} {run} size="l" />
      <p class="desc"><Rich text={def.desc} vars={def.vars?.(inst, run) ?? {}} /></p>
      {#if totemWhen(def)}<p class="when">{totemWhen(def)}</p>{/if}
      <Button variant="danger" full disabled={!canSell} sound="sell" onclick={() => { onbeforesell?.(slot); game.dispatch({ a: 'sellTotem', slot }); onclose(); }}>
        Vendre pour {totemSellValue(run, inst)} <Art name="chestnut" size={22} />
      </Button>
    </div>
  {/if}
</Modal>

<style>
  .wrap { display: flex; flex-direction: column; align-items: center; gap: 14px; padding-top: 10px; }
  .desc { margin: 0; text-align: center; font-size: 17px; line-height: 1.3; max-width: 340px; }
  .when { margin: -6px 0 0; text-align: center; font-size: 14px; line-height: 1.25; max-width: 330px; color: var(--ink-faint); font-weight: 700; }
</style>
