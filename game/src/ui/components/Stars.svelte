<script lang="ts">
  // Three stars, `value` of them lit. With `pop` they light up one after the other.
  let { value, size = 16, pop = false, total = 3 }: { value: number; size?: number; pop?: boolean; total?: number } = $props();
</script>

<span class="stars" style="--sz:{size}px" aria-label="{value} sur {total} étoiles">
  {#each Array.from({ length: total }, (_, i) => i) as i (i)}
    <svg class="star" class:on={i < value} class:pop={pop && i < value} style="animation-delay:{i * 260 + 200}px" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.6l2.9 6.1 6.7.8-4.9 4.6 1.3 6.6L12 17.4l-6 3.3 1.3-6.6L2.4 9.5l6.7-.8z" stroke-linejoin="round" />
    </svg>
  {/each}
</span>

<style>
  .stars { display: inline-flex; gap: calc(var(--sz) * 0.12); line-height: 0; }
  .star { width: var(--sz); height: var(--sz); fill: rgba(0, 0, 0, 0.3); stroke: rgba(255, 244, 214, 0.18); stroke-width: 1.4; }
  .star.on { fill: var(--gold); stroke: var(--gold-deep); filter: drop-shadow(0 1px 0 rgba(0, 0, 0, 0.35)); }
  .star.pop { opacity: 0; animation: starpop 0.5s var(--ease-back) forwards; }
  @keyframes starpop { 0% { opacity: 0; transform: scale(2.4) rotate(-30deg); } 60% { opacity: 1; } 100% { opacity: 1; transform: scale(1) rotate(0); } }
  @media (prefers-reduced-motion: reduce) { .star.pop { animation-duration: 0.01s; } }
</style>
