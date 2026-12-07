<script lang="ts">
  import { onMount } from 'svelte';
  import { audio } from '../../audio';
  import { bossDef } from '../../core';
  import { game } from '../../state/game.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import TotemCard from '../components/TotemCard.svelte';
  import { fmt } from '../fmt';
  import { useRun } from '../useRun';

  const rs = useRun((r) => r.phase === 'won' || r.phase === 'lost');
  const run = $derived(rs.run);
  const won = $derived(run.phase === 'won');
  const killer = $derived(run.b?.boss ? bossDef(run.b.boss) : null);
  const stats = $derived([
    ['Étage atteint', String(won ? run.etage - 1 : run.etage)],
    ['Branches franchies', String(run.stats.branchesWon)],
    ['Meilleure chaîne', fmt(run.stats.bestChain)],
    ['Plus longue chaîne', `${run.stats.longestChain} fruits`],
    ['Chaînes jouées', String(run.stats.chains)],
    ['Balancers utilisés', String(run.stats.tosses)],
    ['Noix récoltées', fmt(run.stats.noixEarned)],
  ]);

  onMount(() => audio.sfx(won ? 'climbWon' : 'lose'));
</script>

<div class="end">
  <div class="title">
    <Art name={won ? 'monkey_face' : 'ant'} size={84} />
    <h1 class:won>{won ? 'Sommet atteint !' : 'Expédition perdue'}</h1>
    <p>{won ? 'Les tamarins dominent la canopée.' : killer ? `${killer.name} a eu raison de la troupe.` : 'Plus de Cueillettes avant le quota.'}</p>
  </div>
  <div class="card">
    {#each stats as [k, v] (k)}<div class="row"><span>{k}</span><b class="num">{v}</b></div>{/each}
  </div>
  {#if run.totems.length}
    <div class="totems">{#each run.totems as inst (inst.uid)}<div class="tc"><TotemCard {inst} {run} /></div>{/each}</div>
  {/if}
  <div class="cta">
    {#if won}
      <Button size="l" full onclick={() => game.dispatch({ a: 'continue' })}>Continuer en mode infini</Button>
      <Button variant="secondary" full onclick={() => game.clearRun()}>Terminer l’expédition</Button>
    {:else}
      <Button size="l" full onclick={() => game.clearRun()}>Retour à l’accueil</Button>
    {/if}
  </div>
</div>

<style>
  .end { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; gap: 16px; padding: calc(var(--safe-top) + 5vh) 24px calc(var(--safe-bottom) + 20px); overflow-y: auto; touch-action: pan-y; }
  .title { display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; animation: pop 0.5s var(--ease-back); }
  h1 { margin: 4px 0 0; font-family: var(--font-display); font-weight: 400; font-size: 36px; color: var(--danger); text-shadow: 0 4px 0 rgba(90, 20, 30, 0.8), 0 8px 16px rgba(0, 0, 0, 0.4); }
  h1.won { color: var(--gold); text-shadow: 0 4px 0 var(--gold-deep), 0 8px 16px rgba(0, 0, 0, 0.4); }
  p { margin: 0; color: var(--ink-dim); font-weight: 700; }
  .card { width: min(100%, 380px); padding: 8px 18px; border-radius: 24px; background: var(--panel); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 6px 0 rgba(0, 0, 0, 0.28); }
  .row { display: flex; justify-content: space-between; align-items: baseline; padding: 9px 0; border-bottom: 1px dashed var(--panel-line); font-weight: 700; font-size: 16px; }
  .row:last-child { border: 0; }
  .row b { font-size: 21px; font-weight: 400; color: var(--gold); }
  .totems { display: flex; gap: 6px; width: min(100%, 380px); justify-content: center; padding-bottom: 8px; }
  .tc { width: 56px; }
  .cta { margin-top: auto; width: min(100%, 380px); display: flex; flex-direction: column; gap: 12px; }
  @keyframes pop { from { transform: scale(0.5); opacity: 0; } }
</style>
