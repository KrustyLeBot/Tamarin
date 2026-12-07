<script lang="ts">
  import { onMount } from 'svelte';
  import { audio } from '../../audio';
  import { LEVEL_TILE_PULPE, LEVEL_ZESTE, kindDef } from '../../core';
  import { reducedMotion } from '../feedback';
  import Art from './Art.svelte';

  let { kind, level, onend }: { kind: string; level: number; onend: () => void } = $props();
  const def = $derived(kindDef(kind));
  const title = $derived(`${def.plural[0].toUpperCase()}${def.plural.slice(1)} niveau ${level}`);
  let root: HTMLElement;
  let rays: HTMLElement;

  onMount(() => {
    audio.sfx('levelUp');
    if (!reducedMotion()) {
      root.animate(
        [
          { transform: 'translate(-50%, 30px) scale(0.5)', opacity: 0 },
          { transform: 'translate(-50%, 0) scale(1.12)', opacity: 1, offset: 0.25 },
          { transform: 'translate(-50%, 0) scale(1)', opacity: 1, offset: 0.35 },
          { transform: 'translate(-50%, 0) scale(1)', opacity: 1, offset: 0.82 },
          { transform: 'translate(-50%, -26px) scale(0.96)', opacity: 0 },
        ],
        { duration: 2200, easing: 'ease-out', fill: 'forwards' },
      );
      rays.animate([{ transform: 'rotate(0deg) scale(0.4)', opacity: 0.9 }, { transform: 'rotate(60deg) scale(1.3)', opacity: 0 }], { duration: 1300, easing: 'ease-out', fill: 'forwards' });
    }
    const t = setTimeout(onend, 2200);
    return () => clearTimeout(t);
  });
</script>

<div bind:this={root} class="banner" role="status" style="--kc:{def.color}">
  <span bind:this={rays} class="rays"></span>
  <Art name={def.art} size={48} />
  <div class="txt">
    <b>{title}</b>
    <span>+{LEVEL_TILE_PULPE} Pulpe par fruit · +{LEVEL_ZESTE} Zeste</span>
  </div>
  <span class="up">▲</span>
</div>

<style>
  .banner {
    position: fixed; left: 50%; top: calc(var(--safe-top) + 92px); z-index: 85; display: flex; align-items: center; gap: 10px; padding: 8px 18px 8px 12px; border-radius: 24px;
    background: linear-gradient(180deg, #2d6b49, #174029); box-shadow: inset 0 0 0 2.5px var(--gold), 0 0 28px rgba(255, 201, 74, 0.5), 0 8px 0 rgba(0, 0, 0, 0.3);
    pointer-events: none; opacity: 0; transform: translate(-50%, 0); white-space: nowrap;
  }
  .rays { position: absolute; inset: -30px -20px; border-radius: 50%; background: conic-gradient(from 0deg, transparent 0 12deg, rgba(255, 224, 138, 0.5) 12deg 24deg, transparent 24deg 48deg, rgba(255, 224, 138, 0.5) 48deg 60deg, transparent 60deg 90deg, rgba(255, 224, 138, 0.5) 90deg 102deg, transparent 102deg 150deg, rgba(255, 224, 138, 0.5) 150deg 162deg, transparent 162deg 210deg, rgba(255, 224, 138, 0.5) 210deg 222deg, transparent 222deg 360deg); mask-image: radial-gradient(circle, transparent 38%, #000 60%, transparent 72%); z-index: -1; }
  .txt { display: flex; flex-direction: column; line-height: 1.05; }
  b { font-family: var(--font-display); font-weight: 400; font-size: 21px; color: var(--gold); text-shadow: 0 2px 0 rgba(0, 0, 0, 0.4); }
  .txt span { font-size: 12.5px; font-weight: 700; color: var(--ink-dim); }
  .up { color: var(--leaf); font-size: 22px; animation: hop 0.5s ease-in-out infinite alternate; }
  @keyframes hop { to { transform: translateY(-5px); } }
</style>
