<script lang="ts">
  // One coach mark: a dimmed overlay with spotlight holes, an optional ghost finger and a speech bubble from
  // the emperor tamarin. The overlay never captures touches: only its buttons do.
  import { onMount } from 'svelte';
  import { audio } from '../../audio';
  import { reducedMotion } from '../feedback';

  type Finger = { kind: 'path'; cells: number[]; cols: number; rows: number } | { kind: 'tap' } | null;
  interface Rect { x: number; y: number; w: number; h: number }

  let { targets, text, place = 'auto', button, finger = null, cycle = false, dim = 0.7, onnext, onskip }: {
    targets: string[];
    text: string;
    place?: 'auto' | 'top' | 'bottom' | 'middle';
    button?: string;
    finger?: Finger;
    cycle?: boolean;
    dim?: number;
    onnext?: () => void;
    onskip: () => void;
  } = $props();

  let holes = $state<Rect[]>([]);
  let board = $state<Rect | null>(null);
  let modal = $state(false);
  let touching = $state(false);
  let ringIdx = $state(0);
  let fingerEl = $state<HTMLElement>();
  const PAD = 7;
  let lastKey = '';

  function measure(sel: string): Rect | null {
    const el = document.querySelector<HTMLElement>(`[data-tuto="${sel}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    return { x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 };
  }

  // Plain copy for the rAF loop: reading the prop there after teardown starts warns.
  let tg: string[] = [];
  $effect.pre(() => {
    tg = [...targets];
  });

  onMount(() => {
    let raf = 0;
    const tick = () => {
      const hs = tg.map(measure).filter((r): r is Rect => !!r);
      const b = document.querySelector<HTMLElement>('[data-board]')?.getBoundingClientRect();
      const key = hs.map((r) => `${r.x | 0},${r.y | 0},${r.w | 0},${r.h | 0}`).join('|') + (b ? `|${b.left | 0},${b.top | 0},${b.width | 0}` : '');
      if (key !== lastKey) {
        lastKey = key;
        holes = hs;
        board = b ? { x: b.left, y: b.top, w: b.width, h: b.height } : null;
      }
      modal = !!document.querySelector('.scrim');
      raf = requestAnimationFrame(tick);
    };
    tick();
    let rel = 0;
    const down = () => { clearTimeout(rel); touching = true; };
    const up = () => { rel = window.setTimeout(() => (touching = false), 2600); };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    const cyc = window.setInterval(() => (ringIdx = (ringIdx + 1) % Math.max(1, tg.length)), 1200);
    audio.sfx('click');
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(rel);
      clearInterval(cyc);
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointerup', up, true);
    };
  });

  const union = (): Rect | null => {
    if (holes.length === 0) return null;
    const x0 = Math.min(...holes.map((r) => r.x));
    const y0 = Math.min(...holes.map((r) => r.y));
    const x1 = Math.max(...holes.map((r) => r.x + r.w));
    const y1 = Math.max(...holes.map((r) => r.y + r.h));
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };
  const pos = (): string => {
    if (place !== 'auto') return place;
    const u = union();
    if (!u) return 'middle';
    return u.y + u.h / 2 > window.innerHeight * 0.52 ? 'top' : 'bottom';
  };

  /** Viewport points of the ghost finger. */
  const points = (): { x: number; y: number }[] => {
    if (!finger || reducedMotion()) return [];
    if (finger.kind === 'tap') {
      const u = union();
      return u ? [{ x: u.x + u.w / 2, y: u.y + u.h / 2 }] : [];
    }
    if (!board) return [];
    return finger.cells.map((c) => ({ x: board!.x + ((c % finger.cols) + 0.5) * (board!.w / finger.cols), y: board!.y + (Math.floor(c / finger.cols) + 0.5) * (board!.h / finger.rows) }));
  };
  const fingerShown = $derived(points().length > 0 && !touching && !modal);

  $effect(() => {
    const el = fingerEl;
    const pts = points();
    if (!el || pts.length === 0) return;
    const OX = 18;
    const OY = 8;
    const at = (p: { x: number; y: number }, s = 1) => `translate(${p.x - OX}px, ${p.y - OY}px) scale(${s})`;
    let anim: Animation;
    if (finger?.kind === 'tap') {
      anim = el.animate(
        [
          { transform: `${at({ x: pts[0].x + 26, y: pts[0].y + 38 })}`, opacity: 0 },
          { transform: at(pts[0]), opacity: 1, offset: 0.35 },
          { transform: at(pts[0], 0.86), opacity: 1, offset: 0.5 },
          { transform: at(pts[0]), opacity: 1, offset: 0.65 },
          { transform: at(pts[0]), opacity: 0 },
        ],
        { duration: 1700, iterations: Infinity, easing: 'ease-in-out' },
      );
    } else {
      const n = pts.length;
      const travel = 0.5;
      const frames: Keyframe[] = [
        { transform: at({ x: pts[0].x + 30, y: pts[0].y + 40 }), opacity: 0, offset: 0 },
        { transform: at(pts[0]), opacity: 1, offset: 0.14 },
        { transform: at(pts[0], 0.86), opacity: 1, offset: 0.2 },
      ];
      pts.forEach((p, i) => frames.push({ transform: at(p, 0.86), opacity: 1, offset: 0.2 + (travel * (i + 1)) / n }));
      frames.push({ transform: at(pts[n - 1]), opacity: 1, offset: 0.82 }, { transform: at(pts[n - 1]), opacity: 0, offset: 1 });
      anim = el.animate(frames, { duration: 3200, iterations: Infinity, easing: 'linear' });
    }
    return () => anim.cancel();
  });

  const shown = $derived(!modal);
</script>

{#if shown}
  <div class="coach" aria-live="polite">
    <svg class="dim" width="100%" height="100%">
      <defs>
        <mask id="tuto-mask">
          <rect width="100%" height="100%" fill="#fff" />
          {#each holes as h, i (i)}<rect x={h.x} y={h.y} width={h.w} height={h.h} rx="16" fill="#000" />{/each}
        </mask>
      </defs>
      <rect width="100%" height="100%" fill="rgb(2, 8, 5)" fill-opacity={dim} mask="url(#tuto-mask)" />
      {#each holes as h, i (i)}
        {#if !cycle || i === ringIdx % holes.length}
          <rect class="ring" x={h.x} y={h.y} width={h.w} height={h.h} rx="16" fill="none" stroke="#ffc94a" stroke-width="3" />
        {/if}
      {/each}
    </svg>

    {#if fingerShown && finger?.kind === 'path'}
      {#each points() as p, i (i)}<span class="spot" style="left:{p.x}px;top:{p.y}px;--d:{i * 0.28}s"></span>{/each}
    {/if}
    <div class="finger" class:off={!fingerShown} bind:this={fingerEl} aria-hidden="true">
      <svg viewBox="0 0 56 70" width="56" height="70">
        <circle cx="18" cy="8" r="17" fill="#fff" fill-opacity="0.35" />
        <rect x="10" y="4" width="17" height="46" rx="8.5" fill="#f6dcc0" stroke="#7b4d2e" stroke-width="2.5" />
        <path d="M6 44h30a14 14 0 0 1 14 14v8H6Z" fill="#f6dcc0" stroke="#7b4d2e" stroke-width="2.5" stroke-linejoin="round" />
      </svg>
    </div>

    {#key text}
      <div class="wrap {pos()}">
        <img class="mascot" src="{import.meta.env.BASE_URL}art/troupe_empereur.svg" alt="" width="64" height="64" draggable="false" />
        <div class="bubble">
          <p>{text}</p>
          <div class="acts">
            {#if button}<button class="ok" onclick={() => onnext?.()}>{button}</button>{/if}
            <button class="skip" onclick={onskip}>Passer le tutoriel</button>
          </div>
        </div>
      </div>
    {/key}
  </div>
{/if}

<style>
  .coach { position: fixed; inset: 0; z-index: 70; pointer-events: none; animation: fade 0.3s ease-out; }
  @keyframes fade { from { opacity: 0; } }
  .dim { position: absolute; inset: 0; }
  .ring { animation: ringp 1s ease-in-out infinite alternate; }
  @keyframes ringp { from { opacity: 0.35; } to { opacity: 1; } }
  .spot { position: absolute; width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%; box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.85), 0 0 16px 4px rgba(255, 255, 255, 0.5); opacity: 0; animation: spotp 3.2s linear infinite; animation-delay: var(--d); }
  @keyframes spotp { 0%, 100% { opacity: 0; transform: scale(0.6); } 12% { opacity: 0.9; transform: scale(1); } 40% { opacity: 0.6; } 70% { opacity: 0; } }
  .finger { position: absolute; left: 0; top: 0; opacity: 0; filter: drop-shadow(0 6px 5px rgba(0, 0, 0, 0.5)); will-change: transform; }
  .finger.off { visibility: hidden; }
  .wrap { position: absolute; left: 10px; right: 10px; display: flex; align-items: flex-end; gap: 6px; animation: pop 0.4s var(--ease-back); }
  .wrap.top { top: calc(var(--safe-top) + 62px); }
  .wrap.bottom { bottom: calc(var(--safe-bottom) + 18px); }
  .wrap.middle { top: 50%; transform: translateY(-50%); }
  @keyframes pop { from { opacity: 0; translate: 0 14px; scale: 0.92; } }
  .mascot { flex: none; filter: drop-shadow(0 4px 3px rgba(0, 0, 0, 0.5)); animation: bob 1.6s ease-in-out infinite alternate; }
  @keyframes bob { to { transform: translateY(-5px) rotate(3deg); } }
  .bubble { position: relative; flex: 1; padding: 11px 14px 10px; border-radius: 20px 20px 20px 6px; background: #fff4d6; color: #2a1c08; box-shadow: 0 5px 0 rgba(0, 0, 0, 0.3), 0 14px 26px rgba(0, 0, 0, 0.4); }
  p { margin: 0; font-weight: 700; font-size: 16.5px; line-height: 1.22; }
  .acts { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }
  button { pointer-events: auto; }
  .ok { min-height: 40px; padding: 0 18px; border-radius: 14px; background: linear-gradient(180deg, #ffe08a, var(--gold)); color: #3a2600; font-family: var(--font-display); font-size: 17px; box-shadow: 0 4px 0 var(--gold-deep); }
  .ok:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--gold-deep); }
  .skip { min-height: 40px; padding: 0 6px; margin-left: auto; font-size: 13px; font-weight: 800; color: #7a6a4a; text-decoration: underline; }
</style>
