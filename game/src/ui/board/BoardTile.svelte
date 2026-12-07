<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { kindDef, modDef, type Tile } from '../../core';

  interface Props {
    tile: Tile;
    cell: number;
    cols: number;
    rows: number;
    linked: boolean;
    dim: boolean;
    selected: boolean;
    /** Rows above its cell the tile starts from (a fresh tile falls in); null = already there. */
    enter: number | null;
    delay: number;
    debug: boolean;
    /** The predator silences this kind (Toucan): shown greyed with a crossed badge. */
    muted?: boolean;
    reg: (id: number, el: HTMLElement, add: boolean) => void;
  }
  let { tile, cell, cols, rows, linked, dim, selected, enter, delay, debug, muted = false, reg }: Props = $props();

  const kind = $derived(kindDef(tile.kind));
  const mod = $derived(tile.mod ? modDef(tile.mod) : null);
  const pos = (c: number, up = 0) => `translate3d(${(c % cols) * 100}%, ${(Math.floor(c / cols) - up) * 100}%, 0)`;

  let root: HTMLElement;
  let inner: HTMLElement;
  let lastCell = untrack(() => cell);
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  onMount(() => {
    reg(tile.id, inner, true);
    if (enter) {
      root.animate(
        [{ transform: pos(cell, enter), opacity: 0 }, { transform: pos(cell, enter), opacity: 1, offset: 0.2 }, { transform: pos(cell) }],
        { duration: 300 + 45 * Math.min(enter, 6), delay, easing: 'cubic-bezier(0.34, 1.32, 0.64, 1)', fill: 'backwards' },
      );
    }
    return () => reg(tile.id, inner, false);
  });

  $effect(() => {
    const c = cell;
    if (c === lastCell) return;
    const from = lastCell;
    lastCell = c;
    const rowsMoved = Math.abs(Math.floor(c / cols) - Math.floor(from / cols));
    root.animate([{ transform: pos(from) }, { transform: pos(c) }], {
      duration: Math.min(480, 230 + 45 * rowsMoved),
      delay: (c % cols) * 14,
      easing: reduce ? 'ease-out' : 'cubic-bezier(0.34, 1.4, 0.64, 1)',
      fill: 'backwards',
    });
  });
</script>

<div
  bind:this={root}
  class="tile"
  style="width:{100 / cols}%;height:{100 / rows}%;transform:{pos(cell)}"
  data-cell={debug ? cell : undefined}
  data-kind={debug ? tile.kind : undefined}
>
  <div bind:this={inner} class="inner" class:linked class:dim class:muted>
    <div class="face" class:selected style="--kc:{kind.color}">
      <div class="plate {tile.mod ? `m-${tile.mod}` : ''}" class:locked={tile.locked} class:rotten={tile.rotten}></div>
      <img class="fruit" src="{import.meta.env.BASE_URL}art/{kind.art}.png" alt="" draggable="false" decoding="async" />
      {#if mod}<img class="mod" src="{import.meta.env.BASE_URL}art/{mod.art}.png" alt="" draggable="false" decoding="async" />{/if}
      {#if tile.bonus}<span class="bonus num">+{tile.bonus}</span>{/if}
      {#if muted}<span class="nope" aria-label="Sans effet"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#fff" stroke-width="3" /><path d="M5.6 5.6l12.8 12.8" stroke="#fff" stroke-width="3" stroke-linecap="round" /></svg></span>{/if}
      {#if tile.locked}
        <svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3h1.5A1.5 1.5 0 0 1 20 11.5v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19.5v-8A1.5 1.5 0 0 1 5.5 10Zm2.2 0h5.6V7a2.8 2.8 0 0 0-5.6 0Z" fill="#e9efe9" /></svg>
      {/if}
      {#if selected}<svg class="check" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#5ee08a" /><path d="M6.5 12.5l3.6 3.6 7.4-7.6" fill="none" stroke="#08341c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}
    </div>
  </div>
</div>

<style>
  .tile { position: absolute; left: 0; top: 0; pointer-events: none; padding: 2.2%; }
  .inner { position: relative; width: 100%; height: 100%; transition: transform 0.14s var(--ease-out), opacity 0.14s, filter 0.3s; }
  .linked { transform: translateY(-4%) scale(1.14); z-index: 5; }
  .linked .plate { box-shadow: 0 0 0 2px var(--kc), 0 0 18px 2px var(--kc), 0 6px 0 rgba(0, 0, 0, 0.3); filter: brightness(1.25); }
  .dim { opacity: 0.4; transform: scale(0.93); }
  .face { position: absolute; inset: 0; }
  .muted .fruit { filter: grayscale(0.85) brightness(0.7) drop-shadow(0 3px 2px rgba(0, 0, 0, 0.45)); }
  .nope { position: absolute; right: -3%; bottom: -3%; width: 34%; height: 34%; border-radius: 50%; background: #b3263a; display: grid; place-items: center; box-shadow: 0 2px 3px rgba(0, 0, 0, 0.5); }
  .nope svg { width: 78%; height: 78%; }
  .selected { animation: wobble 0.26s ease-in-out infinite alternate; }
  .selected .plate { box-shadow: inset 0 0 0 3px var(--leaf), 0 0 12px rgba(94, 224, 138, 0.55); }
  @keyframes wobble { from { transform: rotate(-4deg) scale(1.04); } to { transform: rotate(4deg) scale(1.04); } }

  .plate {
    position: absolute; inset: 0; border-radius: 28%; --kc: inherit;
    background:
      radial-gradient(circle at 32% 24%, color-mix(in srgb, var(--kc) 34%, transparent), transparent 62%),
      color-mix(in srgb, var(--kc) 17%, #0b1d14);
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--kc) 38%, transparent), 0 4px 0 rgba(0, 0, 0, 0.32);
    transition: box-shadow 0.14s, filter 0.14s;
  }
  .fruit { position: absolute; left: 11%; top: 8%; width: 78%; height: 78%; object-fit: contain; filter: drop-shadow(0 3px 2px rgba(0, 0, 0, 0.45)); }
  .mod { position: absolute; right: -4%; top: -4%; width: 38%; height: 38%; padding: 3px; border-radius: 50%; background: #0a1a12; box-shadow: 0 0 0 1.5px rgba(255, 244, 214, 0.5), 0 2px 3px rgba(0, 0, 0, 0.5); object-fit: contain; }
  .bonus { position: absolute; left: 6%; bottom: 4%; font-size: 11px; color: #8cf0a8; text-shadow: 0 1px 2px #000; }

  .m-dore { box-shadow: inset 0 0 0 2.5px #ffc94a, inset 0 0 14px rgba(255, 201, 74, 0.55), 0 0 10px rgba(255, 201, 74, 0.35), 0 4px 0 rgba(0, 0, 0, 0.32); }
  .m-givre { background: radial-gradient(circle at 30% 22%, rgba(255, 255, 255, 0.55), transparent 55%), color-mix(in srgb, #9fdcff 28%, #0b1d14); box-shadow: inset 0 0 0 2px #cdeeff, inset 0 0 16px rgba(205, 238, 255, 0.6), 0 4px 0 rgba(0, 0, 0, 0.32); }
  .m-juteux { box-shadow: inset 0 0 0 2px #4cc9ff, inset 0 -8px 14px rgba(76, 201, 255, 0.4), 0 4px 0 rgba(0, 0, 0, 0.32); }
  .m-epice { box-shadow: inset 0 0 0 2px #ff6a3c, inset 0 -8px 14px rgba(255, 90, 40, 0.4), 0 4px 0 rgba(0, 0, 0, 0.32); }
  .m-jumeau { box-shadow: inset 0 0 0 2px #f2e6ff, inset 0 0 0 5px color-mix(in srgb, var(--kc) 55%, transparent), 0 4px 0 rgba(0, 0, 0, 0.32); }
  .m-cameleon { background: conic-gradient(from 0deg, #ef4458, #f7d038, #7cc242, #4d8df6, #a66bf0, #ef4458); opacity: 0.55; box-shadow: 0 4px 0 rgba(0, 0, 0, 0.32); }
  .m-explosif { box-shadow: inset 0 0 0 2px #ff7a2a, inset 0 0 14px rgba(255, 90, 20, 0.55), 0 0 10px rgba(255, 120, 40, 0.4), 0 4px 0 rgba(0, 0, 0, 0.32); }
  .m-murissant { box-shadow: inset 0 0 0 2px #7bd88f, inset 0 -8px 14px rgba(94, 224, 138, 0.35), 0 4px 0 rgba(0, 0, 0, 0.32); }

  .locked {
    background:
      repeating-linear-gradient(45deg, rgba(235, 240, 235, 0.5) 0 1.2px, transparent 1.2px 9px),
      repeating-linear-gradient(-45deg, rgba(235, 240, 235, 0.5) 0 1.2px, transparent 1.2px 9px),
      #2a3a31;
    box-shadow: inset 0 0 0 2px rgba(235, 240, 235, 0.35), 0 4px 0 rgba(0, 0, 0, 0.32);
  }
  .face:has(.locked) .fruit { filter: grayscale(1) brightness(0.55) drop-shadow(0 2px 2px rgba(0, 0, 0, 0.5)); opacity: 0.8; }
  .lock { position: absolute; left: 50%; top: 50%; width: 36%; height: 36%; transform: translate(-50%, -50%); filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.6)); }
  .rotten { background: color-mix(in srgb, #5a3a1c 60%, #0b1d14); box-shadow: inset 0 0 0 2px #6b4524, 0 4px 0 rgba(0, 0, 0, 0.32); }
  .face:has(.rotten) .fruit { filter: saturate(0.2) sepia(1) brightness(0.55) drop-shadow(0 2px 2px rgba(0, 0, 0, 0.5)); }
  .check { position: absolute; right: -2%; top: -2%; width: 36%; height: 36%; filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.5)); }
</style>
