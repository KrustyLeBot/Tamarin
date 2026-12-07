<script lang="ts">
  import type { ScoreView } from '../board/hudapi';
  import Num from '../components/Num.svelte';
  import { fmt, fmtZeste } from '../fmt';

  let { view, minChain, bossHint = '' }: { view: ScoreView; minChain: number; bossHint?: string } = $props();

  let root: HTMLElement;
  let pulpeEl = $state<HTMLElement>();
  let zesteEl = $state<HTMLElement>();
  let nectarEl = $state<HTMLElement>();
  let labelEl = $state<HTMLElement>();

  export function el(name: 'pulpe' | 'zeste' | 'nectar' | 'score'): HTMLElement | null {
    return { pulpe: pulpeEl, zeste: zesteEl, nectar: nectarEl, score: root }[name] ?? null;
  }

  const KEYS = [{ transform: 'scale(1)' }, { transform: 'scale(1.28)', offset: 0.35 }, { transform: 'scale(1)' }];
  export function bump(which: 'pulpe' | 'zeste' | 'nectar' | 'label'): void {
    const target = { pulpe: pulpeEl, zeste: zesteEl, nectar: nectarEl, label: labelEl }[which];
    target?.animate(KEYS, { duration: 240, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)' });
  }

  /** Pulpe and Zeste crash into each other, then the nectar number takes over. */
  export function slam(): void {
    if (!pulpeEl || !zesteEl || !nectarEl) return;
    const gap = (zesteEl.getBoundingClientRect().left - pulpeEl.getBoundingClientRect().right) / 2 + 8;
    const opts = { duration: 300, easing: 'cubic-bezier(0.6, 0, 0.4, 1)' } as const;
    pulpeEl.animate([{ transform: 'translateX(0) scale(1)' }, { transform: `translateX(${gap}px) scale(1.2)`, offset: 0.55 }, { transform: 'translateX(0) scale(1)' }], opts);
    zesteEl.animate([{ transform: 'translateX(0) scale(1)' }, { transform: `translateX(${-gap}px) scale(1.2)`, offset: 0.55 }, { transform: 'translateX(0) scale(1)' }], opts);
    nectarEl.animate([{ transform: 'scale(1)' }, { transform: 'scale(1)', offset: 0.5 }, { transform: 'scale(1.6)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 560, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)' });
  }

  const nectar = $derived(view.nectar);
</script>

<div bind:this={root} class="score" class:live={view.mode === 'live'}>
  {#if view.mode === 'idle'}<div class="hint">Relie {minChain} fruits ou plus</div>{/if}
  <div class="inner" class:off={view.mode === 'idle'}>
    <div bind:this={labelEl} class="label">
      {#if view.label}<span class="lab">{view.label}</span>{/if}
      <span class="len">{view.length} {view.length > 1 ? 'fruits' : 'fruit'}</span>
      {#if bossHint === 'anaconda' && view.mode === 'live'}<span class="bh" class:bad={view.length < 5}>{view.length < 5 ? 'Zeste ÷2 : vise 5 fruits' : 'Seuil de 5 atteint'}</span>{/if}
      {#if bossHint === 'jaguar' && view.mode === 'live'}<span class="bh">Au moins autant que la précédente</span>{/if}
    </div>
    <div class="row">
      <div bind:this={pulpeEl} class="box p" data-tuto="pulpe"><span class="cap">PULPE</span><Num class="v" value={view.pulpe} format={fmt} duration={180} /></div>
      <span class="op">×</span>
      <div bind:this={zesteEl} class="box z" data-tuto="zeste"><span class="cap">ZESTE</span><Num class="v" value={view.zeste} format={fmtZeste} duration={180} /></div>
      <span class="op">=</span>
      <div bind:this={nectarEl} class="nect" data-tuto="nectar">{#if nectar !== null}<Num value={nectar} duration={500} />{:else}<span class="num dim">?</span>{/if}</div>
    </div>
  </div>
</div>

<style>
  .bh { font-size: 11.5px; font-weight: 800; color: #9be3a8; }
  .bh.bad { color: #ff8a97; }
  .score { position: relative; height: 76px; display: flex; flex-direction: column; justify-content: center; padding: 0 10px; }
  .inner.off { visibility: hidden; }
  .inner { display: flex; flex-direction: column; justify-content: center; }
  .hint { position: absolute; left: 0; right: 0; top: 0; bottom: 0; display: grid; place-items: center; text-align: center; color: var(--ink-faint); font-weight: 700; font-size: 15px; letter-spacing: 0.02em; }
  .label { height: 18px; display: flex; align-items: baseline; justify-content: center; gap: 6px; font-size: 13px; line-height: 1; }
  .lab { font-family: var(--font-display); font-size: 16px; color: var(--gold); }
  .len { color: var(--ink-dim); font-weight: 700; }
  .row { display: flex; align-items: center; justify-content: center; gap: 6px; height: 52px; }
  .box { position: relative; min-width: 86px; padding: 0 10px; height: 50px; border-radius: 13px; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1; box-shadow: 0 4px 0 rgba(0, 0, 0, 0.3); }
  .p { background: linear-gradient(180deg, #1a4a72, #123a5c); box-shadow: inset 0 0 0 2px var(--pulpe-deep), 0 4px 0 rgba(0, 0, 0, 0.3); color: var(--pulpe); }
  .z { background: linear-gradient(180deg, #6a3314, #532610); box-shadow: inset 0 0 0 2px var(--zeste-deep), 0 4px 0 rgba(0, 0, 0, 0.3); color: var(--zeste); }
  .cap { font-size: 9px; font-weight: 800; letter-spacing: 0.14em; opacity: 0.8; margin-top: 1px; }
  .box :global(.v) { font-size: 28px; margin-top: 1px; }
  .op { font-family: var(--font-display); font-size: 20px; color: var(--ink-faint); }
  .nect { flex: 1; min-width: 0; text-align: left; font-size: 42px; color: var(--gold); font-family: var(--font-display); text-shadow: 0 3px 0 rgba(0, 0, 0, 0.35), 0 0 18px rgba(255, 201, 74, 0.3); white-space: nowrap; transform-origin: left center; padding-left: 4px; }
  .dim { color: var(--ink-faint); }
</style>
