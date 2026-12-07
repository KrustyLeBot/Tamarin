<script lang="ts">
  // Night canopy: only CSS and SVG, animated with transform and opacity.
  const flies = Array.from({ length: 11 }, (_, i) => ({
    x: (i * 37 + 11) % 100, y: (i * 53 + 17) % 90, d: 7 + ((i * 3) % 6), s: -(i * 1.7), z: 3 + (i % 3),
  }));
</script>

<div class="backdrop" aria-hidden="true">
  <div class="moon"></div>
  <svg class="canopy top" viewBox="0 0 400 220" preserveAspectRatio="xMidYMin slice">
    <path d="M0 0H400V70C380 110 350 90 330 130C310 170 280 140 262 100C240 150 205 120 185 160C165 200 130 150 112 110C90 150 55 120 40 150C22 175 8 140 0 120Z" fill="#071810" />
    <path d="M0 0H400V40C372 70 340 52 318 88C296 118 270 92 250 62C226 100 196 80 176 112C150 140 124 100 104 74C80 104 46 80 24 100C12 110 6 90 0 84Z" fill="#0a2016" />
  </svg>
  <svg class="canopy bottom" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice">
    <path d="M0 200V90C25 60 45 100 75 70C100 45 130 95 160 60C190 30 215 80 250 55C285 30 310 85 340 60C365 42 385 70 400 55V200Z" fill="#071810" />
    <path d="M0 200V130C30 105 60 140 95 112C130 86 160 135 200 108C240 84 270 130 310 110C345 92 375 120 400 108V200Z" fill="#050f0a" />
  </svg>
  {#each flies as f, i (i)}
    <i class="fly" style="left:{f.x}%;top:{f.y}%;animation-duration:{f.d}s;animation-delay:{f.s}s;--z:{f.z}px"></i>
  {/each}
</div>

<style>
  .backdrop { position: absolute; inset: 0; overflow: hidden; background: linear-gradient(180deg, #0d2418 0%, #0a1d14 45%, #06120d 100%); pointer-events: none; }
  .moon { position: absolute; top: -90px; right: -70px; width: 340px; height: 340px; border-radius: 50%; background: radial-gradient(circle, rgba(255, 244, 214, 0.2), rgba(120, 190, 150, 0.08) 45%, transparent 70%); }
  .canopy { position: absolute; left: 0; width: 100%; height: 26%; }
  .top { top: 0; } .bottom { bottom: 0; height: 22%; }
  .fly { position: absolute; width: var(--z); height: var(--z); border-radius: 50%; background: #f7ffa8; box-shadow: 0 0 8px 2px rgba(247, 255, 168, 0.6); opacity: 0; animation: drift linear infinite; }
  @keyframes drift {
    0% { transform: translate3d(0, 0, 0); opacity: 0; }
    15% { opacity: 0.9; } 45% { opacity: 0.2; } 70% { opacity: 0.85; }
    100% { transform: translate3d(36px, -64px, 0); opacity: 0; }
  }
  @media (prefers-reduced-motion: reduce) { .fly { animation: none; opacity: 0.3; } }
</style>
