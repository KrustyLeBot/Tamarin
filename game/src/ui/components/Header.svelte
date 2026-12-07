<script lang="ts">
  import { game } from '../../state/game.svelte';
  import Art from './Art.svelte';
  import Num from './Num.svelte';

  let { title, noix, menu = true }: { title: string; noix?: number; menu?: boolean } = $props();
</script>

<div class="hd">
  {#if menu}
    <button class="menu" aria-label="Menu" onclick={() => (game.pauseOpen = true)}>
      <svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" /></svg>
    </button>
  {:else}<span class="sp"></span>{/if}
  <h2>{title}</h2>
  {#if noix !== undefined}
    <div class="noix" data-noix><Art name="chestnut" size={26} /><Num class="n" value={noix} duration={350} /></div>
  {:else}<span class="sp"></span>{/if}
</div>

<style>
  .hd { height: 56px; display: flex; align-items: center; justify-content: space-between; padding: 0 10px; flex: none; }
  h2 { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 22px; text-shadow: 0 2px 0 rgba(0, 0, 0, 0.4); }
  .menu { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; background: rgba(255, 244, 214, 0.07); box-shadow: 0 3px 0 rgba(0, 0, 0, 0.25); }
  .sp { width: 44px; }
  .noix { min-width: 74px; height: 38px; padding: 0 12px 0 6px; border-radius: 19px; display: flex; align-items: center; justify-content: center; gap: 5px; background: rgba(0, 0, 0, 0.35); box-shadow: inset 0 0 0 1.5px rgba(255, 201, 74, 0.35); }
  .noix :global(.n) { font-size: 21px; color: var(--gold); }
</style>
