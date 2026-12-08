<script lang="ts">
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { audio, type Music } from '../audio';
  import { game } from '../state/game.svelte';
  import { update } from '../state/update.svelte';
  import Backdrop from './components/Backdrop.svelte';
  import Button from './components/Button.svelte';
  import Modal from './components/Modal.svelte';
  import Toast from './components/Toast.svelte';
  import { closeTopModal } from './modals';
  import Home from './screens/Home.svelte';
  import PlayShell from './screens/PlayShell.svelte';
  import PuzzlePage from './screens/PuzzlePage.svelte';
  import Settings from './screens/Settings.svelte';

  const screen = $derived(game.screen);

  onMount(() => {
    game.init();
    update.start();

    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock, { once: true, capture: true });
    window.__tamarinBack = () => {
      if (closeTopModal()) return true;
      const s = game.screen;
      if (s.name === 'home') return false;
      if (s.name === 'play') game.pauseOpen = true;
      else game.back();
      return true;
    };
    window.__tamarinPause = () => audio.pause();
    window.__tamarinResume = () => {
      audio.resume();
      update.resume();
      game.refreshDay();
    };
    return () => window.removeEventListener('pointerdown', unlock, { capture: true });
  });

  $effect(() => {
    const track: Music = screen.name === 'play' ? 'run' : 'menu';
    audio.setMusic(track);
  });
</script>

<div class="app">
  <Backdrop />
  {#key screen.name === 'play' ? 'play' : screen.name === 'puzzle' ? `puzzle-${screen.id}` : screen.name}
    <div class="screen" in:fade={{ duration: 180 }} out:fade={{ duration: 120 }}>
      {#if screen.name === 'home'}<Home />
      {:else if screen.name === 'settings'}<Settings />
      {:else if screen.name === 'puzzle'}<PuzzlePage id={screen.id} />
      {:else}<PlayShell session={screen.session} />{/if}
    </div>
  {/key}
  {#if game.notice}
    <Modal title="Profil illisible" dismissible={false} onclose={() => (game.notice = null)}>
      <div class="notice"><p>{game.notice}</p><Button full onclick={() => (game.notice = null)}>Compris</Button></div>
    </Modal>
  {/if}
  <Toast />
</div>

<style>
  .app { position: fixed; inset: 0; overflow: hidden; }
  .screen { position: absolute; inset: 0; }
  .notice { display: flex; flex-direction: column; gap: 14px; padding-bottom: 6px; }
  .notice p { margin: 0; text-align: center; color: var(--ink-dim); font-size: 16px; line-height: 1.35; }
</style>
