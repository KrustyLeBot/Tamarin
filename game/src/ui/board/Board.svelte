<script lang="ts">
  import { tick } from 'svelte';
  import { audio } from '../../audio';
  import { bossDef, fruitPulpe, kindDef, modDef, troupeDef, type HuntIntent, type Intent, type Placed, type RunState, type Tile } from '../../core';
  import { reducedMotion } from '../feedback';
  import { anchors } from '../tutorial/anchors';
  import { cellAtPoint, hexPoints, layoutFor, tintOf } from './geometry';

  interface Props {
    /** The displayed run: its `b` is what shows (the sequencer patches the display through the exported methods). */
    run: RunState;
    /** Cells where the selected fruit may go. */
    legal?: Set<number>;
    /** Nectar a placement on each legal cell would give today. */
    scores?: Record<number, number>;
    chosen?: number | null;
    /** Several cells picked for an item. */
    picked?: number[];
    /** The fruit shown on the chosen cell before it is confirmed. */
    ghost?: { tile: Tile; wait: number } | null;
    intents?: Intent[];
    hunts?: HuntIntent[];
    oncell?: (cell: number) => void;
  }
  let { run, legal = new Set(), scores = {}, chosen = null, picked = [], ghost = null, intents = [], hunts = [], oncell }: Props = $props();

  const b = $derived(run.b!);
  const base = import.meta.env.BASE_URL;
  const troupeArt = $derived(troupeDef(run.troupe).art);
  const bossArt = $derived(b.boss ? bossDef(b.boss).art : 'tiger');

  let availW = $state(0);
  let availH = $state(0);
  const L = $derived(layoutFor(b.rules.radius, availW, availH));
  const ready = $derived(availW > 20 && availH > 20);

  let root = $state<HTMLElement>();

  // ---------------------------------------------------------------- display overrides
  // The sequencer replays a day against the previous run: these patch what is drawn until the store
  // catches up (the run prop changes), at which point they are all dropped.
  interface Over {
    fruits: Record<number, Placed>;
    gone: Record<number, true>;
    wait: Record<number, number>;
    tam: Record<number, number>;
    scared: Record<number, number>;
    hunter: Record<number, number>;
    grey: boolean;
  }
  const fresh = (): Over => ({ fruits: {}, gone: {}, wait: {}, tam: {}, scared: {}, hunter: {}, grey: false });
  let ov = $state<Over>(fresh());
  let tip = $state<{ cell: number; text: string; sub: string } | null>(null);
  let tipTimer = 0;
  const anims = new Set<Animation>();

  function track(a: Animation): Animation {
    anims.add(a);
    a.finished.then(() => anims.delete(a), () => anims.delete(a));
    return a;
  }

  /** Cancels every animation started through the board (their `forwards` fills included). */
  export function cancelAnims(): void {
    for (const a of anims) a.cancel();
    anims.clear();
  }

  $effect.pre(() => {
    void run;
    cancelAnims();
    ov = fresh();
    tip = null;
  });

  // ---------------------------------------------------------------- what is drawn
  interface FruitView { cell: number; tile: Tile; wait: number; rotten: boolean }
  const fruits = $derived.by((): FruitView[] => {
    const out: FruitView[] = [];
    const seen = new Set<number>();
    b.fruits.forEach((f, cell) => {
      if (!f || ov.gone[cell]) return;
      seen.add(cell);
      out.push({ cell, tile: f.tile, wait: ov.wait[f.tile.id] ?? f.wait, rotten: !!f.rotten });
    });
    for (const [c, f] of Object.entries(ov.fruits)) {
      const cell = Number(c);
      if (seen.has(cell) || ov.gone[cell]) continue;
      out.push({ cell, tile: f.tile, wait: ov.wait[f.tile.id] ?? f.wait, rotten: !!f.rotten });
    }
    return out;
  });
  const tamarins = $derived(b.tamarins.map((t) => ({ id: t.id, cell: ov.tam[t.id] ?? t.cell, scared: ov.scared[t.id] ?? t.scared })));
  const hunters = $derived(b.hunters.map((h) => ({ id: h.id, cell: ov.hunter[h.id] ?? h.cell })));
  const nectarMax = $derived(Math.max(0, ...Object.values(scores)));

  // ---------------------------------------------------------------- element registry
  const fruitEls = new Map<number, HTMLElement>();
  const tamEls = new Map<number, HTMLElement>();
  const hunterEls = new Map<number, HTMLElement>();
  function reg(map: Map<number, HTMLElement>, key: number) {
    return (el: HTMLElement) => {
      map.set(key, el);
      return () => {
        if (map.get(key) === el) map.delete(key);
      };
    };
  }

  const xy = (cell: number) => L.pos[cell];
  const place = (cell: number, size: number) => `translate3d(${(xy(cell).x - size / 2).toFixed(1)}px, ${(xy(cell).y - size / 2).toFixed(1)}px, 0)`;
  const reduce = () => reducedMotion();

  $effect(() => {
    anchors.cell = (cell) => cellCenter(cell);
    return () => (anchors.cell = null);
  });

  // ---------------------------------------------------------------- input

  function tap(e: MouseEvent): void {
    const r = root!.getBoundingClientRect();
    const cell = cellAtPoint(L, e.clientX - r.left, e.clientY - r.top);
    if (cell < 0) return;
    if (legal.has(cell)) {
      tip = null;
      oncell?.(cell);
      return;
    }
    const f = fruits.find((x) => x.cell === cell);
    const t = tamarins.find((x) => x.cell === cell);
    const h = hunters.find((x) => x.cell === cell);
    let next: typeof tip = null;
    if (t) next = { cell, text: `Tamarin ${t.id + 1}`, sub: t.scared > 0 ? `gelé encore ${t.scared} j` : 'bouge dans l’ordre des numéros' };
    else if (h) next = { cell, text: bossDef(b.boss!).name, sub: 'chasse le tamarin le plus proche' };
    else if (f) {
      const k = kindDef(f.tile.kind);
      next = { cell, text: k.name[0].toUpperCase() + k.name.slice(1), sub: `${f.wait > 0 ? `mûr dans ${f.wait} j` : 'mûr'} · ${fruitPulpe(run, f.tile)} Pulpe` };
    } else if (b.rocks[cell]) next = { cell, text: 'Rocher', sub: 'bloque fruits et tamarins' };
    clearTimeout(tipTimer);
    tip = next;
    if (next) tipTimer = window.setTimeout(() => (tip = null), 2600);
    oncell?.(cell);
  }

  // ---------------------------------------------------------------- effects driven by the sequencer
  export function cellCenter(cell: number): { x: number; y: number } {
    const r = root!.getBoundingClientRect();
    return { x: r.left + xy(cell).x, y: r.top + xy(cell).y };
  }

  export function colorAt(cell: number): string {
    const f = fruits.find((x) => x.cell === cell);
    return f ? kindDef(f.tile.kind).color : '#ffffff';
  }

  /** The played fruit leaves its card (`from`) and lands on its cell. */
  export async function placeFruit(cell: number, tile: Tile, wait: number, from: DOMRect | null, ms: number): Promise<void> {
    ov.fruits[cell] = { tile, wait };
    await tick();
    const el = fruitEls.get(tile.id);
    if (!el || reduce()) return;
    const r = root!.getBoundingClientRect();
    const size = L.cw;
    const to = xy(cell);
    const fx = from ? from.left + from.width / 2 - r.left : to.x;
    const fy = from ? from.top + from.height / 2 - r.top : to.y - size;
    const at = (x: number, y: number, s: number) => `translate3d(${(x - size / 2).toFixed(1)}px, ${(y - size / 2).toFixed(1)}px, 0) scale(${s})`;
    track(
      el.animate(
        [
          { transform: at(fx, fy, 1.15), opacity: 0.95 },
          { transform: at((fx + to.x) / 2, Math.min(fy, to.y) - size * 0.9, 1.3), opacity: 1, offset: 0.55 },
          { transform: at(to.x, to.y, 0.9), opacity: 1, offset: 0.85 },
          { transform: at(to.x, to.y, 1), opacity: 1 },
        ],
        { duration: ms, easing: 'cubic-bezier(0.4, 0, 0.3, 1)' },
      ),
    );
  }

  /** A tamarin hops to a neighbouring cell with squash and stretch. */
  export async function hop(id: number, to: number, ms: number): Promise<void> {
    const el = tamEls.get(id);
    const from = tamarins.find((t) => t.id === id)?.cell;
    ov.tam[id] = to;
    if (!el || from === undefined || reduce()) return;
    const size = L.cw;
    track(el.animate([{ transform: place(from, size) }, { transform: place(to, size) }], { duration: ms, easing: 'cubic-bezier(0.45, 0, 0.35, 1)' }));
    const inner = el.firstElementChild as HTMLElement | null;
    const up = `translateY(${-size * 0.42}px)`;
    inner?.animate(
      [
        { transform: 'translateY(0) scale(1.12, 0.84)', offset: 0 },
        { transform: `${up} scale(0.9, 1.18)`, offset: 0.45 },
        { transform: 'translateY(0) scale(1.14, 0.82)', offset: 0.85 },
        { transform: 'translateY(0) scale(1, 1)', offset: 1 },
      ],
      { duration: ms * 1.15, easing: 'ease-out' },
    );
  }

  /** The fruit under a tamarin is crunched: it pops up and is gone. */
  export async function eat(cell: number, ms: number): Promise<void> {
    const f = fruits.find((x) => x.cell === cell);
    const el = f ? fruitEls.get(f.tile.id) : undefined;
    if (el && !reduce()) {
      const a = track(
        el.animate(
          [
            { transform: `${place(cell, L.cw)} scale(1)`, opacity: 1 },
            { transform: `${place(cell, L.cw)} scale(1.25, 0.7)`, opacity: 1, offset: 0.3 },
            { transform: `${place(cell, L.cw)} scale(0.2) translateY(-12px)`, opacity: 0 },
          ],
          { duration: ms, easing: 'ease-in', fill: 'forwards' },
        ),
      );
      await a.finished.catch(() => undefined);
    }
    ov.gone[cell] = true;
  }

  /** A tamarin that just ate bounces in place. */
  export function bump(cell: number): void {
    const t = tamarins.find((x) => x.cell === cell);
    const inner = t ? (tamEls.get(t.id)?.firstElementChild as HTMLElement | null) : null;
    if (!inner || reduce()) return;
    track(inner.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28, 0.82)', offset: 0.3 }, { transform: 'scale(0.92, 1.12)', offset: 0.65 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }));
  }

  /** Fruits that became ripe: they show as ripe at once and pulse. */
  export function ripen(cells: number[]): void {
    for (const cell of cells) {
      const f = fruits.find((x) => x.cell === cell);
      if (!f) continue;
      ov.wait[f.tile.id] = 0;
      const el = fruitEls.get(f.tile.id);
      if (el && !reduce()) track(el.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.8) saturate(1.3)', offset: 0.35 }, { filter: 'brightness(1)' }], { duration: 520 }));
    }
  }

  /** The end of the day: waiting fruits count down and frozen tamarins thaw by one day. */
  export function tickDown(after: RunState): void {
    const ab = after.b;
    if (!ab) return;
    ab.fruits.forEach((f) => {
      if (!f) return;
      const shown = fruits.find((x) => x.tile.id === f.tile.id);
      if (shown && shown.wait !== f.wait) {
        ov.wait[f.tile.id] = f.wait;
        const el = fruitEls.get(f.tile.id);
        if (el && !reduce()) track(el.animate([{ transform: `${place(shown.cell, L.cw)} scale(1)` }, { transform: `${place(shown.cell, L.cw)} scale(1.14)`, offset: 0.4 }, { transform: `${place(shown.cell, L.cw)} scale(1)` }], { duration: 300 }));
      }
    });
    for (const t of ab.tamarins) ov.scared[t.id] = t.scared;
  }

  export async function huntStep(id: number, to: number, ms: number): Promise<void> {
    const el = hunterEls.get(id);
    const from = hunters.find((h) => h.id === id)?.cell;
    ov.hunter[id] = to;
    if (!el || from === undefined || reduce()) return;
    track(el.animate([{ transform: place(from, L.cw) }, { transform: place(to, L.cw) }], { duration: ms, easing: 'ease-in-out' }));
    (el.firstElementChild as HTMLElement | null)?.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-9deg)', offset: 0.3 }, { transform: 'rotate(8deg)', offset: 0.7 }, { transform: 'rotate(0)' }], { duration: ms });
  }

  /** A hunter pounces: lunges at the tamarin, which freezes. */
  export function scare(hunter: number, tamarin: number, days: number): void {
    const hel = hunterEls.get(hunter)?.firstElementChild as HTMLElement | null;
    const t = tamarins.find((x) => x.id === tamarin);
    const h = hunters.find((x) => x.id === hunter);
    if (hel && t && h && !reduce()) {
      const dx = xy(t.cell).x - xy(h.cell).x;
      const dy = xy(t.cell).y - xy(h.cell).y;
      track(hel.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx * 0.55}px, ${dy * 0.55}px) scale(1.2)`, offset: 0.4 }, { transform: 'translate(0,0) scale(1)' }], { duration: 380, easing: 'ease-out' }));
    }
    ov.scared[tamarin] = days;
    const tel = tamEls.get(tamarin)?.firstElementChild as HTMLElement | null;
    if (tel && !reduce()) track(tel.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3) rotate(-8deg)', offset: 0.25 }, { transform: 'scale(0.9) rotate(6deg)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 480 }));
  }

  /** A predator changed these cells: they pulse. */
  export function pulseCells(cells: number[]): void {
    for (const cell of cells) {
      const f = fruits.find((x) => x.cell === cell);
      const el = f ? fruitEls.get(f.tile.id) : undefined;
      if (el && !reduce()) track(el.animate([{ filter: 'none' }, { filter: 'sepia(1) brightness(0.6)', offset: 0.4 }, { filter: 'none' }], { duration: 600 }));
    }
    if (cells.length) audio.sfx('bossAct');
  }

  export function greyOut(): void {
    ov.grey = true;
  }

  /** Makes a cell and its fruit shimmer once (idle hint, tutorial). */
  export function shimmer(cells: number[]): void {
    for (const cell of cells) {
      const f = fruits.find((x) => x.cell === cell);
      const el = f ? fruitEls.get(f.tile.id) : undefined;
      if (el && !reduce()) track(el.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.9)', offset: 0.4 }, { filter: 'brightness(1)' }], { duration: 700 }));
    }
  }

  // ---------------------------------------------------------------- arrows
  /** Shortens a segment at both ends so arrows start next to a token and stop before the target. */
  function seg(from: number, to: number, startGap: number, endGap: number) {
    const a = xy(from);
    const c = xy(to);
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

  interface Arrow { key: string; x1: number; y1: number; x2: number; y2: number; head: string; tint: string; kind: 'move' | 'eat' | 'look' | 'hunt'; mark?: { x: number; y: number } }
  const arrows = $derived.by((): Arrow[] => {
    if (!ready) return [];
    const out: Arrow[] = [];
    const cw = L.cw;
    for (const it of intents) {
      const tint = tintOf(it.tamarin);
      if (it.to !== it.from) {
        const eats = it.eats;
        const s = seg(it.from, it.to, cw * 0.34, eats ? cw * 0.3 : cw * 0.3);
        out.push({ key: `m${it.tamarin}:${it.from}>${it.to}`, ...s, head: head(s.x2, s.y2, s.ux, s.uy, cw * 0.2), tint, kind: eats ? 'eat' : 'move', mark: eats ? { x: xy(it.to).x + cw * 0.3, y: xy(it.to).y - cw * 0.3 } : undefined });
        if (!eats && it.target !== null && it.target !== it.to) {
          const l = seg(it.to, it.target, cw * 0.3, cw * 0.36);
          if (l.d > cw * 0.7) out.push({ key: `l${it.tamarin}:${it.to}>${it.target}`, ...l, head: '', tint, kind: 'look' });
        }
      } else if (it.target !== null) {
        const l = seg(it.from, it.target, cw * 0.36, cw * 0.36);
        out.push({ key: `b${it.tamarin}:${it.from}>${it.target}`, ...l, head: '', tint, kind: 'look' });
      }
    }
    for (const h of hunts) {
      const prey = h.pounce !== null ? intents.find((i) => i.tamarin === h.pounce) : null;
      const dest = h.pounce !== null ? (prey?.to ?? b.tamarins.find((t) => t.id === h.pounce)?.cell ?? h.to) : h.to;
      if (dest === h.from) continue;
      const s = seg(h.from, dest, cw * 0.34, cw * 0.34);
      out.push({ key: `h${h.hunter}:${h.from}>${dest}`, ...s, head: head(s.x2, s.y2, s.ux, s.uy, cw * 0.2), tint: '#ff5a6a', kind: 'hunt' });
    }
    return out;
  });
</script>

<div class="wrap" bind:clientWidth={availW} bind:clientHeight={availH}>
  {#if ready}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div
      bind:this={root}
      class="clearing"
      class:grey={ov.grey}
      data-board
      data-tuto="board"
      style="width:{L.w}px;height:{L.h}px;--cw:{L.cw}px"
      onclick={tap}
    >
      <svg class="cells" width={L.w} height={L.h} aria-hidden="true">
        {#each b.fruits as _, i (i)}
          {@const c = L.pos[i]}
          <polygon
            class="hc t{(i * 7) % 3}"
            class:rock={b.rocks[i]}
            class:legal={legal.has(i)}
            class:chosen={chosen === i || picked.includes(i)}
            points={hexPoints(c.x, c.y, L.s * 0.9)}
            stroke-width={L.s * 0.16}
          />
        {/each}
      </svg>

      {#each b.rocks as r, i (i)}
        {#if r}<img class="rockimg" src="{base}art/rock.png" alt="" draggable="false" style="transform:{place(i, L.cw)}" />{/if}
      {/each}

      {#each Object.entries(scores) as [c, n] (c)}
        {#if legal.has(Number(c)) && chosen !== Number(c)}
          <span class="badge num" class:zero={n === 0} class:best={n > 0 && n === nectarMax} style="transform:{place(Number(c), L.cw)}"><i>{n > 0 ? n : '·'}</i></span>
        {/if}
      {/each}

      {#each fruits as f (f.tile.id)}
        {@const k = kindDef(f.tile.kind)}
        {@const m = f.tile.mod ? modDef(f.tile.mod) : null}
        <div class="fruit" class:ripe={f.wait === 0} class:rotten={f.rotten} style="transform:{place(f.cell, L.cw)}" {@attach reg(fruitEls, f.tile.id)}>
          {#if f.wait === 0}<span class="glow"></span>{/if}
          {#if f.wait > 0}<span class="ring"></span>{/if}
          <img class="art" class:unripe={f.wait > 0} src="{base}art/{k.art}.png" alt="" draggable="false" />
          {#if f.wait > 0}{#key f.wait}<b class="wait num">{f.wait}</b>{/key}{/if}
          {#if m}<img class="mod" src="{base}art/{m.art}.png" alt="" draggable="false" />{/if}
        </div>
      {/each}

      {#if ghost && chosen !== null}
        {@const k = kindDef(ghost.tile.kind)}
        <div class="fruit ghost" class:ripe={ghost.wait === 0} style="transform:{place(chosen, L.cw)}">
          {#if ghost.wait === 0}<span class="glow"></span>{:else}<span class="ring"></span>{/if}
          <img class="art" class:unripe={ghost.wait > 0} src="{base}art/{k.art}.png" alt="" draggable="false" />
          {#if ghost.wait > 0}<b class="wait num">{ghost.wait}</b>{/if}
          {#if ghost.tile.mod}<img class="mod" src="{base}art/{modDef(ghost.tile.mod).art}.png" alt="" draggable="false" />{/if}
        </div>
      {/if}

      {#each tamarins as t (t.id)}
        <div class="tam" style="transform:{place(t.cell, L.cw)};--tc:{tintOf(t.id)}" {@attach reg(tamEls, t.id)}>
          <div class="tin" class:frozen={t.scared > 0}>
            <img class="face" src="{base}art/{troupeArt}.svg" alt="" draggable="false" />
            <b class="tn num">{t.id + 1}</b>
            {#if t.scared > 0}
              <span class="ice"></span>
              <img class="icon" src="{base}art/ice.png" alt="" draggable="false" />
              <b class="fd num">{t.scared}</b>
            {/if}
          </div>
        </div>
      {/each}

      {#each hunters as h (h.id)}
        <div class="hunter" style="transform:{place(h.cell, L.cw)}" {@attach reg(hunterEls, h.id)}>
          <div class="hin"><img src="{base}art/{bossArt}.png" alt="" draggable="false" /></div>
        </div>
      {/each}

      <svg class="arrows" width={L.w} height={L.h} aria-hidden="true">
        {#each arrows as a (a.key)}
          <g class="arr {a.kind}" style="--tc:{a.tint}">
            {#if a.kind === 'look'}
              <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} class="dots" stroke-width={L.s * 0.12} />
            {:else}
              <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} class="under" stroke-width={L.s * 0.3} />
              <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} class="line" stroke-width={L.s * 0.16} />
              <polygon points={a.head} class="tip" />
            {/if}
            {#if a.mark}
              <circle cx={a.mark.x} cy={a.mark.y} r={L.cw * 0.2} class="mk" />
              <image href="{base}art/fork_and_knife_with_plate.png" x={a.mark.x - L.cw * 0.15} y={a.mark.y - L.cw * 0.15} width={L.cw * 0.3} height={L.cw * 0.3} />
            {/if}
          </g>
        {/each}
      </svg>

      {#if tip}
        <div class="tipbox" style="left:{Math.max(76, Math.min(L.w - 76, xy(tip.cell).x))}px;top:{xy(tip.cell).y - L.cw * 0.62}px">
          <b>{tip.text}</b><span>{tip.sub}</span>
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .wrap { width: 100%; height: 100%; display: grid; place-items: center; min-height: 0; }
  .clearing { position: relative; transition: filter 0.5s; }
  .clearing.grey { filter: grayscale(1) brightness(0.7); }
  .cells, .arrows { position: absolute; left: 0; top: 0; pointer-events: none; overflow: visible; }
  .hc { fill: rgba(33, 78, 54, 0.62); stroke: rgba(33, 78, 54, 0.62); stroke-linejoin: round; transition: fill 0.15s, stroke 0.15s; }
  .hc.t1 { fill: rgba(27, 68, 46, 0.62); stroke: rgba(27, 68, 46, 0.62); }
  .hc.t2 { fill: rgba(38, 86, 59, 0.62); stroke: rgba(38, 86, 59, 0.62); }
  .hc.rock { fill: rgba(10, 26, 18, 0.7); stroke: rgba(10, 26, 18, 0.7); }
  .hc.legal { fill: rgba(94, 224, 138, 0.2); stroke: rgba(94, 224, 138, 0.5); }
  .hc.chosen { fill: rgba(255, 201, 74, 0.28); stroke: var(--gold); }

  .rockimg { position: absolute; left: 0; top: 0; width: var(--cw); height: var(--cw); object-fit: contain; padding: 12%; pointer-events: none; filter: drop-shadow(0 3px 2px rgba(0, 0, 0, 0.5)); }

  .badge { position: absolute; left: 0; top: 0; width: var(--cw); height: var(--cw); display: grid; place-items: center; pointer-events: none; }
  .badge i { font-style: normal; font-size: calc(var(--cw) * 0.3); line-height: 1; padding: 2px 6px; min-width: 22px; text-align: center; border-radius: 10px; background: rgba(8, 24, 16, 0.78); color: #cfe6d5; box-shadow: inset 0 0 0 1.5px rgba(255, 244, 214, 0.18); }
  .badge.best i { color: #2b1b00; background: linear-gradient(180deg, #ffe08a, var(--gold)); box-shadow: 0 0 10px rgba(255, 201, 74, 0.6); }
  .badge:not(.zero):not(.best) i { color: var(--gold); box-shadow: inset 0 0 0 1.5px rgba(255, 201, 74, 0.55); }
  .badge.zero i { background: transparent; box-shadow: none; color: rgba(255, 244, 214, 0.35); font-size: calc(var(--cw) * 0.4); }

  .fruit { position: absolute; left: 0; top: 0; width: var(--cw); height: var(--cw); pointer-events: none; will-change: transform; }
  .fruit .art { position: absolute; inset: 9%; width: 82%; height: 82%; object-fit: contain; filter: drop-shadow(0 3px 2px rgba(0, 0, 0, 0.5)); transition: transform 0.25s var(--ease-back); }
  .fruit .art.unripe { transform: scale(0.74); filter: saturate(0.4) brightness(0.82) drop-shadow(0 2px 2px rgba(0, 0, 0, 0.5)); }
  .fruit .ring { position: absolute; inset: 10%; border-radius: 50%; border: 2px dashed rgba(255, 244, 214, 0.5); }
  .fruit .glow { position: absolute; inset: -6%; border-radius: 50%; background: radial-gradient(circle, rgba(255, 224, 138, 0.75), rgba(255, 201, 74, 0.25) 55%, transparent 72%); animation: glowp 1.5s ease-in-out infinite alternate; }
  @keyframes glowp { from { opacity: 0.45; transform: scale(0.92); } to { opacity: 1; transform: scale(1.1); } }
  .fruit .wait { position: absolute; right: 4%; bottom: 4%; min-width: calc(var(--cw) * 0.34); height: calc(var(--cw) * 0.34); padding: 0 3px; display: grid; place-items: center; border-radius: 50%; font-size: calc(var(--cw) * 0.26); background: #0c2217; color: var(--ink); box-shadow: 0 0 0 1.5px rgba(255, 244, 214, 0.5); animation: pop 0.3s var(--ease-back); }
  @keyframes pop { from { transform: scale(1.6); } }
  .fruit .mod { position: absolute; right: -2%; top: -2%; width: 38%; height: 38%; padding: 2px; border-radius: 50%; background: #0a1a12; box-shadow: 0 0 0 1.5px rgba(255, 244, 214, 0.5); object-fit: contain; }
  .fruit.rotten .art { filter: sepia(1) brightness(0.55) saturate(1.4); }
  .fruit.ghost { opacity: 0.72; animation: ghostp 0.9s ease-in-out infinite alternate; }
  @keyframes ghostp { to { opacity: 0.95; } }

  .tam, .hunter { position: absolute; left: 0; top: 0; width: var(--cw); height: var(--cw); pointer-events: none; will-change: transform; }
  .tin, .hin { position: absolute; inset: 7%; display: grid; place-items: center; }
  .face { width: 100%; height: 100%; border-radius: 50%; box-shadow: 0 0 0 calc(var(--cw) * 0.07) var(--tc), 0 4px 0 rgba(0, 0, 0, 0.4); background: #1b3a2a; }
  .tn { position: absolute; left: -10%; top: -8%; width: calc(var(--cw) * 0.36); height: calc(var(--cw) * 0.36); display: grid; place-items: center; border-radius: 50%; background: var(--tc); color: #1a1202; font-size: calc(var(--cw) * 0.26); box-shadow: 0 0 0 1.5px rgba(0, 0, 0, 0.5); }
  .tin.frozen .face { filter: saturate(0.4) brightness(1.1) hue-rotate(160deg); }
  .ice { position: absolute; inset: -4%; border-radius: 50%; background: radial-gradient(circle at 35% 28%, rgba(255, 255, 255, 0.6), rgba(160, 220, 255, 0.35) 60%, rgba(160, 220, 255, 0.5)); box-shadow: inset 0 0 0 2px rgba(205, 238, 255, 0.9); }
  .tin .icon { position: absolute; right: -8%; bottom: -6%; width: 42%; height: 42%; object-fit: contain; }
  .fd { position: absolute; right: 2%; bottom: 0; width: calc(var(--cw) * 0.3); text-align: center; font-size: calc(var(--cw) * 0.24); color: #08324f; text-shadow: 0 0 3px #fff; }
  .hin img { width: 100%; height: 100%; object-fit: contain; padding: 10%; border-radius: 50%; background: #3a1018; box-shadow: 0 0 0 calc(var(--cw) * 0.07) var(--danger), 0 0 14px rgba(255, 90, 106, 0.6); }

  .arr .under { stroke: rgba(0, 0, 0, 0.42); stroke-linecap: round; }
  .arr .line { stroke: var(--tc); stroke-linecap: round; }
  .arr .tip { fill: var(--tc); stroke: rgba(0, 0, 0, 0.42); stroke-width: 2.5; stroke-linejoin: round; paint-order: stroke; }
  .arr .dots { stroke: var(--tc); stroke-linecap: round; stroke-dasharray: 0.5 7; opacity: 0.85; }
  .arr.hunt .line { stroke: var(--danger); stroke-dasharray: 7 6; }
  .arr.hunt .tip { fill: var(--danger); }
  .arr .mk { fill: #10281a; stroke: var(--tc); stroke-width: 2; }
  .arr { animation: arrin 0.22s ease-out; transform-box: fill-box; }
  @keyframes arrin { from { opacity: 0; } }

  .tipbox { position: absolute; z-index: 5; transform: translate(-50%, -100%); padding: 5px 11px; border-radius: 12px; background: rgba(10, 28, 19, 0.96); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 8px 18px rgba(0, 0, 0, 0.5); display: flex; flex-direction: column; align-items: center; line-height: 1.15; white-space: nowrap; pointer-events: none; animation: tipin 0.15s var(--ease-out); }
  .tipbox b { font-family: var(--font-display); font-weight: 400; font-size: 15px; }
  .tipbox span { font-size: 12.5px; font-weight: 700; color: var(--ink-dim); }
  @keyframes tipin { from { opacity: 0; translate: 0 6px; } }
</style>
