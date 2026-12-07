<script lang="ts">
  import { bossDef, type RunState } from '../../core';
  import Art from '../components/Art.svelte';
  import Num from '../components/Num.svelte';
  import Rich from '../components/Rich.svelte';
  import { fmt } from '../fmt';

  let { run, score, days }: { run: RunState; score: number; days: number } = $props();

  const b = $derived(run.b!);
  const boss = $derived(b.boss ? bossDef(b.boss) : null);
  const pct = $derived(Math.min(1, score / b.quota));
  const over = $derived(score >= b.quota);
  let barEl: HTMLElement;
  let bossEl: HTMLElement | undefined = $state();

  export function el(name: 'quota' | 'boss'): HTMLElement | null {
    return name === 'quota' ? barEl : (bossEl ?? null);
  }

  export function pulseBoss(): void {
    bossEl?.animate(
      [{ transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(255,90,106,0.0)' }, { transform: 'scale(1.04)', boxShadow: '0 0 22px 4px rgba(255,90,106,0.55)', offset: 0.35 }, { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(255,90,106,0)' }],
      { duration: 520, easing: 'ease-out' },
    );
  }
</script>

<div class="quota">
  <div class="line">
    <div bind:this={barEl} class="bar" class:over data-tuto="quota">
      <div class="fill" style="transform:scaleX({pct})"></div>
      <div class="txt num"><Num value={score} duration={600} /> <span class="sep">/</span> {fmt(b.quota)}</div>
    </div>
    <div class="days" class:last={days <= 1} data-tuto="days" aria-label="Jours restants : {days}">
      <Art name="hourglass_not_done" size={20} />{#key days}<b class="num">{days}</b>{/key}<small>{days > 1 ? 'jours' : 'jour'}</small>
    </div>
  </div>
  {#if boss}
    <div bind:this={bossEl} class="boss">
      <Art name={boss.art} size={38} />
      <div class="info"><b>{boss.name}</b><span class="rule"><Rich text={boss.desc} /></span></div>
    </div>
  {/if}
</div>

<style>
  .quota { padding: 0 12px; display: flex; flex-direction: column; gap: 6px; }
  .line { display: flex; gap: 8px; align-items: center; }
  .days { flex: none; height: 30px; padding: 0 11px 0 7px; border-radius: 15px; display: flex; align-items: center; gap: 4px; background: rgba(0, 0, 0, 0.4); box-shadow: inset 0 0 0 1.5px var(--panel-line); }
  .days b { font-size: 19px; color: var(--ink); animation: dpop 0.35s var(--ease-back); }
  .days small { font-size: 11.5px; font-weight: 800; color: var(--ink-dim); }
  .days.last b { color: var(--danger); }
  @keyframes dpop { from { transform: scale(1.5); } }
  .bar { flex: 1; min-width: 0; position: relative; height: 28px; border-radius: 14px; overflow: hidden; background: rgba(0, 0, 0, 0.45); box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.5), 0 0 0 1.5px var(--panel-line); }
  .fill { position: absolute; inset: 0; transform-origin: left center; background: linear-gradient(180deg, #ffe08a, var(--gold) 50%, var(--gold-deep)); border-radius: 14px; transition: transform 0.7s var(--ease-out); }
  .over .fill { animation: glow 1.1s ease-in-out infinite alternate; }
  @keyframes glow { from { filter: brightness(1); } to { filter: brightness(1.35) saturate(1.2); } }
  .txt { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 4px; font-size: 17px; color: #fff; text-shadow: 0 1px 0 rgba(0, 0, 0, 0.8), 0 0 6px rgba(0, 0, 0, 0.7); }
  .sep { opacity: 0.6; }
  .boss { display: flex; align-items: center; gap: 10px; padding: 5px 12px 5px 8px; border-radius: 14px; background: linear-gradient(180deg, rgba(90, 24, 34, 0.7), rgba(52, 16, 22, 0.78)); box-shadow: inset 0 0 0 1.5px rgba(255, 90, 106, 0.45), 0 3px 0 rgba(0, 0, 0, 0.3); }
  .info { display: flex; flex-direction: column; min-width: 0; line-height: 1.12; }
  .info b { font-family: var(--font-display); font-weight: 400; font-size: 15px; color: #ffb3bb; }
  .rule { font-size: 12.5px; }
</style>
