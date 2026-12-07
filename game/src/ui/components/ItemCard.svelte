<script lang="ts">
  import { itemDef } from '../../core';
  import Art from './Art.svelte';

  let {
    item, size = 'l', price, affordable = true, width, artSize, onclick,
  }: {
    item: string; size?: 'l' | 'chip'; price?: number; affordable?: boolean; width?: number; artSize?: number; onclick?: (e: MouseEvent) => void;
  } = $props();

  const def = $derived(itemDef(item));
  const FAMILY = { engrais: 'Engrais', greffe: 'Greffe', ruse: 'Ruse' } as const;
  let root: HTMLElement;
  export function el(): HTMLElement { return root; }
</script>

<button bind:this={root} class="pouch {size} f-{def.family}" style={width ? `width:${width}px` : undefined} {onclick} aria-label={def.name}>
  {#if size === 'l'}
    <span class="twine"></span>
    <span class="fam">{FAMILY[def.family]}</span>
    <span class="art"><Art name={def.art} size={artSize ?? 64} /></span>
    <span class="tag">{def.name}</span>
    {#if price !== undefined}<span class="price num" class:poor={!affordable}><Art name="chestnut" size={16} />{price}</span>{/if}
  {:else}
    <span class="art"><Art name={def.art} size={artSize ?? 34} /></span>
    <span class="tag">{def.name}</span>
  {/if}
</button>

<style>
  .pouch { --fc: #7bd88f; position: relative; display: flex; flex-direction: column; align-items: center; color: var(--ink); }
  .f-greffe { --fc: #f0b25a; }
  .f-ruse { --fc: #c79bff; }
  .l {
    width: 112px; padding: 16px 6px 14px; gap: 6px; border-radius: 18px 18px 26px 26px;
    background: linear-gradient(180deg, #6a4d2b 0%, #4a3320 100%);
    box-shadow: inset 0 0 0 2px rgba(255, 226, 160, 0.16), inset 0 -10px 18px rgba(0, 0, 0, 0.25), 0 4px 0 rgba(0, 0, 0, 0.35);
  }
  .l::before { content: ''; position: absolute; inset: 5px; border-radius: 14px 14px 22px 22px; border: 2px dashed rgba(255, 232, 180, 0.28); pointer-events: none; }
  .twine { position: absolute; top: -7px; left: 50%; width: 30px; height: 12px; transform: translateX(-50%); border-radius: 8px 8px 3px 3px; background: linear-gradient(180deg, #e8d6a2, #b99b58); box-shadow: 0 2px 0 rgba(0, 0, 0, 0.3); }
  .fam { position: absolute; top: -9px; right: 8px; padding: 1px 8px; border-radius: 9px; background: var(--fc); color: #10281a; font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; box-shadow: 0 2px 0 rgba(0, 0, 0, 0.3); }
  .art { position: relative; margin-top: 4px; filter: drop-shadow(0 3px 2px rgba(0, 0, 0, 0.4)); }
  .l .tag { position: relative; width: calc(100% - 8px); padding: 4px 4px 3px; border-radius: 6px; background: #f0e4c4; color: #3a2a12; text-align: center; font-family: var(--font-display); font-size: 15px; line-height: 1.05; transform: rotate(-1.5deg); box-shadow: 0 2px 0 rgba(0, 0, 0, 0.3); }
  .l .price { position: absolute; bottom: -12px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 3px; padding: 2px 10px 2px 6px; border-radius: 12px; background: #1a1305; border: 2px solid var(--gold-deep); color: var(--gold); font-size: 16px; }
  .price.poor { color: var(--danger); border-color: #8a2a36; background: #240a0e; }
  .chip { flex-direction: row; gap: 8px; width: 100%; min-height: 52px; padding: 6px 10px 6px 8px; border-radius: 14px; text-align: left; background: linear-gradient(180deg, #5d4326, #422d1a); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--fc) 45%, transparent), 0 4px 0 rgba(0, 0, 0, 0.3); }
  .chip .tag { font-weight: 800; font-size: 13.5px; line-height: 1.08; }
</style>
