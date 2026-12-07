<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fade, fly } from 'svelte/transition';
  import { pushModal } from '../modals';

  let { onclose, title, children, dismissible = true }: { onclose: () => void; title?: string; children: Snippet; dismissible?: boolean } = $props();

  $effect(() => pushModal(() => dismissible && onclose()));
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
</script>

<div class="scrim" role="presentation" transition:fade|global={{ duration: 160 }} onpointerdown={() => dismissible && onclose()}>
  <div
    class="sheet"
    role="dialog"
    tabindex="-1"
    aria-label={title}
    transition:fly|global={{ y: reduce ? 0 : 340, duration: 240, opacity: 1 }}
    onpointerdown={(e) => e.stopPropagation()}
  >
    <div class="grip"></div>
    {#if title}<h2>{title}</h2>{/if}
    {@render children()}
  </div>
</div>

<style>
  .scrim { position: fixed; inset: 0; z-index: 50; display: flex; align-items: flex-end; justify-content: center; background: rgba(2, 8, 5, 0.66); }
  .sheet {
    width: min(100%, 480px); max-height: 88dvh; overflow: auto; padding: 8px 18px calc(18px + var(--safe-bottom));
    border-radius: 26px 26px 0 0; background: linear-gradient(180deg, #1b3d2b, #12281d);
    border: 1px solid var(--panel-line); border-bottom: 0; box-shadow: 0 -10px 40px rgba(0, 0, 0, 0.5);
    touch-action: pan-y;
  }
  .grip { width: 44px; height: 5px; border-radius: 3px; background: var(--panel-line); margin: 4px auto 10px; }
  h2 { margin: 0 0 12px; font-family: var(--font-display); font-weight: 400; font-size: 24px; text-align: center; }
</style>
