<script lang="ts">
  import { game } from '../../state/game.svelte';
  import Button from '../components/Button.svelte';
  import Modal from '../components/Modal.svelte';

  let confirming = $state(false);
  const close = () => (game.pauseOpen = false);
</script>

<Modal title="Pause" onclose={close}>
  <div class="col">
    {#if !confirming}
      <Button size="l" full onclick={close}>Reprendre</Button>
      <Button variant="secondary" full onclick={() => { close(); game.goHome(); }}>Quitter vers le menu</Button>
      <Button variant="ghost" full onclick={() => (confirming = true)}>Abandonner l’expédition</Button>
    {:else}
      <p>Abandonner l’expédition ? Toute la progression de cette expédition sera perdue.</p>
      <Button variant="danger" full onclick={() => { close(); game.clearRun(); }}>Oui, abandonner</Button>
      <Button variant="secondary" full onclick={() => (confirming = false)}>Non, continuer</Button>
    {/if}
  </div>
</Modal>

<style>
  .col { display: flex; flex-direction: column; gap: 12px; padding-bottom: 6px; }
  p { margin: 0 0 4px; text-align: center; color: var(--ink-dim); font-size: 16px; }
</style>
