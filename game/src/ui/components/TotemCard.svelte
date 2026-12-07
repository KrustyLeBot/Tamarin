<script lang="ts">
  import type { RunState, TotemInst } from '../../core';
  import { totemDef } from '../../core';
  import Art from './Art.svelte';

  let {
    inst, run, size = 's', badge, muted = false, selected = false, price, onclick,
  }: {
    inst: TotemInst; run: RunState; size?: 's' | 'l'; badge?: string; muted?: boolean; selected?: boolean; price?: number; onclick?: (e: MouseEvent) => void;
  } = $props();

  const def = $derived(totemDef(inst.id));
  const live = $derived(badge ?? def.badge?.(inst, run) ?? '');
  const rarityLabel = { commun: 'Commun', peu_commun: 'Peu commun', rare: 'Rare', legendaire: 'Légendaire' } as const;
  let root: HTMLElement;

  /** Bumps the card when its totem triggers. */
  export function pulse(): void {
    root?.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.22) rotate(-3deg)', offset: 0.35 }, { transform: 'scale(0.96)', offset: 0.7 }, { transform: 'scale(1)' }],
      { duration: 360, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)' },
    );
  }
  export function el(): HTMLElement { return root; }
</script>

<button bind:this={root} class="card {size} r-{def.rarity}" class:muted class:selected {onclick} aria-label={def.name}>
  <span class="art"><Art name={def.art} size={size === 's' ? 40 : 76} /></span>
  {#if size === 'l'}
    <span class="name">{def.name}</span>
    <span class="rar">{rarityLabel[def.rarity]}</span>
  {/if}
  {#if live}<span class="badge num">{live}</span>{/if}
  {#if price !== undefined}<span class="price num"><Art name="chestnut" size={16} />{price}</span>{/if}
</button>

<style>
  .card {
    --rc: var(--r-commun);
    position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; aspect-ratio: 4 / 5;
    border-radius: 14px; background: linear-gradient(180deg, #24523a 0%, #153324 100%);
    box-shadow: inset 0 0 0 2.5px var(--rc), 0 4px 0 rgba(0, 0, 0, 0.35); transition: filter 0.2s;
  }
  .card::before { content: ''; position: absolute; inset: 3px; border-radius: 11px; background: radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--rc) 28%, transparent), transparent 70%); pointer-events: none; }
  .r-peu_commun { --rc: var(--r-peu-commun); }
  .r-rare { --rc: var(--r-rare); }
  .r-legendaire { --rc: var(--r-legendaire); box-shadow: inset 0 0 0 2.5px var(--rc), 0 0 16px rgba(255, 201, 74, 0.35), 0 4px 0 rgba(0, 0, 0, 0.35); }
  .art { position: relative; display: grid; place-items: center; filter: drop-shadow(0 3px 2px rgba(0, 0, 0, 0.4)); }
  .badge {
    position: absolute; bottom: -7px; left: 50%; transform: translateX(-50%); padding: 1px 7px; border-radius: 9px;
    background: #0a1a12; border: 1.5px solid var(--rc); font-size: 12px; color: var(--ink); white-space: nowrap;
  }
  .l { width: 132px; aspect-ratio: auto; padding: 14px 8px 16px; gap: 2px; border-radius: 20px; }
  .l::before { border-radius: 17px; }
  .l .name { position: relative; font-family: var(--font-display); font-size: 18px; text-align: center; line-height: 1.1; margin-top: 4px; }
  .l .rar { position: relative; font-size: 12px; font-weight: 700; color: var(--rc); }
  .l .badge { font-size: 14px; bottom: auto; top: -9px; }
  .price { position: absolute; bottom: -12px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 3px; padding: 2px 10px 2px 6px; border-radius: 12px; background: #1a1305; border: 2px solid var(--gold-deep); color: var(--gold); font-size: 16px; }
  .muted { filter: grayscale(1) brightness(0.6); }
  .selected { box-shadow: inset 0 0 0 3px var(--leaf), 0 0 14px rgba(94, 224, 138, 0.5), 0 4px 0 rgba(0, 0, 0, 0.35); }
</style>
