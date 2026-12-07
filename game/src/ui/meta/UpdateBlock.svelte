<script lang="ts">
  import { getInfo } from '../../platform/bridge';
  import { update } from '../../state/update.svelte';
  import Button from '../components/Button.svelte';

  const s = $derived(update.state);
  const build = $derived(update.supported && s.installedBuild ? s.installedBuild : getInfo().build);
  const pct = $derived(Math.round(Math.max(0, Math.min(1, s.progress ?? 0)) * 100));
</script>

<div class="blk">
  <div class="line"><span>Version installée</span><b class="num">{build ? `build ${build}` : 'développement'}</b></div>
  {#if !update.supported}
    <p class="note">Mises à jour disponibles dans l’application Android uniquement.</p>
  {:else}
    {#if s.phase === 'checking'}
      <div class="status"><span class="spin"></span> Recherche en cours…</div>
    {:else if s.phase === 'upToDate'}
      <div class="status ok">✓ Tamarin est à jour</div>
    {:else if s.phase === 'available'}
      <div class="status"><b>Build {s.build} disponible</b></div>
      <Button full onclick={() => update.act('download')}>Mettre à jour</Button>
    {:else if s.phase === 'downloading'}
      <div class="status"><b>Téléchargement du build {s.build}</b><span class="num pct">{pct} %</span></div>
      <span class="bar"><i style="width:{pct}%"></i></span>
      <Button full variant="secondary" onclick={() => update.act('cancel')}>Annuler</Button>
    {:else if s.phase === 'ready'}
      <div class="status"><b>Build {s.build} prêt à installer</b></div>
      {#if s.note}<p class="note warn">{s.note}</p>{/if}
      <Button full onclick={() => update.act('install')}>Installer</Button>
    {:else if s.phase === 'failed'}
      <p class="note err">{s.message ?? 'La mise à jour a échoué.'}</p>
      {#if s.build !== undefined}<Button full onclick={() => update.act('download')}>Réessayer</Button>{/if}
    {/if}
    {#if s.phase !== 'checking' && s.phase !== 'downloading' && s.phase !== 'ready'}
      <Button full variant="secondary" onclick={() => update.act('check')}>Rechercher une mise à jour</Button>
    {/if}
  {/if}
</div>

<style>
  .blk { display: flex; flex-direction: column; gap: 10px; }
  .line { display: flex; justify-content: space-between; align-items: baseline; font-weight: 700; font-size: 16px; }
  .line b { font-size: 19px; font-weight: 400; color: var(--gold); }
  .status { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 28px; font-size: 16px; font-weight: 700; color: var(--ink-dim); }
  .status b { color: var(--ink); }
  .status.ok { color: var(--leaf); justify-content: center; font-size: 17px; }
  .pct { color: var(--gold); font-size: 18px; }
  .note { margin: 0; font-size: 14px; line-height: 1.3; color: var(--ink-dim); font-weight: 600; text-align: center; }
  .note.warn { color: var(--gold); }
  .note.err { color: var(--danger); }
  .spin { width: 18px; height: 18px; border-radius: 50%; border: 3px solid rgba(255, 244, 214, 0.2); border-top-color: var(--gold); animation: spin 0.8s linear infinite; }
  .status:has(.spin) { justify-content: center; }
  .bar { height: 12px; border-radius: 6px; background: rgba(0, 0, 0, 0.4); overflow: hidden; }
  .bar i { display: block; height: 100%; border-radius: 6px; background: linear-gradient(180deg, #ffe08a, var(--gold)); transition: width 0.25s linear; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .spin { animation-duration: 2s; } }
</style>
