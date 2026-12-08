<script lang="ts">
  import { audio } from '../../audio';
  import { currentStreak } from '../../meta/daily';
  import { count, formatTime } from '../../meta/format';
  import { game, type PlaySession } from '../../state/game.svelte';
  import Button from '../components/Button.svelte';
  import Modal from '../components/Modal.svelte';
  import Stars from '../components/Stars.svelte';
  import HowToPlay from '../meta/HowToPlay.svelte';
  import SettingsToggles from '../meta/SettingsToggles.svelte';

  let { session }: { session: PlaySession } = $props();
  const def = $derived(session.def);
  const Puzzle = $derived(def.Play);
  const difficulty = $derived(def.difficulties.find((d) => d.id === session.difficulty));
  const title = $derived(session.date ? `${def.name} · Puzzle du jour` : `${def.name} · ${difficulty?.name ?? ''} · ${(session.n ?? 0) + 1}`);
  const won = $derived(game.won);
  let help = $state(false);

  const streak = $derived(currentStreak(game.profile, game.today));
</script>

<div class="shell" style="--c:{def.color}">
  <div class="hd">
    <button class="ib" aria-label="Retour" onclick={() => { audio.sfx('click'); game.back(); }}>
      <svg viewBox="0 0 24 24" width="24" height="24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
    <h2>{title}</h2>
    <button class="ib" aria-label="Pause" onclick={() => { audio.sfx('click'); game.pauseOpen = true; }}>
      <svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" /></svg>
    </button>
  </div>
  <div class="stage">
    {#key `${session.seed}#${session.nonce}`}
      <Puzzle
        seed={session.seed}
        difficulty={session.difficulty}
        saved={session.saved}
        paused={game.pauseOpen || won !== null}
        onsave={(s) => game.onsave(s)}
        ondone={(r) => game.ondone(r)}
      />
    {/key}
  </div>
</div>

{#if game.pauseOpen && !won}
  <Modal title="Pause" onclose={() => (game.pauseOpen = false)}>
    <div class="col">
      <Button full onclick={() => (game.pauseOpen = false)}>Reprendre</Button>
      <Button full variant="secondary" onclick={() => (help = true)}>Comment jouer</Button>
      <div class="opts"><SettingsToggles /></div>
      <Button full variant="ghost" onclick={() => game.back()}>Quitter</Button>
    </div>
  </Modal>
{/if}
{#if help}<HowToPlay title={def.name} rules={def.rules} onclose={() => (help = false)} />{/if}

{#if won}
  <Modal dismissible={false} onclose={() => {}}>
    <div class="win">
      <h2>Bravo !</h2>
      <Stars value={won.result.stars} size={52} pop />
      {#if won.result.timeMs > 0}<p class="time">Temps : <b class="num">{formatTime(won.result.timeMs)}</b></p>{/if}
      {#if session.date}
        <p class="note">
          {#if won.firstDaily}Série : <b>{count(streak, 'jour', 'jours')}</b>{:else}Seul le premier résultat du jour est retenu.{/if}
        </p>
      {/if}
      <div class="btns">
        {#if game.nextGrid !== null}<Button size="l" full onclick={() => game.next()}>Suivant</Button>{/if}
        <Button variant={game.nextGrid !== null ? 'secondary' : 'primary'} size={game.nextGrid !== null ? 'm' : 'l'} full onclick={() => game.replay()}>Rejouer</Button>
        <Button variant="ghost" full onclick={() => game.back()}>Retour</Button>
      </div>
    </div>
  </Modal>
{/if}

<style>
  .shell { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: var(--safe-top); }
  .hd { height: 56px; flex: none; display: grid; grid-template-columns: 52px 1fr 52px; align-items: center; padding: 0 8px; border-bottom: 3px solid color-mix(in srgb, var(--c) 55%, transparent); }
  h2 { margin: 0; text-align: center; font-family: var(--font-display); font-weight: 400; font-size: 19px; line-height: 1.1; text-shadow: 0 2px 0 rgba(0, 0, 0, 0.4); }
  .ib { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; background: rgba(255, 244, 214, 0.07); box-shadow: 0 3px 0 rgba(0, 0, 0, 0.25); }
  .ib:active { transform: translateY(2px); box-shadow: 0 1px 0 rgba(0, 0, 0, 0.25); }
  .stage { position: relative; flex: 1; min-height: 0; }
  .col { display: flex; flex-direction: column; gap: 12px; padding-bottom: 6px; }
  .opts { padding: 2px 8px; border-radius: 18px; background: rgba(0, 0, 0, 0.2); }
  .win { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 6px 0 6px; }
  .win h2 { font-size: 34px; color: var(--gold); text-shadow: 0 4px 0 var(--gold-deep); }
  .win p { margin: 0; font-size: 17px; font-weight: 700; color: var(--ink-dim); text-align: center; }
  .win p b { color: var(--ink); }
  .time { margin-top: 6px !important; }
  .btns { width: 100%; display: flex; flex-direction: column; gap: 10px; margin-top: 10px; }
</style>
