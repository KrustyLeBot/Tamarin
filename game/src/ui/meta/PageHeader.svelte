<script lang="ts">
  import { audio } from '../../audio';
  import { game } from '../../state/game.svelte';

  let { title, sub = '' }: { title: string; sub?: string } = $props();
</script>

<div class="hd">
  <button class="back" aria-label="Retour" onclick={() => { audio.sfx('click'); game.homeScreen = 'home'; }}>
    <svg viewBox="0 0 24 24" width="24" height="24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
  </button>
  <h2>{title}</h2>
  <span class="sub num">{sub}</span>
</div>

<style>
  .hd { height: 56px; flex: none; display: grid; grid-template-columns: 56px 1fr 56px; align-items: center; padding: 0 10px; }
  h2 { margin: 0; text-align: center; font-family: var(--font-display); font-weight: 400; font-size: 24px; text-shadow: 0 2px 0 rgba(0, 0, 0, 0.4); }
  .back { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; background: rgba(255, 244, 214, 0.07); box-shadow: 0 3px 0 rgba(0, 0, 0, 0.25); }
  .back:active { transform: translateY(2px); box-shadow: 0 1px 0 rgba(0, 0, 0, 0.25); }
  .sub { text-align: right; font-size: 15px; color: var(--ink-dim); padding-right: 6px; white-space: nowrap; }
</style>
