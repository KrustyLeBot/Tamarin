<script lang="ts">
  import TroupePortrait from '../../ui/meta/TroupePortrait.svelte';
  import { cellAtPoint, hexPoints, layoutFor } from './geometry';
  import Nest from './Nest.svelte';
  import Trap from './Trap.svelte';
  import type { Burst, View } from './game.svelte';
  import type { Intent, Level } from './types';

  interface Props {
    level: Level;
    view: View;
    /** Where everyone heads next (arrows); null hides them. */
    intent: Intent | null;
    pending: number | null;
    hintCell: number | null;
    bursts: Burst[];
    /** Duration of a step, in ms. */
    ms: number;
    oncell: (cell: number) => void;
  }
  let { level, view, intent, pending, hintCell, bursts, ms, oncell }: Props = $props();

  const base = import.meta.env.BASE_URL;
  let availW = $state(0);
  let availH = $state(0);
  const L = $derived(layoutFor(level.radius, availW, availH));
  const ready = $derived(availW > 20 && availH > 20);
  let root = $state<HTMLElement>();

  const place = (cell: number) => `translate3d(${(L.pos[cell].x - L.cw / 2).toFixed(1)}px, ${(L.pos[cell].y - L.cw / 2).toFixed(1)}px, 0)`;

  function tap(e: MouseEvent): void {
    const r = root!.getBoundingClientRect();
    const cell = cellAtPoint(L, e.clientX - r.left, e.clientY - r.top);
    if (cell >= 0) oncell(cell);
  }

  /** A segment shortened at both ends so arrows start next to a token and stop before the target. */
  function seg(from: number, to: number, startGap: number, endGap: number) {
    const a = L.pos[from];
    const c = L.pos[to];
    const dx = c.x - a.x;
    const dy = c.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    return { x1: a.x + ux * startGap, y1: a.y + uy * startGap, x2: c.x - ux * endGap, y2: c.y - uy * endGap, ux, uy, d };
  }
  const head = (x: number, y: number, ux: number, uy: number, size: number): string => {
    const bx = x - ux * size;
    const by = y - uy * size;
    return `${x.toFixed(1)},${y.toFixed(1)} ${(bx - uy * size * 0.62).toFixed(1)},${(by + ux * size * 0.62).toFixed(1)} ${(bx + uy * size * 0.62).toFixed(1)},${(by - ux * size * 0.62).toFixed(1)}`;
  };

  interface Arrow { key: string; x1: number; y1: number; x2: number; y2: number; head: string; kind: 'move' | 'look' | 'hunt' }
  const arrows = $derived.by((): Arrow[] => {
    if (!ready || !intent) return [];
    const out: Arrow[] = [];
    const cw = L.cw;
    const from = view.tamarin;
    if (intent.tamarinTo !== from) {
      const s = seg(from, intent.tamarinTo, cw * 0.36, cw * 0.3);
      out.push({ key: `m${from}>${intent.tamarinTo}`, ...s, head: head(s.x2, s.y2, s.ux, s.uy, cw * 0.22), kind: 'move' });
    }
    const origin = intent.tamarinTo;
    if (intent.target !== origin && intent.target !== from) {
      const l = seg(origin === from ? from : origin, intent.target, cw * 0.34, cw * 0.4);
      if (l.d > cw * 0.9) out.push({ key: `l${origin}>${intent.target}`, ...l, head: '', kind: 'look' });
    }
    view.hunters.forEach((h, i) => {
      const to = intent.huntersTo[i];
      if (to === undefined || to === h) return;
      const s = seg(h, to, cw * 0.36, cw * 0.3);
      out.push({ key: `h${i}:${h}>${to}`, ...s, head: head(s.x2, s.y2, s.ux, s.uy, cw * 0.22), kind: 'hunt' });
    });
    return out;
  });
</script>

<div class="wrap" bind:clientWidth={availW} bind:clientHeight={availH}>
  {#if ready}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div bind:this={root} class="clearing" style="width:{L.w}px;height:{L.h}px;--cw:{L.cw}px;--ms:{ms}ms" onclick={tap}>
      <svg class="cells" width={L.w} height={L.h} aria-hidden="true">
        {#each L.pos as c, i (i)}
          <polygon
            class="hc t{(i * 7) % 3}"
            class:rock={level.rocks.includes(i)}
            class:trap={level.traps.includes(i)}
            class:nest={level.nest === i}
            class:chosen={pending === i}
            class:hint={hintCell === i}
            points={hexPoints(c.x, c.y, L.s * 0.9)}
            stroke-width={L.s * 0.16}
          />
        {/each}
      </svg>

      {#if intent}<span class="target" style="transform:{place(intent.target)}"></span>{/if}

      <span class="deco nestw" style="transform:{place(level.nest)}"><Nest /></span>
      {#each level.traps as t (t)}<span class="deco" style="transform:{place(t)}"><Trap /></span>{/each}
      {#each level.rocks as r (r)}
        <img class="deco rockimg" src="{base}art/rock.png" alt="" draggable="false" style="transform:{place(r)}" />
      {/each}

      {#each view.fruits as f (f)}
        <div class="fruit" style="transform:{place(f)}"><img src="{base}art/banana.png" alt="" draggable="false" /></div>
      {/each}
      {#if pending !== null}
        <div class="fruit ghost" style="transform:{place(pending)}"><img src="{base}art/banana.png" alt="" draggable="false" /></div>
      {/if}

      {#each bursts as b (b.id)}
        <span class="burst" style="transform:{place(b.cell)}">
          {#each [0, 1, 2, 3, 4, 5] as k (k)}<i style="--a:{k * 60 + 20}deg"></i>{/each}
        </span>
      {/each}

      {#each view.hunters as h, i (i)}
        <div class="tok hunter" class:lunge={view.mood === 'caught'} style="transform:{place(h)}">
          <div class="hin"><img src="{base}art/leopard.png" alt="" draggable="false" /></div>
        </div>
      {/each}

      <div class="tok tam {view.mood}" style="transform:{place(view.tamarin)}">
        {#key view.hop}
          <div class="tin" class:hopping={view.hop > 0 && view.mood === 'idle'}>
            <TroupePortrait art="troupe_empereur" size={Math.round(L.cw * 0.86)} />
          </div>
        {/key}
        {#if view.mood === 'trapped' || view.mood === 'caught'}<img class="mood" src="{base}art/dizzy.png" alt="" draggable="false" />{/if}
        {#if view.mood === 'won'}<img class="mood" src="{base}art/sparkles.png" alt="" draggable="false" />{/if}
      </div>

      <svg class="arrows" width={L.w} height={L.h} aria-hidden="true">
        {#each arrows as a (a.key)}
          <g class="arr {a.kind}">
            {#if a.kind === 'look'}
              <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} class="dots" stroke-width={L.s * 0.13} />
            {:else}
              <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} class="under" stroke-width={L.s * 0.3} />
              <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} class="line" stroke-width={L.s * 0.16} />
              <polygon points={a.head} class="tip" />
            {/if}
          </g>
        {/each}
      </svg>
    </div>
  {/if}
</div>

<style>
  .wrap { width: 100%; height: 100%; display: grid; place-items: center; min-height: 0; }
  .clearing { position: relative; }
  .cells, .arrows { position: absolute; left: 0; top: 0; pointer-events: none; overflow: visible; }
  .hc { fill: rgba(33, 78, 54, 0.62); stroke: rgba(33, 78, 54, 0.62); stroke-linejoin: round; transition: fill 0.15s, stroke 0.15s; }
  .hc.t1 { fill: rgba(27, 68, 46, 0.62); stroke: rgba(27, 68, 46, 0.62); }
  .hc.t2 { fill: rgba(38, 86, 59, 0.62); stroke: rgba(38, 86, 59, 0.62); }
  .hc.rock { fill: rgba(10, 26, 18, 0.7); stroke: rgba(10, 26, 18, 0.7); }
  .hc.trap { fill: rgba(94, 14, 28, 0.6); stroke: rgba(94, 14, 28, 0.6); }
  .hc.nest { fill: rgba(255, 201, 74, 0.2); stroke: rgba(255, 201, 74, 0.5); }
  .hc.chosen { fill: rgba(255, 201, 74, 0.28); stroke: var(--gold); }
  .hc.hint { animation: hintp 0.9s ease-in-out infinite alternate; }
  @keyframes hintp { from { fill: rgba(94, 224, 138, 0.15); stroke: rgba(94, 224, 138, 0.4); } to { fill: rgba(94, 224, 138, 0.5); stroke: #5ee08a; } }

  .deco, .fruit, .tok, .burst, .target { position: absolute; left: 0; top: 0; width: var(--cw); height: var(--cw); pointer-events: none; }
  .rockimg { object-fit: contain; padding: calc(var(--cw) * 0.12); filter: drop-shadow(0 3px 2px rgba(0, 0, 0, 0.5)); }
  .target { border-radius: 50%; border: 2.5px dashed rgba(255, 224, 138, 0.85); margin: calc(var(--cw) * 0.03); width: calc(var(--cw) * 0.94); height: calc(var(--cw) * 0.94); animation: targetp 1.3s ease-in-out infinite alternate; }
  @keyframes targetp { from { opacity: 0.45; scale: 0.92; } to { opacity: 1; scale: 1.05; } }

  .fruit img { position: absolute; inset: 9%; width: 82%; height: 82%; object-fit: contain; filter: drop-shadow(0 3px 2px rgba(0, 0, 0, 0.5)); animation: drop 0.34s var(--ease-out); }
  @keyframes drop { 0% { transform: translateY(-34px) scale(1.4); opacity: 0.2; } 70% { transform: translateY(2px) scale(0.92); opacity: 1; } 100% { transform: none; } }
  .fruit.ghost { opacity: 0.7; }
  .fruit.ghost img { animation: ghostp 0.8s ease-in-out infinite alternate; }
  @keyframes ghostp { from { transform: scale(0.92); } to { transform: scale(1.04); } }

  .tok { transition: transform var(--ms) cubic-bezier(0.45, 0, 0.35, 1); will-change: transform; }
  .tam { z-index: 3; }
  .hunter { z-index: 4; }
  .tin, .hin { position: absolute; inset: 7%; display: grid; place-items: center; }
  .tin :global(.tp) { width: 100%; height: 100%; box-shadow: 0 0 0 calc(var(--cw) * 0.06) var(--gold), 0 4px 0 rgba(0, 0, 0, 0.4); }
  .tin.hopping { animation: hop var(--ms) ease-out; }
  @keyframes hop {
    0% { transform: translateY(0) scale(1.12, 0.84); }
    45% { transform: translateY(calc(var(--cw) * -0.32)) scale(0.9, 1.16); }
    85% { transform: translateY(0) scale(1.14, 0.82); }
    100% { transform: none; }
  }
  .hin img { width: 100%; height: 100%; object-fit: contain; padding: 10%; border-radius: 50%; background: #3a1018; box-shadow: 0 0 0 calc(var(--cw) * 0.06) var(--danger), 0 0 14px rgba(255, 90, 106, 0.6); }
  .lunge .hin { animation: lunge 0.4s ease-out; }
  @keyframes lunge { 50% { transform: scale(1.22); } }
  .mood { position: absolute; right: -6%; top: -14%; width: 44%; height: 44%; object-fit: contain; animation: moodin 0.4s var(--ease-back); }
  @keyframes moodin { from { transform: scale(0.2); opacity: 0; } }
  .tam.trapped .tin, .tam.caught .tin { filter: saturate(0.5) brightness(0.85); animation: shake 0.5s ease-in-out; }
  @keyframes shake { 20%, 60% { transform: translateX(-3px) rotate(-5deg); } 40%, 80% { transform: translateX(3px) rotate(5deg); } }
  .tam.won .tin { animation: cheer 0.6s var(--ease-back) 2; }
  @keyframes cheer { 40% { transform: translateY(calc(var(--cw) * -0.22)) scale(0.94, 1.1); } }

  .burst i { position: absolute; left: 50%; top: 50%; width: 7px; height: 7px; margin: -3.5px; border-radius: 50%; background: var(--gold); animation: burst 0.5s ease-out forwards; }
  .burst i:nth-child(even) { background: #fff3c4; }
  @keyframes burst { to { transform: rotate(var(--a)) translateX(calc(var(--cw) * 0.5)); opacity: 0; } }

  .arr .under { stroke: rgba(0, 0, 0, 0.45); stroke-linecap: round; }
  .arr .line { stroke: var(--gold); stroke-linecap: round; }
  .arr .tip { fill: var(--gold); stroke: rgba(0, 0, 0, 0.45); stroke-width: 2.5; stroke-linejoin: round; paint-order: stroke; }
  .arr .dots { stroke: var(--gold); stroke-linecap: round; stroke-dasharray: 0.5 7; opacity: 0.85; }
  .arr.hunt .line { stroke: var(--danger); stroke-dasharray: 7 6; }
  .arr.hunt .tip { fill: var(--danger); }
  .arr { animation: arrin 0.22s ease-out; }
  @keyframes arrin { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .tin, .target, .fruit img { animation: none !important; } }
</style>
