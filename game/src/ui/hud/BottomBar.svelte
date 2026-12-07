<script lang="ts">
  import { itemDef, type RunState } from '../../core';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';

  interface Props {
    run: RunState;
    tossesLeft: number;
    restArmed: boolean;
    /** An item is waiting for its targets: the bar turns into a confirm bar. */
    picking: { count: number; max: number; label: string } | null;
    disabled: boolean;
    onToss: () => void;
    onRest: () => void;
    onConfirm: () => void;
    onCancel: () => void;
    onItem: (index: number) => void;
    onVerger: () => void;
  }
  let { run, tossesLeft, restArmed, picking, disabled, onToss, onRest, onConfirm, onCancel, onItem, onVerger }: Props = $props();

  const itemSlots = $derived(Array.from({ length: run.itemSlots }, (_, i) => i));
</script>

<div class="bottom">
  <div class="bar">
    {#if !picking}
      <div class="main">
        <div class="grow" data-tuto="toss">
          <Button variant="secondary" size="s" full disabled={disabled || tossesLeft <= 0} onclick={onToss}>
            Balancer <span class="cnt num" class:zero={tossesLeft <= 0}>{tossesLeft}</span>
          </Button>
        </div>
        <div class="grow" data-tuto="rest">
          <Button variant={restArmed ? 'primary' : 'secondary'} size="s" full {disabled} onclick={onRest}>{restArmed ? 'Confirmer' : 'Se reposer'}</Button>
        </div>
      </div>
    {:else}
      <div class="main confirm">
        <Button variant="primary" full disabled={picking.count === 0} onclick={onConfirm}>{picking.label} ({picking.count}/{picking.max})</Button>
        <Button variant="ghost" label="Annuler" onclick={onCancel}>✕</Button>
      </div>
    {/if}
    <div class="items">
      {#each itemSlots as i (i)}
        {@const id = run.items[i]}
        <button class="slot" class:empty={!id} aria-label={id ? itemDef(id).name : 'Emplacement vide'} disabled={!id || disabled || !!picking} onclick={() => onItem(i)}>
          {#if id}<Art name={itemDef(id).art} size={30} />{/if}
        </button>
      {/each}
      <button class="slot verger" aria-label="Verger" {disabled} onclick={onVerger} data-tuto="verger"><Art name="basket" size={30} /></button>
    </div>
  </div>
</div>

<style>
  .bottom { padding: 6px 10px calc(8px + var(--safe-bottom)); }
  .bar { display: flex; align-items: center; gap: 6px; }
  .main { flex: 1; min-width: 0; display: flex; gap: 6px; }
  .grow { flex: 1; min-width: 0; display: flex; }
  .grow :global(.btn) { width: 100%; min-height: 44px; }
  .grow :global(.face) { padding: 0 6px; gap: 5px; min-height: 44px; }
  .confirm :global(.btn:first-child) { flex: 1; }
  .cnt { display: inline-grid; place-items: center; min-width: 24px; height: 24px; padding: 0 5px; border-radius: 12px; background: rgba(0, 0, 0, 0.35); font-size: 15px; color: var(--gold); }
  .cnt.zero { color: var(--ink-faint); }
  .items { display: flex; gap: 5px; }
  .slot { width: 44px; height: 44px; border-radius: 13px; display: grid; place-items: center; background: linear-gradient(180deg, #24523a, #183a29); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 4px 0 rgba(0, 0, 0, 0.3); }
  .slot:not(:disabled):active { transform: translateY(3px); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 1px 0 rgba(0, 0, 0, 0.3); }
  .slot.empty { background: transparent; box-shadow: inset 0 0 0 2px rgba(255, 244, 214, 0.1); border: 0; }
  .slot:disabled { opacity: 0.55; }
  .verger { background: linear-gradient(180deg, #5a3d1c, #3d2810); }
</style>
