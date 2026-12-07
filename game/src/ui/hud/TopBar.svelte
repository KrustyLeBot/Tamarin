<script lang="ts">
  import Art from '../components/Art.svelte';
  import Num from '../components/Num.svelte';

  let { etage, branch, endless, noix, onmenu }: { etage: number; branch: number; endless: boolean; noix: number; onmenu: () => void } = $props();
  let noixEl: HTMLElement;
  export function noixTarget(): HTMLElement { return noixEl; }
  export function bumpNoix(): void {
    noixEl?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)' });
  }
</script>

<div class="top">
  <button class="menu" aria-label="Menu" onclick={onmenu}>
    <svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" /></svg>
  </button>
  <div class="where">Étage {etage}{endless ? ' ∞' : ''} · Branche {branch + 1}/3</div>
  <div bind:this={noixEl} class="noix"><Art name="chestnut" size={26} /><Num class="n" value={noix} duration={350} /></div>
</div>

<style>
  .top { height: 48px; display: flex; align-items: center; justify-content: space-between; padding: 0 10px; }
  .menu { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; color: var(--ink); background: rgba(255, 244, 214, 0.07); box-shadow: 0 3px 0 rgba(0, 0, 0, 0.25); }
  .menu:active { transform: translateY(2px); box-shadow: 0 1px 0 rgba(0, 0, 0, 0.25); }
  .where { font-family: var(--font-display); font-size: 18px; letter-spacing: 0.02em; text-shadow: 0 2px 0 rgba(0, 0, 0, 0.4); }
  .noix { min-width: 74px; height: 38px; padding: 0 12px 0 6px; border-radius: 19px; display: flex; align-items: center; justify-content: center; gap: 5px; background: rgba(0, 0, 0, 0.35); box-shadow: inset 0 0 0 1.5px rgba(255, 201, 74, 0.35); }
  .noix :global(.n) { font-size: 21px; color: var(--gold); }
</style>
