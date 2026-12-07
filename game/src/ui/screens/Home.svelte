<script lang="ts">
  import { audio } from '../../audio';
  import { troupeDef } from '../../core';
  import { dailySetup, dailyStatus } from '../../meta/daily';
  import { getInfo } from '../../platform/bridge';
  import { game } from '../../state/game.svelte';
  import { REG } from '../../core';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import DailySheet from '../meta/DailySheet.svelte';
  import TroupePortrait from '../meta/TroupePortrait.svelte';
  import UpdateBanner from '../meta/UpdateBanner.svelte';

  const resume = $derived(game.resumable);
  const resumeInfo = $derived(resume ? `${troupeDef(resume.troupe).name} · étage ${resume.etage} · branche ${resume.branch + 1}/3` : '');
  const today = new Date();
  const daily = $derived(dailyStatus(game.profile, today));
  const setup = $derived(dailySetup(daily.key));
  const dTroupe = $derived(troupeDef(setup.troupe));
  let sheet = $state(false);
  const info = getInfo();
  const earned = $derived(game.profile.achievements.filter((id) => REG.achievements.has(id)).length);

  const st = $derived(game.profile.stats);

  const go = (s: 'start' | 'collection' | 'achievements' | 'settings') => (game.homeScreen = s);
</script>

<div class="home">
  <div class="top"><UpdateBanner /></div>
  <div class="logo">
    <div class="mascot">
      <TroupePortrait art="troupe_empereur" size={150} />
      <i class="lid l"></i><i class="lid r"></i>
    </div>
    <h1>Tamarin</h1>
    <p>L’expédition dans la canopée</p>
  </div>
  <div class="menu">
    {#if resume}
      <Button size="l" full onclick={() => game.continueGame()}>
        <span class="two"><span>Continuer</span><small>{resumeInfo}</small></span>
      </Button>
    {/if}
    <Button variant={resume ? 'secondary' : 'primary'} size="l" full onclick={() => go('start')}>Nouvelle expédition</Button>

    <button class="daily" class:done={daily.played} onclick={() => { audio.sfx('click'); sheet = true; }}>
      <TroupePortrait art={dTroupe.art} size={52} />
      <span class="dtxt">
        <b>Défi du jour</b>
        <small class="sub"><span class="n">{dTroupe.name}</span><span class="a">· altitude {setup.altitude}</span></small>
      </span>
      <span class="dside">
        {#if daily.played}
          <span class="fait">Fait ✓</span>
          <small>{daily.entry?.won ? 'Victoire' : `Étage ${daily.entry?.etage}`}</small>
        {:else}
          <span class="streak"><Art name="fire" size={26} /><b class="num">{daily.streak}</b></span>
          <small>{daily.streak > 0 ? 'jours de suite' : 'à jouer'}</small>
        {/if}
      </span>
    </button>

    <div class="row">
      <button class="tile" onclick={() => { audio.sfx('click'); go('collection'); }}>
        <Art name="moai" size={34} /><span>Collection</span>
      </button>
      <button class="tile" onclick={() => { audio.sfx('click'); go('achievements'); }}>
        <Art name="trophy" size={34} /><span>Succès</span><small class="num">{earned} / {REG.achievements.size}</small>
      </button>
      <button class="tile" onclick={() => { audio.sfx('click'); go('settings'); }}>
        <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round"><path d="M10.3 3h3.4l.5 2.4 1.7.7 2.1-1.3 2.4 2.4-1.3 2.1.7 1.7 2.4.5v3.4l-2.4.5-.7 1.7 1.3 2.1-2.4 2.4-2.1-1.3-1.7.7-.5 2.4h-3.4l-.5-2.4-1.7-.7-2.1 1.3-2.4-2.4 1.3-2.1-.7-1.7L3 13.7v-3.4l2.4-.5.7-1.7-1.3-2.1 2.4-2.4 2.1 1.3 1.7-.7z" fill="rgba(255,244,214,0.12)" /><circle cx="12" cy="12" r="3.2" /></svg>
        <span>Réglages</span>
      </button>
    </div>
    {#if st.runs > 0}
      <div class="stats">
        <span><b class="num">{st.runs}</b> expédition{st.runs > 1 ? 's' : ''}</span>
        <span><b class="num">{st.wins}</b> cime{st.wins > 1 ? 's' : ''}</span>
        <span>record&nbsp;: étage <b class="num">{st.highestEtage}</b></span>
      </div>
    {/if}
  </div>
  <div class="build num">{info.build ? `build ${info.build}` : `v ${info.version}`}</div>
</div>
{#if sheet}<DailySheet onclose={() => (sheet = false)} />{/if}

<style>
  .home { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 10px; padding: calc(var(--safe-top) + 10px) 22px calc(var(--safe-bottom) + 8px); overflow-y: auto; touch-action: pan-y; }
  .top { width: min(100%, 360px); flex: none; }
  .logo { flex: none; display: flex; flex-direction: column; align-items: center; gap: 2px; margin-top: auto; }
  .mascot { position: relative; width: 150px; height: 150px; animation: breathe 3.6s ease-in-out infinite; transform-origin: 50% 90%; }
  .lid { position: absolute; top: 44.4%; width: 12.4%; height: 12.4%; border-radius: 50%; background: #2a2526; transform: scaleY(0); transform-origin: 50% 0; animation: blink 5.5s infinite; }
  .lid.l { left: 35.2%; } .lid.r { left: 52.4%; }
  h1 { margin: 8px 0 0; font-family: var(--font-display); font-weight: 400; font-size: 62px; line-height: 1; color: var(--gold); text-shadow: 0 5px 0 var(--gold-deep), 0 10px 18px rgba(0, 0, 0, 0.5); letter-spacing: 0.02em; }
  p { margin: 2px 0 0; color: var(--ink-dim); font-weight: 700; font-size: 16px; }
  .menu { width: min(100%, 340px); flex: none; display: flex; flex-direction: column; gap: 12px; align-items: stretch; margin-bottom: auto; }
  .two { display: flex; flex-direction: column; align-items: center; line-height: 1.05; padding: 6px 0 4px; }
  .two small { font-family: var(--font); font-size: 13px; font-weight: 700; letter-spacing: 0; opacity: 0.75; }

  .daily { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 72px; padding: 9px 14px 9px 10px; border-radius: 20px; text-align: left; background: linear-gradient(180deg, #24523a, #173a29); box-shadow: inset 0 0 0 2px rgba(255, 201, 74, 0.4), 0 6px 0 rgba(0, 0, 0, 0.3); transition: transform 0.08s var(--ease-out); }
  .daily:active { transform: translateY(4px); box-shadow: inset 0 0 0 2px rgba(255, 201, 74, 0.4), 0 2px 0 rgba(0, 0, 0, 0.3); }
  .daily.done { box-shadow: inset 0 0 0 2px var(--panel-line), 0 6px 0 rgba(0, 0, 0, 0.3); background: linear-gradient(180deg, #1a3d2b, #12281d); }
  .daily.done :global(.tp) { filter: grayscale(0.7) brightness(0.8); }
  .dtxt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .dtxt b { font-family: var(--font-display); font-weight: 400; font-size: 20px; line-height: 1.05; }
  .dtxt small { font-size: 13px; font-weight: 700; color: var(--ink-dim); line-height: 1.15; }
  .sub { display: flex; flex-wrap: wrap; column-gap: 4px; min-width: 0; }
  .dside { display: flex; flex-direction: column; align-items: flex-end; gap: 0; flex: none; }
  .dside small { font-size: 12px; font-weight: 700; color: var(--ink-faint); }
  .streak { display: flex; align-items: center; gap: 2px; } .streak b { font-size: 24px; font-weight: 400; color: var(--zeste); }
  .fait { font-family: var(--font-display); font-size: 19px; color: var(--leaf); }

  .row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .tile { min-height: 84px; padding: 8px 4px; border-radius: 18px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; background: rgba(255, 244, 214, 0.07); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 5px 0 rgba(0, 0, 0, 0.28); font-weight: 700; font-size: 14px; transition: transform 0.08s var(--ease-out); }
  .tile:active { transform: translateY(3px); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 2px 0 rgba(0, 0, 0, 0.28); }
  .tile small { font-size: 12px; color: var(--gold); line-height: 1; margin-top: -1px; }
  .build { flex: none; font-size: 12px; color: var(--ink-faint); opacity: 0.8; }

  @keyframes breathe { 0%, 100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-3px) scale(1.025); } }
  @keyframes blink { 0%, 93%, 100% { transform: scaleY(0); } 95.5% { transform: scaleY(1); } }
  @media (prefers-reduced-motion: reduce) { .mascot, .lid { animation: none; } }
  @media (max-height: 760px) { .mascot { width: 118px; height: 118px; } .mascot :global(.tp) { width: 118px; height: 118px; } h1 { font-size: 50px; } }
  .stats { display: flex; justify-content: center; flex-wrap: wrap; gap: 4px 14px; color: var(--ink-faint); font-size: 13px; font-weight: 700; }
  .stats b { color: var(--ink-dim); }
</style>
