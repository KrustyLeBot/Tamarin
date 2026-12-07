<script lang="ts">
  import { audio } from '../../audio';
  import type { RunState } from '../../core';
  import TotemCard from '../components/TotemCard.svelte';
  import { buzz } from '../feedback';

  interface Props {
    run: RunState;
    badges: Record<number, string>;
    hidden: Record<number, boolean>;
    disabled: boolean;
    /** Totems silenced by a predator (uid → true), shown greyed with a mute badge. */
    muted?: Record<number, boolean>;
    onselect: (slot: number) => void;
    onmove: (from: number, to: number) => void;
  }
  let { run, badges, hidden, disabled, muted = {}, onselect, onmove }: Props = $props();

  const slots = $derived(Array.from({ length: Math.max(run.totemSlots, run.totems.length) }, (_, i) => i));
  const cards: Record<number, TotemCard | undefined> = {};
  let rowEl: HTMLElement;

  export function card(uid: number): TotemCard | undefined {
    return cards[uid];
  }

  const cellEls: Record<number, HTMLElement | undefined> = {};
  /** The slot rectangle itself (a bought totem flies to it). */
  export function cellEl(slot: number): HTMLElement | null {
    return cellEls[slot] ?? null;
  }
  export function rowRef(): HTMLElement { return rowEl; }

  let drag = $state<{ slot: number; dx: number; dy: number; over: number } | null>(null);
  let press: { slot: number; id: number; x0: number; y0: number; timer: number; moved: boolean; started: boolean } | null = null;

  function overSlot(x: number): number {
    const r = rowEl.getBoundingClientRect();
    const n = slots.length;
    return Math.max(0, Math.min(run.totems.length - 1, Math.floor(((x - r.left) / r.width) * n)));
  }

  function down(e: PointerEvent, slot: number): void {
    if (disabled || !run.totems[slot] || press) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    press = {
      slot, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, started: false,
      timer: window.setTimeout(() => {
        if (!press || press.moved) return;
        press.started = true;
        drag = { slot, dx: 0, dy: 0, over: slot };
        buzz('medium');
        audio.sfx('click');
      }, 320),
    };
  }

  function move(e: PointerEvent): void {
    if (!press || e.pointerId !== press.id) return;
    const dx = e.clientX - press.x0;
    const dy = e.clientY - press.y0;
    if (!press.started) {
      if (Math.hypot(dx, dy) > 10) {
        press.moved = true;
        clearTimeout(press.timer);
      }
      return;
    }
    drag = { slot: press.slot, dx, dy, over: overSlot(e.clientX) };
  }

  function up(e: PointerEvent): void {
    if (!press || e.pointerId !== press.id) return;
    clearTimeout(press.timer);
    const p = press;
    press = null;
    if (p.started && drag) {
      const to = drag.over;
      drag = null;
      if (to !== p.slot) onmove(p.slot, to);
    } else if (!p.moved) onselect(p.slot);
  }

  function cancel(e: PointerEvent): void {
    if (!press || e.pointerId !== press.id) return;
    clearTimeout(press.timer);
    press = null;
    drag = null;
  }
</script>

<div bind:this={rowEl} class="row" style="--n:{slots.length}" data-tuto="totems">
  {#each slots as i (i)}
    {@const inst = run.totems[i]}
    <div bind:this={() => cellEls[i], (el) => (cellEls[i] = el ?? undefined)} class="cell" class:target={drag && drag.over === i && drag.slot !== i}>
      {#if inst}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          class="holder"
          class:lifted={drag?.slot === i}
          style={drag?.slot === i ? `transform:translate3d(${drag.dx}px,${drag.dy}px,0) scale(1.12)` : ''}
          style:visibility={hidden[inst.uid] ? 'hidden' : 'visible'}
          onpointerdown={(e) => down(e, i)}
          onpointermove={move}
          onpointerup={up}
          onpointercancel={cancel}
        >
          <TotemCard bind:this={() => cards[inst.uid], (c) => (c ? (cards[inst.uid] = c) : delete cards[inst.uid])} {inst} {run} badge={badges[inst.uid]} muted={!!muted[inst.uid]} />
        </div>
      {/if}
    </div>
  {/each}
</div>

<style>
  .row { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 70px)); justify-content: center; gap: 6px; padding: 0 10px 9px; touch-action: none; }
  .cell { aspect-ratio: 4 / 5; border-radius: 14px; border: 2px dashed rgba(255, 244, 214, 0.07); transition: border-color 0.15s, background 0.15s; position: relative; }
  .cell.target { border-color: var(--gold); background: rgba(255, 201, 74, 0.1); }
  .holder { position: absolute; inset: -2px; touch-action: none; }
  .holder :global(.card) { pointer-events: none; }
  .lifted { z-index: 20; filter: drop-shadow(0 12px 10px rgba(0, 0, 0, 0.5)); transition: none; }
  @media (max-height: 790px) { .row { grid-template-columns: repeat(var(--n), minmax(0, 58px)); } }
</style>
