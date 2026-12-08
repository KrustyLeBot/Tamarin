<script lang="ts">
  let { kind }: { kind: 1 | 2 } = $props();
</script>

<svg viewBox="0 0 24 24" aria-hidden="true" class={kind === 1 ? 'sun' : 'moon'}>
  {#if kind === 1}
    <g class="rays" stroke-width="2" stroke-linecap="round">
      {#each [0, 45, 90, 135, 180, 225, 270, 315] as a (a)}
        <line x1="12" y1="2.2" x2="12" y2="4.6" transform="rotate({a} 12 12)" />
      {/each}
    </g>
    <circle cx="12" cy="12" r="5.6" />
    <circle class="shine" cx="10.2" cy="10.2" r="1.9" />
  {:else}
    <path d="M20.6 14.2A9 9 0 1 1 9.8 3.4a7.2 7.2 0 0 0 10.8 10.8z" />
  {/if}
</svg>

<style>
  svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .sun circle { fill: var(--gold); }
  .sun .shine { fill: #fff3c4; opacity: 0.8; }
  .sun .rays { stroke: var(--gold); }
  .moon path { fill: var(--pulpe); }
</style>
