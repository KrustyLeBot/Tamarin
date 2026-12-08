<script lang="ts">
  import { audio } from '../../audio';
  import type { PuzzleDef } from '../../hub/types';
  import { currentStreak, dailyResult } from '../../meta/daily';
  import { count } from '../../meta/format';
  import { solvedTotal } from '../../meta/progress';
  import { game } from '../../state/game.svelte';
  import { PUZZLES } from '../../puzzles';
  import Art from '../components/Art.svelte';
  import Stars from '../components/Stars.svelte';
  import TroupePortrait from '../meta/TroupePortrait.svelte';
  import UpdateBanner from '../meta/UpdateBanner.svelte';

  const streak = $derived(currentStreak(game.profile, game.today));
  const doneToday = $derived(PUZZLES.filter((p) => dailyResult(game.profile, game.today, p.id)).length);

  const open = (id: string) => { audio.sfx('click'); game.openPuzzle(id); };
  const daily = (p: PuzzleDef) => { audio.sfx('click'); game.openDaily(p); };
</script>

<div class="home">
  <header>
    <div class="mascot">
      <TroupePortrait art="troupe_empereur" size={64} />
      <i class="lid l"></i><i class="lid r"></i>
    </div>
    <h1>Tamarin</h1>
    <button class="gear" aria-label="Réglages" onclick={() => { audio.sfx('click'); game.openSettings(); }}>
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round"><path d="M10.3 3h3.4l.5 2.4 1.7.7 2.1-1.3 2.4 2.4-1.3 2.1.7 1.7 2.4.5v3.4l-2.4.5-.7 1.7 1.3 2.1-2.4 2.4-2.1-1.3-1.7.7-.5 2.4h-3.4l-.5-2.4-1.7-.7-2.1 1.3-2.4-2.4 1.3-2.1-.7-1.7L3 13.7v-3.4l2.4-.5.7-1.7-1.3-2.1 2.4-2.4 2.1 1.3 1.7-.7z" fill="rgba(255,244,214,0.12)" /><circle cx="12" cy="12" r="3.2" /></svg>
    </button>
  </header>

  <UpdateBanner />

  <section class="day">
    <div class="dhead">
      <div class="dt">
        <b>Puzzle du jour</b>
        <small>{doneToday === PUZZLES.length ? 'Tout est fait aujourd’hui' : `${doneToday} sur ${PUZZLES.length} résolu${doneToday > 1 ? 's' : ''}`}</small>
      </div>
      <div class="streak" class:off={streak === 0}>
        <Art name="fire" size={28} /><b class="num">{streak}</b>
        <small>{streak > 1 ? 'jours de suite' : streak === 1 ? 'jour' : 'de série'}</small>
      </div>
    </div>
    <div class="chips">
      {#each PUZZLES as p (p.id)}
        {@const r = dailyResult(game.profile, game.today, p.id)}
        <button class="chip" class:done={r} style="--c:{p.color}" aria-label="Puzzle du jour : {p.name}" onclick={() => daily(p)}>
          <span class="disc"><Art name={p.art} size={30} /></span>
          <span class="cn">{p.name}</span>
          {#if r}<Stars value={r.stars} size={12} />{:else}<span class="todo">à jouer</span>{/if}
        </button>
      {/each}
    </div>
  </section>

  <div class="cards">
    {#each PUZZLES as p (p.id)}
      {@const n = solvedTotal(game.profile, p.id)}
      <button class="card" style="--c:{p.color}" onclick={() => open(p.id)}>
        <span class="disc big"><Art name={p.art} size={44} /></span>
        <span class="txt">
          <b>{p.name}</b>
          <small>{p.tagline}</small>
          <em>{n > 0 ? count(n, 'grille résolue', 'grilles résolues') : 'Pas encore commencé'}</em>
        </span>
        <svg class="chev" viewBox="0 0 24 24" width="22" height="22"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
    {/each}
  </div>
</div>

<style>
  .home { position: absolute; inset: 0; display: flex; flex-direction: column; gap: 14px; padding: calc(var(--safe-top) + 8px) 16px calc(var(--safe-bottom) + 24px); overflow-y: auto; touch-action: pan-y; }
  .home > :global(*) { flex: none; width: min(100%, 460px); margin-inline: auto; }
  header { display: flex; align-items: center; gap: 12px; min-height: 64px; }
  .mascot { position: relative; width: 64px; height: 64px; animation: breathe 3.6s ease-in-out infinite; transform-origin: 50% 90%; }
  .lid { position: absolute; top: 44.4%; width: 12.4%; height: 12.4%; border-radius: 50%; background: #2a2526; transform: scaleY(0); transform-origin: 50% 0; animation: blink 5.5s infinite; }
  .lid.l { left: 35.2%; } .lid.r { left: 52.4%; }
  h1 { flex: 1; margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 44px; line-height: 1; color: var(--gold); text-shadow: 0 4px 0 var(--gold-deep), 0 8px 14px rgba(0, 0, 0, 0.5); letter-spacing: 0.02em; }
  .gear { width: 48px; height: 48px; border-radius: 16px; display: grid; place-items: center; background: rgba(255, 244, 214, 0.07); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 4px 0 rgba(0, 0, 0, 0.28); }
  .gear:active { transform: translateY(3px); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 1px 0 rgba(0, 0, 0, 0.28); }

  .day { padding: 14px 12px 12px; border-radius: 22px; background: linear-gradient(180deg, #24523a, #173a29); box-shadow: inset 0 0 0 2px rgba(255, 201, 74, 0.35), 0 6px 0 rgba(0, 0, 0, 0.3); display: flex; flex-direction: column; gap: 12px; }
  .dhead { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 4px; }
  .dt { display: flex; flex-direction: column; }
  .dt b { font-family: var(--font-display); font-weight: 400; font-size: 21px; line-height: 1.05; }
  .dt small { font-size: 13px; font-weight: 700; color: var(--ink-dim); }
  .streak { display: flex; align-items: center; gap: 2px; flex: none; }
  .streak b { font-size: 26px; font-weight: 400; color: var(--zeste); margin-right: 3px; }
  .streak small { font-size: 12px; font-weight: 700; color: var(--ink-dim); max-width: 54px; line-height: 1.05; }
  .streak.off :global(img) { filter: grayscale(1) opacity(0.5); } .streak.off b { color: var(--ink-faint); }
  .chips { display: grid; grid-template-columns: repeat(auto-fit, minmax(68px, 1fr)); gap: 8px; }
  .chip { min-height: 88px; padding: 8px 4px 6px; border-radius: 16px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; background: rgba(0, 0, 0, 0.22); box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--c) 45%, transparent); transition: transform 0.08s var(--ease-out); }
  .chip:active { transform: translateY(3px); }
  .chip.done { box-shadow: inset 0 0 0 1.5px var(--panel-line); }
  .chip.done .disc { filter: saturate(0.7); }
  .chip .cn { font-size: 13px; font-weight: 700; line-height: 1; }
  .todo { font-size: 12px; font-weight: 700; color: var(--c); line-height: 1.1; }
  .disc { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--c) 28%, #0b1a12); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--c) 70%, transparent); }

  .cards { display: flex; flex-direction: column; gap: 12px; }
  .card { width: 100%; min-height: 96px; display: flex; align-items: center; gap: 14px; padding: 12px 14px 12px 12px; border-radius: 22px; text-align: left; background: linear-gradient(90deg, color-mix(in srgb, var(--c) 24%, #153324), #153324 70%); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--c) 50%, transparent), 0 6px 0 rgba(0, 0, 0, 0.3); transition: transform 0.08s var(--ease-out); }
  .card:active { transform: translateY(4px); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--c) 50%, transparent), 0 2px 0 rgba(0, 0, 0, 0.3); }
  .disc.big { width: 68px; height: 68px; flex: none; }
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .txt b { font-family: var(--font-display); font-weight: 400; font-size: 24px; line-height: 1.05; }
  .txt small { font-size: 14px; font-weight: 600; color: var(--ink-dim); line-height: 1.2; }
  .txt em { font-style: normal; font-size: 13px; font-weight: 800; color: var(--c); margin-top: 3px; }
  .chev { flex: none; color: var(--ink-faint); }

  @keyframes breathe { 0%, 100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-2px) scale(1.03); } }
  @keyframes blink { 0%, 93%, 100% { transform: scaleY(0); } 95.5% { transform: scaleY(1); } }
  @media (prefers-reduced-motion: reduce) { .mascot, .lid { animation: none; } }
</style>
