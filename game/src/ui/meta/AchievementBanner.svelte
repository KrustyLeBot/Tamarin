<script lang="ts">
  import { fly } from 'svelte/transition';
  import type { AchievementDef } from '../../meta/types';
  import { game } from '../../state/game.svelte';
  import Art from '../components/Art.svelte';
  import UnlockIcon from './UnlockIcon.svelte';
  import { unlocksOf } from './unlocks';

  const SHOW_MS = 3600;
  const MAX_LINES = 3;
  let current = $state.raw<AchievementDef | null>(null);
  let timer: ReturnType<typeof setTimeout>;
  function dismiss() {
    clearTimeout(timer);
    current = null;
  }

  // Banners wait while a branch replays its scoring: they must never cover it.
  $effect(() => {
    if (current || game.anim || game.banners.length === 0) return;
    current = game.shiftBanner();
    // Not an effect cleanup: setting `current` re-runs this effect at once.
    timer = setTimeout(dismiss, SHOW_MS);
  });

  const lines = $derived(current ? unlocksOf(current.id) : []);
</script>

{#if current}
  {#key current.id}
    <button class="ab" aria-live="polite" onclick={dismiss} in:fly|global={{ y: -120, duration: 380, opacity: 1 }} out:fly|global={{ y: -120, duration: 260, opacity: 1 }}>
      <span class="art"><Art name={current.art} size={52} /></span>
      <span class="txt">
        <small>Succès débloqué</small>
        <b>{current.name}</b>
        {#each lines.slice(0, MAX_LINES) as u (u.id)}<span class="new"><UnlockIcon {u} size={18} />Nouveau : {u.name}</span>{/each}
        {#if lines.length > MAX_LINES}<span class="new">… et {lines.length - MAX_LINES} autre{lines.length - MAX_LINES > 1 ? 's' : ''}</span>{/if}
      </span>
    </button>
  {/key}
{/if}

<style>
  .ab {
    position: fixed; z-index: 95; top: calc(var(--safe-top) + 8px); left: 50%; translate: -50% 0; width: min(calc(100% - 24px), 400px);
    display: flex; align-items: center; gap: 12px; padding: 10px 16px 10px 10px; text-align: left; border-radius: 22px;
    background: linear-gradient(180deg, #2b5c42, #17382a); box-shadow: inset 0 0 0 2.5px var(--gold), 0 0 26px rgba(255, 201, 74, 0.35), 0 6px 0 rgba(0, 0, 0, 0.35), 0 16px 30px rgba(0, 0, 0, 0.45);
  }
  .art { width: 64px; height: 64px; flex: none; display: grid; place-items: center; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #3a7a55, #153324); box-shadow: inset 0 0 0 2.5px rgba(255, 201, 74, 0.6); animation: pop 0.6s var(--ease-back) 0.15s backwards; }
  .txt { display: flex; flex-direction: column; min-width: 0; gap: 1px; }
  small { font-size: 12px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: var(--gold); }
  b { font-family: var(--font-display); font-weight: 400; font-size: 21px; line-height: 1.1; }
  .new { display: flex; align-items: center; gap: 5px; font-size: 14px; font-weight: 700; color: var(--leaf); line-height: 1.2; }
  @keyframes pop { from { transform: scale(0.3) rotate(-20deg); } }
</style>
