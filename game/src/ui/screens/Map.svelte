<script lang="ts">
  import { bossDef, branchQuota, branchReward } from '../../core';
  import { game } from '../../state/game.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import Header from '../components/Header.svelte';
  import Rich from '../components/Rich.svelte';
  import TotemSheet from '../hud/TotemSheet.svelte';
  import TotemRow from '../hud/TotemRow.svelte';
  import { fmt } from '../fmt';
  import { useRun } from '../useRun';

  const rs = useRun((r) => r.phase === 'map');
  const run = $derived(rs.run);
  const boss = $derived(bossDef(run.boss));
  let slot = $state<number | null>(null);
  const names = ['Branche basse', 'Branche haute', 'Cime'];
</script>

<div class="map">
  <Header title="Étage {run.etage}{run.endless ? ' ∞' : ''}" noix={run.noix} />
  <div class="path">
    {#each [2, 1, 0] as i (i)}
      {@const state = i < run.branch ? 'done' : i === run.branch ? 'now' : 'next'}
      <div class="stop {state}" class:boss={i === 2}>
        <div class="medal">
          {#if i === 2}<Art name={boss.art} size={52} />{:else if state === 'done'}<span class="tick">✓</span>{:else}<span class="idx num">{i + 1}</span>{/if}
        </div>
        <div class="body">
          <div class="t">{i === 2 ? boss.name : names[i]}<small>Branche {i + 1}/3</small></div>
          {#if i === 2}<div class="rule"><Rich text={boss.desc} /></div>{/if}
          <div class="meta">
            <span class="q"><span class="cap">Quota</span> <b class="num nectar">{fmt(branchQuota(run, i))}</b></span>
            <span class="r"><Art name="chestnut" size={20} /> <b class="num noix">+{branchReward(run, i)}</b></span>
          </div>
        </div>
      </div>
    {/each}
  </div>
  <div class="foot">
    <TotemRow {run} badges={{}} hidden={{}} disabled={false} onselect={(s) => (slot = s)} onmove={(from, to) => game.dispatch({ a: 'moveTotem', from, to })} />
    <div class="cta"><Button size="l" full onclick={() => game.dispatch({ a: 'start' })}>Grimper</Button></div>
  </div>
</div>
{#if slot !== null}<TotemSheet {run} {slot} onclose={() => (slot = null)} />{/if}

<style>
  .map { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: var(--safe-top); }
  .path { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 18px; padding: 0 20px; position: relative; }
  .path::before { content: ''; position: absolute; left: 53px; top: 14%; bottom: 14%; width: 6px; border-radius: 3px; background: repeating-linear-gradient(180deg, rgba(94, 224, 138, 0.35) 0 10px, transparent 10px 18px); }
  .stop { position: relative; display: flex; gap: 14px; align-items: center; padding: 12px 14px 12px 12px; border-radius: 22px; background: var(--panel); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 5px 0 rgba(0, 0, 0, 0.28); }
  .stop.next { opacity: 0.55; }
  .stop.done { opacity: 0.75; }
  .stop.now { box-shadow: inset 0 0 0 2.5px var(--gold), 0 0 24px rgba(255, 201, 74, 0.25), 0 5px 0 rgba(0, 0, 0, 0.28); animation: glow 1.6s ease-in-out infinite alternate; }
  .stop.boss { background: linear-gradient(180deg, rgba(84, 24, 34, 0.8), rgba(48, 16, 22, 0.85)); }
  .stop.boss.now { box-shadow: inset 0 0 0 2.5px var(--danger), 0 0 24px rgba(255, 90, 106, 0.3), 0 5px 0 rgba(0, 0, 0, 0.28); }
  @keyframes glow { to { transform: scale(1.015); } }
  .medal { width: 62px; height: 62px; flex: none; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle at 35% 30%, #2f6a4a, #153324); box-shadow: inset 0 0 0 3px rgba(255, 244, 214, 0.18), 0 4px 0 rgba(0, 0, 0, 0.3); }
  .tick { font-size: 30px; color: var(--leaf); font-weight: 800; }
  .idx { font-size: 32px; color: var(--ink); }
  .body { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .t { font-family: var(--font-display); font-size: 21px; line-height: 1.05; display: flex; flex-direction: column; }
  .t small { font-family: var(--font); font-size: 12px; color: var(--ink-faint); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
  .rule { font-size: 14px; line-height: 1.2; }
  .meta { display: flex; gap: 16px; align-items: center; margin-top: 2px; }
  .q, .r { display: flex; align-items: center; gap: 5px; }
  .cap { font-size: 12px; font-weight: 800; letter-spacing: 0.08em; color: var(--ink-faint); text-transform: uppercase; }
  .meta b { font-size: 22px; font-weight: 400; }
  .nectar { color: var(--gold); }
  .foot { flex: none; }
  .cta { padding: 4px 24px calc(18px + var(--safe-bottom)); }
</style>
