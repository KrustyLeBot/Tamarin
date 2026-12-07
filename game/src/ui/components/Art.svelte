<script lang="ts">
  let { name, size = 40, alt = '', class: cls = '' }: { name: string; size?: number; alt?: string; class?: string } = $props();
  let failed = $state(false);
  $effect(() => {
    name;
    failed = false;
  });
</script>

{#if failed}
  <span class="ph {cls}" style="width:{size}px;height:{size}px;font-size:{size * 0.55}px" aria-hidden="true">?</span>
{:else}
  <img
    class={cls}
    src="{import.meta.env.BASE_URL}art/{name}.png"
    width={size}
    height={size}
    {alt}
    draggable="false"
    decoding="async"
    onerror={() => (failed = true)}
  />
{/if}

<style>
  img { display: block; object-fit: contain; pointer-events: none; flex: none; }
  .ph { display: inline-grid; place-items: center; border-radius: 50%; background: var(--bg-3); color: var(--ink-faint); font-family: var(--font-display); flex: none; }
</style>
