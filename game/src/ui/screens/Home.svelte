<script lang="ts">
  import { game } from '../../state/game.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';

  const hasRun = $derived(!!(game.run ?? game.saved));
  const resume = $derived(game.run ?? game.saved);
  let confirming = $state(false);

  function fresh() {
    if (hasRun && !confirming) {
      confirming = true;
      return;
    }
    game.newGame();
  }
</script>

<div class="home">
  <div class="logo">
    <Art name="monkey_face" size={116} />
    <h1>Tamarin</h1>
    <p>L’expédition dans la canopée</p>
  </div>
  <div class="menu">
    {#if hasRun}
      <Button size="l" full onclick={() => game.continueGame()}>Continuer</Button>
      {#if resume}<span class="resume">Étage {resume.etage} · Branche {resume.branch + 1}/3</span>{/if}
    {/if}
    <Button variant={hasRun ? 'secondary' : 'primary'} size="l" full onclick={fresh}>
      {confirming ? 'Abandonner la précédente ?' : 'Nouvelle expédition'}
    </Button>
  </div>
</div>

<style>
  .home { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: calc(var(--safe-top) + 12vh) 28px calc(var(--safe-bottom) + 9vh); }
  .logo { display: flex; flex-direction: column; align-items: center; gap: 4px; animation: bob 3.2s ease-in-out infinite; }
  h1 { margin: 6px 0 0; font-family: var(--font-display); font-weight: 400; font-size: 68px; line-height: 1; color: var(--gold); text-shadow: 0 5px 0 var(--gold-deep), 0 10px 18px rgba(0, 0, 0, 0.5); letter-spacing: 0.02em; }
  p { margin: 0; color: var(--ink-dim); font-weight: 700; font-size: 17px; }
  .menu { width: min(100%, 340px); display: flex; flex-direction: column; gap: 14px; align-items: stretch; }
  .resume { text-align: center; color: var(--ink-dim); font-weight: 700; margin-top: -6px; }
  @keyframes bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
  @media (prefers-reduced-motion: reduce) { .logo { animation: none; } }
</style>
