<script lang="ts">
  // Particles on one canvas (a single rAF loop that sleeps when idle) and short-lived DOM floaters.
  // Coordinates are viewport coordinates.
  type Kind = 'dot' | 'leaf' | 'star' | 'ring';
  interface P { k: Kind; x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; size: number; color: string; rot: number; vr: number; grow: number }

  let canvas: HTMLCanvasElement;
  let floaters: HTMLElement;
  let ctx: CanvasRenderingContext2D;
  let dpr = 1;
  const parts: P[] = [];
  let raf = 0;
  let last = 0;
  const live = new Set<{ el: HTMLElement; anim: Animation }>();

  function resize(): void {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    ctx = canvas.getContext('2d')!;
  }

  $effect(() => {
    resize();
    window.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(raf);
    };
  });

  const rnd = (a: number, b: number) => a + Math.random() * (b - a);

  function add(p: Partial<P> & { k: Kind; x: number; y: number; color: string }): void {
    parts.push({ vx: 0, vy: 0, g: 0, life: 0, max: 600, size: 6, rot: 0, vr: 0, grow: 0, ...p });
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  function frame(now: number): void {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt * 1000;
      if (p.life >= p.max) {
        parts.splice(i, 1);
        continue;
      }
      p.vy += p.g * dt;
      p.vx *= 1 - 1.4 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      draw(p, p.life / p.max);
    }
    if (parts.length) raf = requestAnimationFrame(frame);
    else {
      raf = 0;
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    }
  }

  function draw(p: P, t: number): void {
    const a = 1 - t * t;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.color;
    if (p.k === 'dot') {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - t * 0.5), 0, 6.283);
      ctx.fill();
    } else if (p.k === 'ring') {
      ctx.lineWidth = Math.max(1, 7 * (1 - t));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.3 + p.grow * Math.sqrt(t)), 0, 6.283);
      ctx.stroke();
    } else {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.k === 'leaf') {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, 6.283);
        ctx.fill();
      } else {
        const s = p.size * (1 - t * 0.4);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(0, 0, s, 0);
        ctx.quadraticCurveTo(0, 0, 0, s);
        ctx.quadraticCurveTo(0, 0, -s, 0);
        ctx.quadraticCurveTo(0, 0, 0, -s);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  export function burst(x: number, y: number, color: string, n = 10, power = 1): void {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.283);
      const v = rnd(90, 260) * power;
      add({ k: 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 520, max: rnd(380, 640), size: rnd(2.5, 5.5) * Math.sqrt(power), color });
    }
  }

  export function sparkle(x: number, y: number, n = 6): void {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.283);
      const v = rnd(40, 150);
      add({ k: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 160, max: rnd(500, 850), size: rnd(5, 10), color: i % 2 ? '#ffe9a0' : '#ffc94a', rot: rnd(0, 3), vr: rnd(-4, 4) });
    }
  }

  export function ring(x: number, y: number, color: string, size = 60): void {
    add({ k: 'ring', x, y, color, size, grow: 1, max: 460 });
  }

  export function confetti(): void {
    const w = window.innerWidth;
    const colors = ['#5ee08a', '#7cc242', '#ffc94a', '#f7d038', '#ef4458', '#4cc9ff', '#a66bf0'];
    for (let i = 0; i < 70; i++) {
      add({
        k: 'leaf', x: rnd(0, w), y: rnd(-60, -10), vx: rnd(-70, 70), vy: rnd(40, 200), g: rnd(120, 260), max: rnd(1300, 2100),
        size: rnd(5, 10), color: colors[i % colors.length], rot: rnd(0, 6), vr: rnd(-8, 8),
      });
    }
  }

  function make(text: string, x: number, y: number, cls: string, size: number): HTMLElement {
    const el = document.createElement('span');
    el.className = `fl num ${cls}`;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.fontSize = `${size}px`;
    floaters.appendChild(el);
    return el;
  }

  function finish(el: HTMLElement, anim: Animation, resolve: () => void): void {
    const entry = { el, anim };
    live.add(entry);
    const done = () => {
      live.delete(entry);
      el.remove();
      resolve();
    };
    anim.finished.then(done, done);
  }

  /** Text that pops up at a point and drifts up while fading. */
  export function float(text: string, x: number, y: number, cls: string, size = 26, rise = 46, ms = 800): Promise<void> {
    return new Promise((resolve) => {
      const el = make(text, x, y, cls, size);
      const c = 'translate(-50%, -50%)';
      const anim = el.animate(
        [
          { transform: `${c} scale(0.4)`, opacity: 0 },
          { transform: `${c} scale(1.2)`, opacity: 1, offset: 0.18 },
          { transform: `${c} scale(1)`, opacity: 1, offset: 0.6 },
          { transform: `${c} translateY(-${rise}px) scale(0.95)`, opacity: 0 },
        ],
        { duration: ms, easing: 'ease-out', fill: 'forwards' },
      );
      finish(el, anim, resolve);
    });
  }

  /** A token (text or dot) flying from one point to another; resolves on landing. */
  export function fly(from: { x: number; y: number }, to: { x: number; y: number }, cls: string, text: string, size = 22, ms = 320): Promise<void> {
    return new Promise((resolve) => {
      const el = make(text, from.x, from.y, cls, size);
      const c = 'translate(-50%, -50%)';
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const anim = el.animate(
        [
          { transform: `${c} translate(0, 0) scale(1.15)`, opacity: 1 },
          { transform: `${c} translate(${dx * 0.55}px, ${dy * 0.35 - 18}px) scale(1)`, opacity: 1, offset: 0.55 },
          { transform: `${c} translate(${dx}px, ${dy}px) scale(0.5)`, opacity: 0.2 },
        ],
        { duration: ms, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)', fill: 'forwards' },
      );
      finish(el, anim, resolve);
    });
  }

  /** Drops everything on screen at once (a tap skipped the sequence). */
  export function clear(): void {
    parts.length = 0;
    for (const { el, anim } of [...live]) {
      anim.cancel();
      el.remove();
    }
    live.clear();
  }
</script>

<canvas bind:this={canvas} class="fxc" aria-hidden="true"></canvas>
<div bind:this={floaters} class="floaters" aria-hidden="true"></div>

<style>
  .fxc { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 30; }
  .floaters { position: fixed; inset: 0; pointer-events: none; z-index: 31; overflow: hidden; }
  .floaters :global(.fl) {
    position: absolute; white-space: nowrap; color: var(--ink); will-change: transform, opacity;
    text-shadow: 0 2px 0 rgba(0, 0, 0, 0.55), 0 0 10px rgba(0, 0, 0, 0.6), -1px 0 0 rgba(0, 0, 0, 0.4), 1px 0 0 rgba(0, 0, 0, 0.4);
  }
  .floaters :global(.fl.p) { color: var(--pulpe); }
  .floaters :global(.fl.z) { color: var(--zeste); }
  .floaters :global(.fl.n) { color: var(--gold); }
  .floaters :global(.fl.w) { color: var(--ink); font-family: var(--font); font-weight: 800; }
</style>
