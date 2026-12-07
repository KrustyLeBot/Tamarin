<script lang="ts">
  import { fly } from 'svelte/transition';
  import { update } from '../../state/update.svelte';
  import Button from '../components/Button.svelte';

  let { variant = 'card' }: { variant?: 'card' | 'strip' } = $props();
  const s = $derived(update.state);
  const show = $derived(update.supported && s.showBanner && (s.phase === 'available' || s.phase === 'downloading' || s.phase === 'ready' || (s.phase === 'failed' && s.build !== undefined)));
  const pct = $derived(Math.round(Math.max(0, Math.min(1, s.progress ?? 0)) * 100));
</script>

{#if show}
  <div class="ub {variant}" role="status" transition:fly|global={{ y: -16, duration: 220 }}>
    <div class="msg">
      {#if s.phase === 'available'}
        <b>Mise à jour disponible — build {s.build}</b>
      {:else if s.phase === 'downloading'}
        <span class="trow"><b>Téléchargement du build {s.build}</b><span class="pct num">{pct} %</span></span>
        <span class="bar"><i style="width:{pct}%"></i></span>
      {:else if s.phase === 'ready'}
        <b>Build {s.build} prêt à installer</b>
        {#if s.note}<small>{s.note}</small>{/if}
      {:else}
        <b>Échec de la mise à jour</b>
        <small>{s.message ?? 'Erreur inconnue'}</small>
      {/if}
    </div>
    <div class="acts">
      {#if s.phase === 'available'}
        <Button size="s" onclick={() => update.act('download')}>Mettre à jour</Button>
        <Button size="s" variant="ghost" onclick={() => update.act('later')}>Plus tard</Button>
      {:else if s.phase === 'downloading'}
        <Button size="s" variant="secondary" onclick={() => update.act('cancel')}>Annuler</Button>
      {:else if s.phase === 'ready'}
        <Button size="s" onclick={() => update.act('install')}>Installer</Button>
      {:else}
        <Button size="s" onclick={() => update.act('download')}>Réessayer</Button>
        <Button size="s" variant="ghost" onclick={() => update.act('later')}>Plus tard</Button>
      {/if}
    </div>
  </div>
{/if}

<style>
  .ub { display: flex; align-items: center; gap: 10px; background: linear-gradient(180deg, #1f4a33, #153324); border-radius: 18px; box-shadow: inset 0 0 0 2px rgba(255, 201, 74, 0.45), 0 5px 0 rgba(0, 0, 0, 0.28); }
  .card { flex-direction: column; align-items: stretch; padding: 12px 14px 14px; gap: 10px; }
  .strip { padding: 6px 8px 6px 14px; border-radius: 16px; background: rgba(16, 40, 28, 0.96); }
  .msg { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  b { font-size: 16px; line-height: 1.15; }
  .strip b { font-size: 14px; }
  small { font-size: 13px; color: var(--ink-dim); font-weight: 600; line-height: 1.2; }
  .strip small { display: none; }
  .acts { display: flex; gap: 8px; justify-content: flex-end; }
  .card .acts :global(.btn) { flex: 1; }
  .card .acts :global(.btn.s) { min-width: 0; }
  .card .acts :global(.face) { padding: 0 8px; }
  .strip .acts :global(.btn.ghost) { display: none; }
  .bar { height: 10px; border-radius: 5px; background: rgba(0, 0, 0, 0.4); overflow: hidden; box-shadow: inset 0 1px 0 rgba(0, 0, 0, 0.4); }
  .bar i { display: block; height: 100%; border-radius: 5px; background: linear-gradient(180deg, #ffe08a, var(--gold)); transition: width 0.25s linear; }
  .trow { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .pct { font-size: 16px; color: var(--gold); }
  .strip .msg { flex-direction: row; align-items: center; gap: 10px; }
  .strip .bar { flex: 1; min-width: 40px; }
  .strip.ub .msg b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
