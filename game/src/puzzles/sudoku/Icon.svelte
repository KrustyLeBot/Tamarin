<script lang="ts">
  let { name }: { name: 'undo' | 'pencil' | 'sparkles' | 'bulb' | 'eraser' | 'restart' | 'check' } = $props();
</script>

<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  {#if name === 'undo'}
    <path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  {:else if name === 'pencil'}
    <path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z" /><path d="M14.5 6.5l3 3" />
  {:else if name === 'sparkles'}
    <path d="M10 3l1.7 4.6L16 9.3l-4.3 1.7L10 15.6 8.3 11 4 9.3l4.3-1.7z" /><path d="M18 14l.8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8z" />
  {:else if name === 'bulb'}
    <path d="M9 18h6" /><path d="M10 21h4" /><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z" />
  {:else if name === 'eraser'}
    <path d="M7 20h12" /><path d="M5.5 14.5l8-8a2.1 2.1 0 0 1 3 0l2 2a2.1 2.1 0 0 1 0 3l-7 7H8.5z" /><path d="M9 11l5 5" />
  {:else if name === 'restart'}
    <path d="M4 12a8 8 0 1 0 2.5-5.8" /><path d="M4 4v4.5h4.5" />
  {:else}
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  {/if}
</svg>
