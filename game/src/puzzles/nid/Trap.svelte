<!-- A deadly cell: a red spider web with its spider. -->
<script lang="ts">
  const base = import.meta.env.BASE_URL;
  const spokes = Array.from({ length: 8 }, (_, i) => {
    const a = (Math.PI / 4) * i;
    return `M32 32L${(32 + 26 * Math.cos(a)).toFixed(1)} ${(32 + 26 * Math.sin(a)).toFixed(1)}`;
  }).join('');
  const ring = (r: number) =>
    Array.from({ length: 8 }, (_, i) => {
      const a = (Math.PI / 4) * i;
      return `${i ? 'L' : 'M'}${(32 + r * Math.cos(a)).toFixed(1)} ${(32 + r * Math.sin(a)).toFixed(1)}`;
    }).join('') + 'Z';
</script>

<svg viewBox="0 0 64 64" aria-hidden="true">
  <circle cx="32" cy="32" r="27" fill="rgba(120, 12, 28, 0.7)" stroke="#ff5a6a" stroke-width="2" />
  <g fill="none" stroke="#ff9aa4" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <path d={spokes} />
    <path d={ring(9)} />
    <path d={ring(16)} />
    <path d={ring(23)} />
  </g>
  <image class="spider" href="{base}art/spider.png" x="19" y="19" width="26" height="26" />
</svg>

<style>
  svg { display: block; width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 0 6px rgba(255, 90, 106, 0.55)); }
  .spider { transform-origin: 32px 32px; animation: bob 1.8s ease-in-out infinite alternate; }
  @keyframes bob { from { transform: translateY(-1.5px) rotate(-6deg); } to { transform: translateY(1.5px) rotate(6deg); } }
  @media (prefers-reduced-motion: reduce) { .spider { animation: none; } }
</style>
