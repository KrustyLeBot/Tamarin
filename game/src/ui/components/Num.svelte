<script lang="ts">
  import { untrack } from 'svelte';
  import { fmt } from '../fmt';

  let { value, format = fmt, duration = 420, class: cls = '' }: { value: number; format?: (n: number) => string; duration?: number; class?: string } = $props();

  let text = $state(untrack(() => format(value)));
  let cur = untrack(() => value);
  let raf = 0;

  $effect(() => {
    const to = value;
    const from = cur;
    cancelAnimationFrame(raf);
    if (from === to || duration <= 0) {
      cur = to;
      text = format(to);
      return;
    }
    const t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      cur = from + (to - from) * e;
      text = format(k >= 1 ? to : cur);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  });
</script>

<span class="num {cls}">{text}</span>
