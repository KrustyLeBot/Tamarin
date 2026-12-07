<script lang="ts">
  import { REG, troupeDef } from '../../core';
  import { addDays, canPlayDaily, dailySetup, dailyStatus } from '../../meta/daily';
  import { game } from '../../state/game.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import Modal from '../components/Modal.svelte';
  import Rich from '../components/Rich.svelte';
  import Confirm from './Confirm.svelte';
  import TroupePortrait from './TroupePortrait.svelte';

  let { onclose }: { onclose: () => void } = $props();

  const today = new Date();
  const st = $derived(dailyStatus(game.profile, today));
  const setup = $derived(dailySetup(st.key));
  const troupe = $derived(troupeDef(setup.troupe));
  const altDesc = $derived(setup.altitude > 0 ? REG.altitudes[setup.altitude - 1]?.desc : null);
  const playable = $derived(canPlayDaily(game.profile, today));
  const resume = $derived(game.resumable);
  const resumingToday = $derived(!!resume && game.dailyKeyOf(resume) === st.key);
  const hist = $derived(game.profile.daily.history);
  let confirming = $state(false);

  // Five weeks, Monday first, the last row being the current week.
  const weekday = (key: string): number => (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7;
  const cells = $derived.by(() => {
    const start = addDays(st.key, -weekday(st.key) - 28);
    return Array.from({ length: 35 }, (_, i) => {
      const key = addDays(start, i);
      const e = hist[key];
      return { key, day: Number(key.slice(8)), won: e?.won === true, played: !!e, today: key === st.key, future: key > st.key };
    });
  });

  function play() {
    if (resumingToday) {
      game.continueGame();
      onclose();
    } else if (resume) confirming = true;
    else launch();
  }
  function launch() {
    game.startRun({ mode: 'daily', ...setup });
    onclose();
  }
</script>

<Modal title="Défi du jour" {onclose}>
  <div class="wrap">
    <p class="intro">Une seule tentative par jour, la même ascension pour tout le monde. Ton résultat est inscrit au calendrier.</p>

    <div class="setup">
      <TroupePortrait art={troupe.art} size={68} />
      <div class="stxt">
        <b>{troupe.name}</b>
        <small>{troupe.species}</small>
        <span class="alt"><span class="chip num">Altitude {setup.altitude}</span>{#if altDesc}<span class="ad"><Rich text={altDesc} /></span>{/if}</span>
      </div>
    </div>

    <div class="streaks">
      <div class="st"><Art name="fire" size={32} /><span class="num v">{st.streak}</span><small>{st.streak > 1 ? 'jours de suite' : 'jour de suite'}</small></div>
      <div class="st"><Art name="trophy" size={32} /><span class="num v">{game.profile.daily.bestStreak}</span><small>meilleure série</small></div>
    </div>

    <div class="cal" aria-label="Calendrier des cinq dernières semaines">
      {#each ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as d, i (i)}<span class="dow">{d}</span>{/each}
      {#each cells as c (c.key)}
        <span class="day num" class:won={c.won} class:played={c.played && !c.won} class:today={c.today} class:future={c.future} aria-label={c.key}>{c.day}</span>
      {/each}
    </div>
    <div class="legend"><span><i class="dot won"></i>Gagné</span><span><i class="dot played"></i>Joué</span><span><i class="dot today"></i>Aujourd’hui</span></div>

    {#if playable}
      <Button size="l" full onclick={play}>{resumingToday ? 'Reprendre le défi' : 'Jouer'}</Button>
    {:else}
      <div class="done">
        <b>Fait ✓</b>
        <span>{st.entry?.won ? 'Ascension réussie' : `Étage ${st.entry?.etage}`} · meilleure chaîne {st.entry?.bestChain.toLocaleString('fr-FR') ?? 0}</span>
      </div>
      <Button size="l" full disabled>Revenez demain</Button>
    {/if}
  </div>
</Modal>

{#if confirming}
  <Confirm
    title="Abandonner l’expédition ?"
    text="Ton expédition en cours sera abandonnée et comptée comme perdue, pour lancer le défi du jour."
    yes="Abandonner et jouer"
    danger
    onyes={() => { confirming = false; launch(); }}
    onclose={() => (confirming = false)}
  />
{/if}

<style>
  .wrap { display: flex; flex-direction: column; gap: 14px; padding-bottom: 6px; }
  .intro { margin: 0; text-align: center; color: var(--ink-dim); font-size: 15px; line-height: 1.3; font-weight: 600; }
  .setup { display: flex; align-items: center; gap: 14px; padding: 12px 14px; border-radius: 20px; background: var(--panel); box-shadow: inset 0 0 0 1.5px var(--panel-line); }
  .stxt { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .stxt b { font-family: var(--font-display); font-weight: 400; font-size: 20px; line-height: 1.1; }
  .stxt small { font-style: italic; color: var(--ink-faint); font-weight: 600; font-size: 13px; }
  .alt { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin-top: 4px; }
  .chip { padding: 1px 10px; border-radius: 10px; background: rgba(255, 201, 74, 0.16); color: var(--gold); font-size: 14px; box-shadow: inset 0 0 0 1.5px rgba(255, 201, 74, 0.4); }
  .ad { font-size: 13px; line-height: 1.2; }
  .streaks { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .st { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 16px; background: rgba(0, 0, 0, 0.25); }
  .st .v { font-size: 26px; color: var(--gold); line-height: 1; }
  .st small { font-size: 12px; font-weight: 700; color: var(--ink-faint); line-height: 1.1; }
  .cal { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px 4px; justify-items: center; padding: 10px 6px; border-radius: 20px; background: rgba(0, 0, 0, 0.22); }
  .dow { font-size: 12px; font-weight: 800; color: var(--ink-faint); }
  .day { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 50%; font-size: 15px; color: var(--ink-dim); background: rgba(255, 244, 214, 0.05); }
  .day.won { background: var(--gold); color: #3a2600; box-shadow: 0 3px 0 var(--gold-deep); }
  .day.played { background: #2f8a55; color: #eafff1; box-shadow: 0 3px 0 #17492c; }
  .day.today { box-shadow: 0 0 0 3px var(--ink), 0 0 12px rgba(246, 241, 225, 0.35); color: var(--ink); }
  .day.today.won { color: #3a2600; } .day.today.played { color: #eafff1; }
  .day.future { opacity: 0.35; background: transparent; }
  .legend { display: flex; justify-content: center; gap: 16px; font-size: 13px; font-weight: 700; color: var(--ink-dim); margin-top: -4px; }
  .legend span { display: flex; align-items: center; gap: 6px; }
  .dot { width: 14px; height: 14px; border-radius: 50%; display: inline-block; }
  .dot.won { background: var(--gold); } .dot.played { background: #2f8a55; } .dot.today { box-shadow: inset 0 0 0 2.5px var(--ink); }
  .done { display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center; }
  .done b { font-family: var(--font-display); font-weight: 400; font-size: 24px; color: var(--leaf); }
  .done span { font-size: 15px; font-weight: 700; color: var(--ink-dim); }
</style>
