<script lang="ts">
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { audio, type Music } from '../audio';
  import { REG } from '../core';
  import { game } from '../state/game.svelte';
  import Backdrop from './components/Backdrop.svelte';
  import Toast from './components/Toast.svelte';
  import { closeTopModal } from './modals';
  import Branch from './screens/Branch.svelte';
  import End from './screens/End.svelte';
  import Achievements from './screens/Achievements.svelte';
  import Collection from './screens/Collection.svelte';
  import Home from './screens/Home.svelte';
  import Settings from './screens/Settings.svelte';
  import Start from './screens/Start.svelte';
  import { update } from '../state/update.svelte';
  import AchievementBanner from './meta/AchievementBanner.svelte';
  import Modal from './components/Modal.svelte';
  import Button from './components/Button.svelte';
  import UpdateBanner from './meta/UpdateBanner.svelte';
  import Map from './screens/Map.svelte';
  import Reward from './screens/Reward.svelte';
  import Shop from './screens/Shop.svelte';
  import PauseSheet from './hud/PauseSheet.svelte';

  const route = $derived(game.route);

  onMount(() => {
    game.init();
    update.start();
    for (const k of [...REG.kinds.values(), ...REG.mods.values()]) new Image().src = `${import.meta.env.BASE_URL}art/${k.art}.png`;
    new Image().src = `${import.meta.env.BASE_URL}art/chestnut.png`;

    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock, { once: true, capture: true });
    window.__tamarinBack = () => {
      if (closeTopModal()) return true;
      const r = game.route;
      if (r === 'home') {
        if (game.homeScreen === 'home') return false;
        game.homeScreen = 'home';
        return true;
      }
      if (r === 'end') game.clearRun();
      else game.pauseOpen = true;
      return true;
    };
    window.__tamarinPause = () => audio.pause();
    window.__tamarinResume = () => {
      audio.resume();
      update.resume();
    };
    return () => window.removeEventListener('pointerdown', unlock, { capture: true });
  });

  $effect(() => {
    const run = game.view;
    let track: Music = 'menu';
    if (route === 'branch') track = run?.b?.boss ? 'boss' : 'run';
    else if (route === 'shop') track = 'shop';
    else if (route === 'map' || route === 'reward' || route === 'end') track = 'run';
    audio.setMusic(track);
  });
</script>

<div class="app">
  <Backdrop />
  {#key route}
    <div class="screen" in:fade={{ duration: 180 }} out:fade={{ duration: 120 }}>
      {#if route === 'home'}
        {#if game.homeScreen === 'start'}<Start />
        {:else if game.homeScreen === 'collection'}<Collection />
        {:else if game.homeScreen === 'achievements'}<Achievements />
        {:else if game.homeScreen === 'settings'}<Settings />
        {:else}<Home />{/if}
      {:else if route === 'map'}<Map />
      {:else if route === 'branch'}<Branch />
      {:else if route === 'reward'}<Reward />
      {:else if route === 'shop'}<Shop />
      {:else}<End />{/if}
    </div>
  {/key}
  {#if route === 'map' || route === 'shop'}<div class="strip"><UpdateBanner variant="strip" /></div>{/if}
  {#if game.pauseOpen && route !== 'home'}<PauseSheet />{/if}
  {#if game.notice}
    <Modal title="Profil illisible" dismissible={false} onclose={() => (game.notice = null)}>
      <div class="notice"><p>{game.notice}</p><Button full onclick={() => (game.notice = null)}>Compris</Button></div>
    </Modal>
  {/if}
  <AchievementBanner />
  <Toast />
</div>

<style>
  .app { position: fixed; inset: 0; overflow: hidden; }
  .screen { position: absolute; inset: 0; }
  .strip { position: fixed; z-index: 40; left: 10px; right: 10px; top: calc(var(--safe-top) + 58px); }
  .notice { display: flex; flex-direction: column; gap: 14px; padding-bottom: 6px; }
  .notice p { margin: 0; text-align: center; color: var(--ink-dim); font-size: 16px; line-height: 1.35; }
</style>
