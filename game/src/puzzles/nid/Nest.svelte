<!-- The goal: a warm woven nest with eggs, under a soft glow. -->
<script lang="ts"></script>

<svg viewBox="0 0 64 64" aria-hidden="true">
  <defs>
    <radialGradient id="nest-glow" cx="50%" cy="55%" r="50%">
      <stop offset="0" stop-color="#ffe08a" stop-opacity="0.85" />
      <stop offset="0.6" stop-color="#ffc94a" stop-opacity="0.25" />
      <stop offset="1" stop-color="#ffc94a" stop-opacity="0" />
    </radialGradient>
  </defs>
  <circle class="glow" cx="32" cy="34" r="31" fill="url(#nest-glow)" />
  <ellipse cx="32" cy="42" rx="23" ry="13" fill="#5a3a1c" />
  <ellipse cx="32" cy="37" rx="20" ry="10.5" fill="#2d1c0e" />
  <ellipse cx="26.5" cy="36" rx="5.2" ry="6.4" fill="#fff3d0" />
  <ellipse cx="37.5" cy="37" rx="5" ry="6.2" fill="#ffe7a8" />
  <path d="M9 38Q32 62 55 38" fill="none" stroke="#b9803d" stroke-width="5" stroke-linecap="round" />
  <path d="M12 42Q32 60 52 42" fill="none" stroke="#8a5a2b" stroke-width="3.4" stroke-linecap="round" />
  <path d="M10 36Q14 31 20 33M54 36Q50 31 44 33M18 48Q32 55 46 48" fill="none" stroke="#e0a458" stroke-width="2.6" stroke-linecap="round" />
</svg>

<style>
  svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .glow { transform-origin: 32px 34px; animation: nestglow 2.4s ease-in-out infinite alternate; }
  @keyframes nestglow { from { opacity: 0.55; transform: scale(0.94); } to { opacity: 1; transform: scale(1.06); } }
  @media (prefers-reduced-motion: reduce) { .glow { animation: none; } }
</style>
