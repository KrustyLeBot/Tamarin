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
  import Home from './screens/Home.svelte';
  import Map from './screens/Map.svelte';
  import Reward from './screens/Reward.svelte';
  import Shop from './screens/Shop.svelte';
  import PauseSheet from './hud/PauseSheet.svelte';

  const route = $derived(game.route);

  onMount(() => {
    game.init();
    for (const k of [...REG.kinds.values(), ...REG.mods.values()]) new Image().src = `${import.meta.env.BASE_URL}art/${k.art}.png`;
    new Image().src = `${import.meta.env.BASE_URL}art/chestnut.png`;

    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock, { once: true, capture: true });
    window.__tamarinBack = () => {
      if (closeTopModal()) return true;
      const r = game.route;
      if (r === 'home') return false;
      if (r === 'end') game.clearRun();
      else game.pauseOpen = true;
      return true;
    };
    window.__tamarinPause = () => audio.pause();
    window.__tamarinResume = () => audio.resume();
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
      {#if route === 'home'}<Home />
      {:else if route === 'map'}<Map />
      {:else if route === 'branch'}<Branch />
      {:else if route === 'reward'}<Reward />
      {:else if route === 'shop'}<Shop />
      {:else}<End />{/if}
    </div>
  {/key}
  {#if game.pauseOpen && route !== 'home'}<PauseSheet />{/if}
  <Toast />
</div>

<style>
  .app { position: fixed; inset: 0; overflow: hidden; }
  .screen { position: absolute; inset: 0; }
</style>
