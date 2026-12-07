<script lang="ts">
  import { cubicOut } from 'svelte/easing';
  import { fruitPulpe, kindDef, modDef, ripenOf, type RunState, type Tile } from '../../core';
  import { reducedMotion } from '../feedback';

  interface Props {
    run: RunState;
    /** The cards shown (the sequencer patches them while a day replays). */
    tiles: Tile[];
    selected: number | null;
    /** Several cards picked for an item. */
    picks?: number[];
    disabled?: boolean;
    /** Cards leave without a flourish (the fruit flies off on its own). */
    quiet?: boolean;
    ontap: (index: number) => void;
  }
  let { run, tiles, selected, picks = [], disabled = false, quiet = false, ontap }: Props = $props();

  const els = new Map<number, HTMLElement>();
  const base = import.meta.env.BASE_URL;

  export function cardRect(id: number): DOMRect | null {
    return els.get(id)?.getBoundingClientRect() ?? null;
  }

  function reg(el: HTMLElement, id: number) {
    els.set(id, el);
    return () => {
      if (els.get(id) === el) els.delete(id);
    };
  }

  function enter(_node: Element, p: { delay: number }) {
    if (reducedMotion()) return { duration: 0 };
    return { delay: p.delay, duration: 320, easing: cubicOut, css: (t: number, u: number) => `transform: translateY(${u * 70}px) rotate(${u * 8}deg) scale(${0.8 + t * 0.2}); opacity: ${Math.min(1, t * 2)}` };
  }
  function leave(_node: Element) {
    if (quiet || reducedMotion()) return { duration: 0 };
    return { duration: 300, easing: cubicOut, css: (t: number, u: number) => `transform: translate(${u * 90}px, ${-u * 120}px) rotate(${u * 40}deg) scale(${1 - u * 0.5}); opacity: ${t}` };
  }

  function ripeText(tile: Tile): string {
    const w = ripenOf(run, tile);
    return w === 0 ? 'mûr' : `mûr dans ${w} j`;
  }
</script>

<div class="hand" data-tuto="hand">
  {#each tiles as t, i (t.id)}
    {@const k = kindDef(t.kind)}
    {@const m = t.mod ? modDef(t.mod) : null}
    {@const w = ripenOf(run, t)}
    <button
      class="card"
      data-hand={i}
      data-kind={t.kind}
      class:sel={selected === i || picks.includes(i)}
      class:dim={selected !== null && selected !== i}
      style="--kc:{k.color}"
      {disabled}
      aria-label="{k.name}, {ripeText(t)}, {fruitPulpe(run, t)} Pulpe"
      aria-pressed={selected === i}
      onclick={() => ontap(i)}
      {@attach (el) => reg(el, t.id)}
      in:enter={{ delay: i * 70 }}
      out:leave
    >
      <span class="art"><img src="{base}art/{k.art}.png" alt="" draggable="false" /></span>
      {#if m}<img class="mod" src="{base}art/{m.art}.png" alt="" draggable="false" />{/if}
      <span class="name">{k.name}</span>
      <span class="ripe" class:now={w === 0}>{ripeText(t)}</span>
      <span class="pulpe num">{fruitPulpe(run, t)}<small>Pulpe</small></span>
    </button>
  {/each}
</div>

<style>
  .hand { display: flex; justify-content: center; gap: 8px; padding: 0 10px; min-height: 98px; }
  .card { position: relative; flex: 1 1 0; max-width: 118px; min-width: 0; height: 98px; padding: 3px 4px 4px; border-radius: 18px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; background: linear-gradient(180deg, color-mix(in srgb, var(--kc) 24%, #14301f), color-mix(in srgb, var(--kc) 10%, #0d2217)); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--kc) 45%, transparent), 0 5px 0 rgba(0, 0, 0, 0.32); transition: transform 0.18s var(--ease-back), box-shadow 0.18s, opacity 0.18s; line-height: 1.05; }
  .card.sel { transform: translateY(-9px) scale(1.04); box-shadow: inset 0 0 0 3px var(--gold), 0 0 16px rgba(255, 201, 74, 0.5), 0 10px 0 rgba(0, 0, 0, 0.25); }
  .card.dim { opacity: 0.72; }
  .card:disabled { cursor: default; }
  .art { display: grid; place-items: center; width: 50px; height: 44px; }
  .art img { width: 44px; height: 44px; object-fit: contain; filter: drop-shadow(0 3px 2px rgba(0, 0, 0, 0.45)); }
  .mod { position: absolute; right: 3px; top: 3px; width: 26px; height: 26px; padding: 3px; border-radius: 50%; background: #0a1a12; box-shadow: 0 0 0 1.5px rgba(255, 244, 214, 0.5); object-fit: contain; }
  .name { font-weight: 800; font-size: 13px; text-transform: capitalize; }
  .ripe { font-size: 11.5px; font-weight: 800; color: var(--ink-dim); white-space: nowrap; }
  .ripe.now { color: var(--gold); }
  .pulpe { font-size: 16px; color: var(--pulpe); display: flex; align-items: baseline; gap: 3px; }
  .pulpe small { font-family: var(--font); font-size: 9.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.75; }
</style>
