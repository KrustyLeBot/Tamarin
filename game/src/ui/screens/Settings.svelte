<script lang="ts">
  import { getInfo } from '../../platform/bridge';
  import { game } from '../../state/game.svelte';
  import Button from '../components/Button.svelte';
  import Confirm from '../meta/Confirm.svelte';
  import PageHeader from '../meta/PageHeader.svelte';
  import SettingsToggles from '../meta/SettingsToggles.svelte';
  import UpdateBlock from '../meta/UpdateBlock.svelte';
  import HowToPlay from '../tutorial/HowToPlay.svelte';

  const info = getInfo();
  let step = $state<0 | 1 | 2>(0);
  let help = $state(false);

  function wipe() {
    game.resetProgress();
    step = 0;
    game.toast('Progression effacée');
  }
</script>

<div class="col">
  <PageHeader title="Réglages" />
  <div class="body">
    <section class="card"><SettingsToggles /></section>

    <h3>Mise à jour</h3>
    <section class="card"><UpdateBlock /></section>

    <h3>Aide</h3>
    <section class="card"><Button variant="secondary" full onclick={() => (help = true)}>Comment jouer</Button></section>

    <h3>À propos</h3>
    <section class="card about">
      <div class="line"><span>Tamarin</span><b class="num">{info.build ? `build ${info.build}` : `version ${info.version}`}</b></div>
      <p>Images : <b>Fluent Emoji</b> de Microsoft (licence MIT).</p>
      <p>Polices : <b>Baloo 2</b> et <b>Lilita One</b> (licence OFL).</p>
    </section>

    <h3>Données</h3>
    <section class="card">
      <p class="warn">Efface les statistiques, succès, collection et le défi du jour. Les réglages sont conservés.</p>
      <Button variant="danger" full onclick={() => (step = 1)}>Effacer la progression</Button>
    </section>
  </div>
</div>

{#if help}<HowToPlay onclose={() => (help = false)} />{/if}
{#if step === 1}
  <Confirm title="Effacer la progression ?" text="Tous tes succès, statistiques et déblocages seront perdus." yes="Continuer" danger onyes={() => (step = 2)} onclose={() => (step = 0)} />
{:else if step === 2}
  <Confirm title="Vraiment tout effacer ?" text="Cette action est définitive : l’expédition en cours disparaît aussi." yes="Oui, tout effacer" no="Non, garder" danger onyes={wipe} onclose={() => (step = 0)} />
{/if}

<style>
  .col { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: var(--safe-top); }
  .body { flex: 1; min-height: 0; overflow-y: auto; touch-action: pan-y; padding: 0 16px calc(28px + var(--safe-bottom)); }
  h3 { margin: 18px 6px 8px; font-family: var(--font-display); font-weight: 400; font-size: 18px; color: var(--ink-dim); }
  .body > h3:first-of-type { margin-top: 14px; }
  .card { padding: 10px 16px; border-radius: 22px; background: var(--panel); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 5px 0 rgba(0, 0, 0, 0.28); display: flex; flex-direction: column; gap: 10px; }
  .card:first-child { padding: 6px 16px; }
  .about p { margin: 0; font-size: 15px; font-weight: 600; color: var(--ink-dim); line-height: 1.3; }
  .about p b { color: var(--ink); }
  .line { display: flex; justify-content: space-between; align-items: baseline; font-weight: 700; font-size: 16px; }
  .line b { font-size: 19px; font-weight: 400; color: var(--gold); }
  .warn { margin: 4px 0 0; font-size: 14px; font-weight: 600; color: var(--ink-dim); line-height: 1.3; }
</style>
