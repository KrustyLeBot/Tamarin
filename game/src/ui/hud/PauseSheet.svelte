<script lang="ts">
  import { game } from '../../state/game.svelte';
  import Button from '../components/Button.svelte';
  import Modal from '../components/Modal.svelte';
  import SettingsToggles from '../meta/SettingsToggles.svelte';
  import HowToPlay from '../tutorial/HowToPlay.svelte';

  let confirming = $state(false);
  let help = $state(false);
  const close = () => (game.pauseOpen = false);
  const daily = $derived(game.run?.mode === 'daily');
</script>

<Modal title="Pause" onclose={close}>
  <div class="col">
    {#if !confirming}
      <Button size="l" full onclick={close}>Reprendre</Button>
      <div class="opts"><SettingsToggles /></div>
      <Button variant="secondary" full onclick={() => (help = true)}>Comment jouer</Button>
      <Button variant="secondary" full onclick={() => { close(); game.goHome(); }}>Quitter vers le menu</Button>
      <Button variant="ghost" full onclick={() => (confirming = true)}>Abandonner l’expédition</Button>
    {:else}
      <p>Abandonner l’expédition ? Elle sera comptée comme perdue.{daily ? ' Le défi du jour sera perdu aussi : une seule tentative par jour.' : ''}</p>
      <Button variant="danger" full onclick={() => { close(); game.abandonRun(); }}>Oui, abandonner</Button>
      <Button variant="secondary" full onclick={() => (confirming = false)}>Non, continuer</Button>
    {/if}
  </div>
</Modal>
{#if help}<HowToPlay onclose={() => (help = false)} />{/if}

<style>
  .col { display: flex; flex-direction: column; gap: 12px; padding-bottom: 6px; }
  .opts { padding: 2px 6px; border-radius: 18px; background: rgba(0, 0, 0, 0.22); }
  p { margin: 0 0 4px; text-align: center; color: var(--ink-dim); font-size: 16px; line-height: 1.3; }
</style>
