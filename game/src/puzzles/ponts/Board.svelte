<script lang="ts">
  import type { Puzzle } from './types';
  import type { Status } from './state';

  interface Hint { focus: number[]; edge: number; value: number }
  interface Props {
    puzzle: Puzzle;
    counts: number[];
    st: Status;
    hint: Hint | null;
    /** Edges flashed red after a refused bridge. */
    flash: number[];
    finishing: boolean;
    locked: boolean;
    ontoggle: (edge: number) => void;
  }
  let { puzzle, counts, st, hint, flash, finishing, locked, ontoggle }: Props = $props();

  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const R = 0.45;
  const PAD = 8;
  const GROUP_COLORS = ['#4cc9ff', '#ff8a3c', '#c77dff', '#5ee08a', '#ffc94a'];

  let boxW = $state(0);
  let boxH = $state(0);
  const pitch = $derived(Math.max(10, Math.floor(Math.min((boxW - 2 * PAD) / puzzle.w, (boxH - 2 * PAD) / puzzle.h) * 10) / 10));
  const cx = (i: number) => puzzle.islands[i].x + 0.5;
  const cy = (i: number) => puzzle.islands[i].y + 0.5;

  /** Edge leaving island i in each of the four directions, or -1. */
  const nbr = $derived.by(() => {
    const out = puzzle.islands.map(() => [-1, -1, -1, -1]);
    puzzle.edges.forEach((e, i) => {
      out[e.a][e.horizontal ? 0 : 2] = i;
      out[e.b][e.horizontal ? 1 : 3] = i;
    });
    return out;
  });
  const edgeBetween = (a: number, b: number) => puzzle.edges.findIndex((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a));
  const otherEnd = (e: number, i: number) => (puzzle.edges[e].a === i ? puzzle.edges[e].b : puzzle.edges[e].a);

  let svg: SVGSVGElement | undefined = $state();
  let selected = $state<number | null>(null);
  let preview = $state<number | null>(null);
  let drag: { island: number | null; x: number; y: number; moved: boolean; id: number } | null = null;

  const toUnits = (ev: PointerEvent) => {
    const r = svg!.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * puzzle.w, y: ((ev.clientY - r.top) / r.height) * puzzle.h };
  };
  const nearestIsland = (x: number, y: number): number | null => {
    let best: number | null = null;
    let bestD = 1.05;
    puzzle.islands.forEach((_, i) => {
      const d = Math.hypot(cx(i) - x, cy(i) - y);
      if (d < bestD) { best = i; bestD = d; }
    });
    return best;
  };
  const nearestBridge = (x: number, y: number): number | null => {
    let best: number | null = null;
    let bestD = 0.4;
    puzzle.edges.forEach((e, i) => {
      if (counts[i] === 0) return;
      const ax = cx(e.a), ay = cy(e.a), bx = cx(e.b), by = cy(e.b);
      const d = e.horizontal ? (x > ax && x < bx ? Math.abs(y - ay) : 9) : y > ay && y < by ? Math.abs(x - ax) : 9;
      if (d < bestD) { best = i; bestD = d; }
    });
    return best;
  };
  /** Edge of island i that a drag of (dx, dy) points at: the nearest axis that has a neighbour. */
  const dragEdge = (i: number, dx: number, dy: number): number | null => {
    const len = Math.hypot(dx, dy);
    if (len < 0.28) return null;
    let best: number | null = null;
    let bestDot = 0.45 * len;
    DIRS.forEach(([ux, uy], k) => {
      const e = nbr[i][k];
      const dot = dx * ux + dy * uy;
      if (e >= 0 && dot > bestDot) { best = e; bestDot = dot; }
    });
    return best;
  };

  function down(ev: PointerEvent) {
    if (locked || drag) return;
    const p = toUnits(ev);
    drag = { island: nearestIsland(p.x, p.y), x: p.x, y: p.y, moved: false, id: ev.pointerId };
    if (drag.island === null) {
      const b = nearestBridge(p.x, p.y);
      if (b !== null) { ontoggle(b); drag = null; return; }
    }
    svg!.setPointerCapture(ev.pointerId);
  }
  function move(ev: PointerEvent) {
    if (!drag || drag.island === null || ev.pointerId !== drag.id) return;
    const p = toUnits(ev);
    const e = dragEdge(drag.island, p.x - drag.x, p.y - drag.y);
    if (Math.hypot(p.x - drag.x, p.y - drag.y) > 0.28) drag.moved = true;
    preview = e;
  }
  function up(ev: PointerEvent) {
    if (!drag || ev.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    const e = preview;
    preview = null;
    if (d.island === null) { selected = null; return; }
    if (d.moved) {
      if (e !== null) { ontoggle(e); selected = null; }
      return;
    }
    if (selected === null || selected === d.island) selected = selected === d.island ? null : d.island;
    else {
      const between = edgeBetween(selected, d.island);
      if (between >= 0) ontoggle(between);
      else selected = d.island;
    }
  }
  function cancel() { drag = null; preview = null; }

  const lines = (e: number, c: number) => {
    const o = c === 2 ? 0.11 : 0;
    const E = puzzle.edges[e];
    const ax = cx(E.a), ay = cy(E.a), bx = cx(E.b), by = cy(E.b);
    return (c === 2 ? [-o, o] : [0]).map((s) => (E.horizontal ? { x1: ax, y1: ay + s, x2: bx, y2: by + s } : { x1: ax + s, y1: ay, x2: bx + s, y2: by }));
  };
  const dist = (i: number) => Math.hypot(cx(i) - puzzle.w / 2, cy(i) - puzzle.h / 2);
  const selNeighbours = $derived(selected === null ? [] : nbr[selected].filter((e) => e >= 0).map((e) => otherEnd(e, selected!)));
  const groupIds = $derived([...new Set(st.groups)]);
  const showGroups = $derived(st.allSatisfied && !st.connected);
</script>

<div class="stage" bind:clientWidth={boxW} bind:clientHeight={boxH}>
  {#if boxW > 0}
    <div class="panel" style="padding:{PAD}px">
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <svg
      bind:this={svg}
      class="board"
      class:finishing
      width={pitch * puzzle.w}
      height={pitch * puzzle.h}
      viewBox="0 0 {puzzle.w} {puzzle.h}"
      onpointerdown={down}
      onpointermove={move}
      onpointerup={up}
      onpointercancel={cancel}
    >
      <defs>
        <radialGradient id="stone" cx="38%" cy="32%" r="80%">
          <stop offset="0" stop-color="#3f8a5e" />
          <stop offset="1" stop-color="#173f2a" />
        </radialGradient>
        <radialGradient id="stoneOver" cx="38%" cy="32%" r="80%">
          <stop offset="0" stop-color="#8a3f4b" />
          <stop offset="1" stop-color="#3f1720" />
        </radialGradient>
      </defs>
      {#each { length: puzzle.h } as _, y}
        {#each { length: puzzle.w } as __, x}
          <circle class="dot" cx={x + 0.5} cy={y + 0.5} r="0.05" />
        {/each}
      {/each}

      {#if showGroups}
        <g class="groups">
          {#each puzzle.edges as e, i}
            {#if counts[i] > 0}
              <line x1={cx(e.a)} y1={cy(e.a)} x2={cx(e.b)} y2={cy(e.b)} stroke={GROUP_COLORS[groupIds.indexOf(st.groups[e.a]) % 5]} />
            {/if}
          {/each}
          {#each puzzle.islands as _, i}
            <circle cx={cx(i)} cy={cy(i)} r="0.68" fill={GROUP_COLORS[groupIds.indexOf(st.groups[i]) % 5]} />
          {/each}
        </g>
      {/if}

      {#each puzzle.edges as e, i}
        {#if counts[i] > 0}
          {#key counts[i]}
            <g class="bridge" class:flash={flash.includes(i)} class:gold={finishing}>
              {#each lines(i, counts[i]) as l}
                <line class="plank-back" {...l} />
                <line class="plank" {...l} />
              {/each}
            </g>
          {/key}
        {/if}
      {/each}

      {#each flash as i}
        {#if counts[i] === 0}
          <line class="ghost bad" x1={cx(puzzle.edges[i].a)} y1={cy(puzzle.edges[i].a)} x2={cx(puzzle.edges[i].b)} y2={cy(puzzle.edges[i].b)} />
        {/if}
      {/each}
      {#if preview !== null}
        {@const pe = puzzle.edges[preview]}
        <line class="ghost" x1={cx(pe.a)} y1={cy(pe.a)} x2={cx(pe.b)} y2={cy(pe.b)} />
      {/if}
      {#if hint}
        {#each lines(hint.edge, hint.value || 1) as l}
          <line class="ghost hint" {...l} />
        {/each}
      {/if}

      {#each puzzle.islands as s, i}
        <g
          class="island"
          class:done={st.done[i]}
          class:over={st.over[i]}
          class:sel={selected === i}
          class:near={selNeighbours.includes(i)}
          class:hinted={hint?.focus.includes(i)}
          style="--d:{(dist(i) * 55).toFixed(0)}ms"
        >
          <circle class="hit" cx={cx(i)} cy={cy(i)} r={R} />
          <circle class="ring" cx={cx(i)} cy={cy(i)} r={R + 0.1} />
          <circle class="stone" cx={cx(i)} cy={cy(i)} r={R} fill={st.over[i] ? 'url(#stoneOver)' : 'url(#stone)'} />
          <text class="n num" x={cx(i)} y={cy(i)} dy="0.17">{s.n}</text>
        </g>
      {/each}
    </svg>
    </div>
  {/if}
</div>

<style>
  .stage { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
  .panel {
    border-radius: var(--radius-l); border: 1px solid var(--panel-line); box-shadow: inset 0 0 40px rgba(0, 0, 0, 0.35), var(--shadow);
    background: radial-gradient(120% 90% at 50% 20%, #0f3a44 0%, #0a2630 55%, #071b23 100%);
  }
  .board { display: block; touch-action: none; overflow: visible; }
  .dot { fill: rgba(255, 244, 214, 0.13); }
  .plank-back { stroke: #4a3216; stroke-width: 0.2; stroke-linecap: butt; }
  .plank { stroke: #e2b46b; stroke-width: 0.13; stroke-dasharray: 0.2 0.045; stroke-linecap: butt; }
  .bridge { animation: lay 0.22s var(--ease-out); }
  .bridge.flash .plank { stroke: var(--danger); }
  .bridge.gold .plank { stroke: var(--gold); }
  .ghost { stroke: rgba(76, 201, 255, 0.55); stroke-width: 0.14; stroke-dasharray: 0.18 0.14; stroke-linecap: round; pointer-events: none; }
  .ghost.bad { stroke: var(--danger); }
  .ghost.hint { stroke: var(--zeste); stroke-width: 0.15; animation: pulse 1s ease-in-out infinite; }
  .groups line { stroke-width: 0.8; stroke-linecap: round; opacity: 0.17; }
  .groups circle { opacity: 0.17; }

  .island { transform-box: fill-box; transform-origin: center; pointer-events: none; }
  .hit { fill: transparent; }
  .stone { stroke: rgba(255, 244, 214, 0.28); stroke-width: 0.04; filter: drop-shadow(0 0.05px 0.06px rgba(0, 0, 0, 0.6)); }
  .ring { fill: none; stroke: transparent; stroke-width: 0.07; }
  .n { fill: var(--ink); font-size: 0.56px; text-anchor: middle; }
  .island.done .stone { stroke: var(--gold); stroke-width: 0.075; }
  .island.done .n { fill: #bda76d; opacity: 0.8; }
  .island.over .stone { stroke: var(--danger); stroke-width: 0.075; }
  .island.over .n { fill: #ffc3c9; }
  .island.near .ring { stroke: rgba(76, 201, 255, 0.4); }
  .island.sel .ring { stroke: var(--pulpe); animation: pulse 1.1s ease-in-out infinite; }
  .island.hinted .ring { stroke: var(--zeste); animation: pulse 1s ease-in-out infinite; }
  .island.done { animation: pop 0.35s var(--ease-back); }
  .finishing .island { animation: wave 0.7s var(--ease-back) var(--d) both; }
  .finishing .island .stone { stroke: var(--gold); }

  @keyframes lay { from { opacity: 0; } to { opacity: 1; } }
  @keyframes pulse { 50% { opacity: 0.45; } }
  @keyframes pop { 40% { transform: scale(1.14); } }
  @keyframes wave { 40% { transform: scale(1.22); } }
</style>
