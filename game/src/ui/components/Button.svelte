<script lang="ts">
  import type { Snippet } from 'svelte';
  import { audio } from '../../audio';

  let {
    variant = 'primary', size = 'm', disabled = false, full = false, sound = 'click', onclick, children, label,
  }: {
    variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
    size?: 's' | 'm' | 'l';
    disabled?: boolean;
    full?: boolean;
    sound?: 'click' | 'buy' | 'sell' | 'reroll' | 'pack' | 'none';
    onclick?: (e: MouseEvent) => void;
    children: Snippet;
    label?: string;
  } = $props();

  function handle(e: MouseEvent) {
    if (disabled) return;
    if (sound !== 'none') audio.sfx(sound);
    onclick?.(e);
  }
</script>

<button class="btn {variant} {size}" class:full class:disabled aria-label={label} aria-disabled={disabled} onclick={handle}>
  <span class="face">{@render children()}</span>
</button>

<style>
  .btn {
    --c: var(--gold); --d: var(--gold-deep); --t: #3a2600;
    position: relative; display: inline-block; min-height: 48px; min-width: 48px; padding: 0 0 6px; border-radius: 16px;
    background: var(--d); color: var(--t); font-family: var(--font-display); font-size: 18px; letter-spacing: 0.02em;
    transition: transform 0.08s var(--ease-out), filter 0.15s;
  }
  .face {
    display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; padding: 0 20px; border-radius: 16px;
    background: linear-gradient(180deg, color-mix(in srgb, var(--c) 80%, #fff) 0%, var(--c) 45%);
    box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.35), 0 8px 14px rgba(0, 0, 0, 0.3);
    transform: translateY(0); transition: transform 0.08s var(--ease-out);
    white-space: nowrap;
  }
  .btn:active:not(.disabled) .face { transform: translateY(5px); box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.25), 0 2px 4px rgba(0, 0, 0, 0.3); }
  .btn:active:not(.disabled) { padding-bottom: 6px; }
  .s { min-height: 40px; font-size: 15px; } .s .face { min-height: 40px; padding: 0 14px; border-radius: 13px; }
  .l { font-size: 22px; } .l .face { min-height: 58px; padding: 0 28px; border-radius: 18px; }
  .full { display: block; width: 100%; }
  .secondary { --c: #2f6a4a; --d: #143626; --t: var(--ink); }
  .danger { --c: #ef5a68; --d: #9a2433; --t: #fff; }
  .ghost { --c: transparent; --d: transparent; --t: var(--ink-dim); }
  .ghost .face { background: transparent; box-shadow: inset 0 0 0 2px var(--panel-line); }
  .disabled { filter: grayscale(0.85) brightness(0.65); cursor: default; }
</style>
