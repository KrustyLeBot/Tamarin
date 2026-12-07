<script lang="ts">
  import { fly } from 'svelte/transition';
  import { game } from '../../state/game.svelte';
</script>

<div class="toasts" aria-live="polite">
  {#each game.toasts as t (t.id)}
    <div class="toast" in:fly|global={{ y: -24, duration: 200 }} out:fly|global={{ y: -16, duration: 200 }}>{t.text}</div>
  {/each}
</div>

<style>
  .toasts { position: fixed; top: calc(var(--safe-top) + 58px); left: 0; right: 0; z-index: 90; display: flex; flex-direction: column; align-items: center; gap: 8px; pointer-events: none; }
  .toast {
    max-width: 86%; padding: 10px 18px; border-radius: 16px; background: rgba(12, 30, 21, 0.96); border: 1px solid var(--panel-line);
    box-shadow: 0 4px 0 rgba(0, 0, 0, 0.3), 0 10px 24px rgba(0, 0, 0, 0.4); font-weight: 700; font-size: 15px; text-align: center;
  }
</style>
