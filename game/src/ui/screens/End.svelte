<script lang="ts">
  import { onMount } from 'svelte';
  import { audio } from '../../audio';
  import { bossDef, troupeDef } from '../../core';
  import { game } from '../../state/game.svelte';
  import Fx from '../board/Fx.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import TotemCard from '../components/TotemCard.svelte';
  import { reducedMotion } from '../feedback';
  import { fmt } from '../fmt';
  import { ext, leaveRun, restartLike } from '../gameExt';
  import { useRun } from '../useRun';

  const rs = useRun((r) => r.phase === 'won' || r.phase === 'lost');
  const run = $derived(rs.run);
  const won = $derived(run.phase === 'won');
  const killer = $derived(!won && run.b?.boss ? bossDef(run.b.boss) : null);
  const missing = $derived(run.b ? Math.max(0, run.b.quota - run.b.score) : 0);
  const troupe = $derived(troupeDef(run.troupe));
  const etage = $derived(won ? run.etage - 1 : run.etage);
  let fx: Fx;

  /** A stat beats every earlier run of the history (the profile already counts this one first). */
  function record(key: 'bestFeast' | 'mostEaters', value: number): boolean {
    const hist = ext.profile?.history;
    if (!hist || hist.length < 2 || value <= 0) return false;
    return value > Math.max(...hist.slice(1).map((h) => h[key]));
  }

  const stats = $derived<{ k: string; v: string; rec: boolean }[]>([
    { k: 'Étage atteint', v: `${etage}`, rec: false },
    { k: 'Branches franchies', v: `${run.stats.branchesWon}`, rec: false },
    { k: 'Meilleur festin', v: `${fmt(run.stats.bestFeast)} nectar`, rec: record('bestFeast', run.stats.bestFeast) },
    { k: 'Plus grand festin', v: `${run.stats.mostEaters} mangeur${run.stats.mostEaters > 1 ? 's' : ''}`, rec: record('mostEaters', run.stats.mostEaters) },
    { k: 'Fruits mangés', v: fmt(run.stats.fruitsEaten), rec: false },
    { k: 'Festins', v: `${run.stats.feasts}`, rec: false },
    { k: 'Balancers utilisés', v: `${run.stats.tosses}`, rec: false },
    { k: 'Noix récoltées', v: fmt(run.stats.noixEarned), rec: false },
    { k: 'Nectar total', v: fmt(run.stats.totalScore), rec: false },
  ]);

  onMount(() => {
    audio.sfx(won ? 'climbWon' : 'lose');
    if (won && !reducedMotion()) {
      fx.confetti();
      const t = [setTimeout(() => fx.confetti(), 900), setTimeout(() => fx.confetti(), 1900)];
      return () => t.forEach(clearTimeout);
    }
  });
</script>

<div class="end" class:won>
  <div class="hero">
    {#if won}<div class="rays" aria-hidden="true"></div>{/if}
    {#if won}
      <img class="portrait" src="{import.meta.env.BASE_URL}art/troupe_{run.troupe}.svg" alt={troupe.name} width="150" height="150" draggable="false" />
    {:else if killer}
      <div class="killer"><Art name={killer.art} size={96} /></div>
    {:else}
      <div class="killer"><Art name="hourglass_not_done" size={84} /></div>
    {/if}
  </div>
  <h1 class:won>{won ? 'La cime est atteinte !' : 'Expédition perdue'}</h1>
  {#if won}
    <p class="sub">{troupe.name} dominent la canopée.</p>
  {:else if killer}
    <p class="sub"><b>{killer.name}</b> a eu raison de la troupe.</p>
    <p class="miss">Il manquait <b class="num">{fmt(missing)}</b> nectar</p>
  {:else}
    <p class="sub">Plus de jours avant le quota.</p>
    <p class="miss">Il manquait <b class="num">{fmt(missing)}</b> nectar</p>
  {/if}

  <div class="grid">
    {#each stats as s (s.k)}
      <div class="stat">
        <span class="k">{s.k}</span>
        <b class="num">{s.v}</b>
        {#if s.rec}<span class="rec">Nouveau record</span>{/if}
      </div>
    {/each}
  </div>

  {#if run.totems.length}
    <div class="totems">{#each run.totems as inst (inst.uid)}<div class="tc"><TotemCard {inst} {run} /></div>{/each}</div>
  {/if}

  <div class="cta">
    {#if won}
      <Button size="l" full onclick={() => game.dispatch({ a: 'continue' })}>Continuer en mode infini</Button>
      <Button variant="secondary" full onclick={leaveRun}>Terminer</Button>
    {:else}
      <Button size="l" full onclick={() => restartLike(run)}>Nouvelle expédition</Button>
      <Button variant="secondary" full onclick={leaveRun}>Accueil</Button>
    {/if}
  </div>
</div>
<Fx bind:this={fx} />

<style>
  .end { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: calc(var(--safe-top) + 20px) 20px calc(var(--safe-bottom) + 16px); overflow-y: auto; touch-action: pan-y; }
  .hero { position: relative; flex: none; width: 170px; height: 150px; display: grid; place-items: center; animation: pop 0.6s var(--ease-back); }
  .portrait { position: relative; filter: drop-shadow(0 8px 8px rgba(0, 0, 0, 0.5)); }
  .rays { position: absolute; width: 340px; height: 340px; left: 50%; top: 50%; margin: -170px 0 0 -170px; border-radius: 50%; background: repeating-conic-gradient(from 0deg, rgba(255, 224, 138, 0.28) 0 10deg, transparent 10deg 30deg); mask-image: radial-gradient(circle, #000 18%, transparent 62%); animation: spin 24s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .killer { filter: grayscale(0.7) brightness(0.8) drop-shadow(0 8px 8px rgba(0, 0, 0, 0.5)); animation: sink 0.8s ease-out; }
  @keyframes sink { from { transform: translateY(-20px) scale(1.3); opacity: 0; } }
  h1 { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 34px; text-align: center; line-height: 1.05; color: var(--danger); text-shadow: 0 4px 0 rgba(90, 20, 30, 0.8), 0 8px 16px rgba(0, 0, 0, 0.4); animation: pop 0.6s var(--ease-back) 0.1s backwards; }
  h1.won { color: var(--gold); text-shadow: 0 4px 0 var(--gold-deep), 0 0 28px rgba(255, 201, 74, 0.45), 0 8px 16px rgba(0, 0, 0, 0.4); }
  .sub { margin: 0; color: var(--ink-dim); font-weight: 700; text-align: center; }
  .sub b { color: #ffb3bb; }
  .miss { margin: 2px 0 0; padding: 4px 16px; border-radius: 14px; background: rgba(90, 20, 30, 0.45); font-weight: 800; font-size: 18px; box-shadow: inset 0 0 0 1.5px rgba(255, 90, 106, 0.4); }
  .miss b { color: var(--gold); font-weight: 400; font-size: 22px; }
  .grid { width: min(100%, 380px); display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 6px; }
  .stat { position: relative; display: flex; flex-direction: column; gap: 0; padding: 7px 12px 8px; border-radius: 16px; background: var(--panel); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 3px 0 rgba(0, 0, 0, 0.25); }
  .k { font-size: 12px; font-weight: 800; letter-spacing: 0.04em; color: var(--ink-faint); text-transform: uppercase; line-height: 1.15; }
  .stat b { font-size: 22px; font-weight: 400; color: var(--gold); line-height: 1.1; }
  .rec { position: absolute; top: -7px; right: 8px; padding: 1px 8px; border-radius: 9px; background: var(--leaf); color: #0a2a16; font-size: 10.5px; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; transform: rotate(3deg); box-shadow: 0 2px 0 rgba(0, 0, 0, 0.3); }
  .totems { display: flex; flex-wrap: wrap; gap: 6px; width: min(100%, 380px); justify-content: center; padding: 6px 0 8px; }
  .tc { width: 50px; }
  .cta { margin-top: auto; padding-top: 6px; width: min(100%, 380px); display: flex; flex-direction: column; gap: 10px; flex: none; }
  @keyframes pop { from { transform: scale(0.5); opacity: 0; } }
  @media (max-height: 790px) {
    .hero { height: 120px; width: 130px; }
    .portrait { width: 120px; height: 120px; }
    h1 { font-size: 30px; }
    .end { padding-top: calc(var(--safe-top) + 12px); gap: 6px; }
  }
</style>
