<script lang="ts">
  import { itemDef, type RunState } from '../../core';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';

  interface Props {
    run: RunState;
    moves: number;
    mode: 'play' | 'toss' | 'item';
    selCount: number;
    selMax: number;
    disabled: boolean;
    onToss: () => void;
    onConfirm: () => void;
    onCancel: () => void;
    onItem: (index: number) => void;
    onVerger: () => void;
  }
  let { run, moves, mode, selCount, selMax, disabled, onToss, onConfirm, onCancel, onItem, onVerger }: Props = $props();

  const b = $derived(run.b!);
  const pips = $derived(Math.max(b.rules.moves, moves));
  const itemSlots = $derived(Array.from({ length: run.itemSlots }, (_, i) => i));
  const confirmLabel = $derived(mode === 'toss' ? 'Confirmer' : 'Utiliser');
</script>

<div class="bottom">
  <div class="pips" data-tuto="pips" aria-label="Cueillettes restantes : {moves}">
    <span class="cap">Cueillettes</span>
    {#each Array.from({ length: pips }, (_, i) => i) as i (i)}<i class="pip" class:used={i >= moves}></i>{/each}
  </div>
  <div class="bar">
    {#if mode === 'play'}
      <div class="grow" data-tuto="toss">
        <Button variant="secondary" full disabled={disabled || b.tossesLeft <= 0} onclick={onToss}>
          Balancer <span class="cnt num" class:zero={b.tossesLeft <= 0}>{b.tossesLeft}</span>
        </Button>
      </div>
    {:else}
      <div class="grow confirm" data-tuto="toss">
        <Button variant="primary" full disabled={selCount === 0} onclick={onConfirm}>{confirmLabel} ({selCount}/{selMax})</Button>
        <Button variant="ghost" label="Annuler" onclick={onCancel}>✕</Button>
      </div>
    {/if}
    <div class="items">
      {#each itemSlots as i (i)}
        {@const id = run.items[i]}
        <button class="slot" class:empty={!id} aria-label={id ? itemDef(id).name : 'Emplacement vide'} disabled={!id || disabled || mode !== 'play'} onclick={() => onItem(i)}>
          {#if id}<Art name={itemDef(id).art} size={34} />{/if}
        </button>
      {/each}
      <button class="slot verger" aria-label="Verger" disabled={disabled} onclick={onVerger}><Art name="basket" size={34} /></button>
    </div>
  </div>
</div>

<style>
  .bottom { padding: 2px 10px calc(8px + var(--safe-bottom)); display: flex; flex-direction: column; gap: 6px; }
  .pips { height: 22px; display: flex; align-items: center; justify-content: center; gap: 7px; }
  .cap { font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-faint); margin-right: 4px; }
  .pip { width: 17px; height: 17px; border-radius: 0 100% 0 100%; background: linear-gradient(135deg, #8cf0a8, var(--leaf)); box-shadow: 0 2px 0 #1c7a3e; transform: rotate(-6deg); transition: transform 0.25s var(--ease-back), background 0.2s, opacity 0.2s; }
  .pip.used { background: transparent; box-shadow: inset 0 0 0 2px var(--ink-faint); transform: rotate(-6deg) scale(0.8); opacity: 0.7; }
  .bar { display: flex; align-items: center; gap: 8px; }
  .grow { flex: 1; min-width: 0; display: flex; gap: 8px; }
  .confirm :global(.btn:first-child) { flex: 1; }
  .cnt { display: inline-grid; place-items: center; min-width: 26px; height: 26px; padding: 0 6px; border-radius: 13px; background: rgba(0, 0, 0, 0.35); font-size: 16px; color: var(--gold); }
  .cnt.zero { color: var(--ink-faint); }
  .items { display: flex; gap: 6px; }
  .slot { width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; background: linear-gradient(180deg, #24523a, #183a29); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 4px 0 rgba(0, 0, 0, 0.3); }
  .slot:not(:disabled):active { transform: translateY(3px); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 1px 0 rgba(0, 0, 0, 0.3); }
  .slot.empty { background: transparent; box-shadow: inset 0 0 0 2px rgba(255, 244, 214, 0.1); border: 0; }
  .slot:disabled { opacity: 0.55; }
  .verger { background: linear-gradient(180deg, #5a3d1c, #3d2810); }
</style>
