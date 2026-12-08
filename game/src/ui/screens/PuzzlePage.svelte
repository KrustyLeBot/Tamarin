<script lang="ts">
  import { audio } from '../../audio';
  import { dailyResult, weekdayOf } from '../../meta/daily';
  import { count } from '../../meta/format';
  import { isUnlocked, solveOf, solvedCount, visibleCount } from '../../meta/progress';
  import { game } from '../../state/game.svelte';
  import { puzzleById } from '../../puzzles';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import Stars from '../components/Stars.svelte';
  import HowToPlay from '../meta/HowToPlay.svelte';
  import PageHeader from '../meta/PageHeader.svelte';

  let { id }: { id: string } = $props();
  const def = $derived(puzzleById(id));
  const daily = $derived(dailyResult(game.profile, game.today, id));
  const todayDifficulty = $derived(def.difficulties.find((d) => d.id === def.dailyDifficulty(weekdayOf(game.today))));
  let help = $state(false);

  const play = (difficulty: string, n: number) => { audio.sfx('click'); game.openGrid(def, difficulty, n); };
</script>

<div class="col" style="--c:{def.color}">
  <PageHeader title={def.name} />
  <div class="body">
    <button class="day" onclick={() => { audio.sfx('click'); game.openDaily(def); }}>
      <span class="disc"><Art name={def.art} size={36} /></span>
      <span class="dt">
        <b>Puzzle du jour</b>
        <small>{todayDifficulty ? todayDifficulty.name : ''} · {daily ? 'à rejouer' : 'à jouer'}</small>
      </span>
      {#if daily}<Stars value={daily.stars} size={20} />{:else}<span class="go">Jouer</span>{/if}
    </button>

    {#each def.difficulties as d (d.id)}
      {@const total = def.count?.(d.id)}
      {@const shown = visibleCount(game.profile, id, d.id, total)}
      <section>
        <h3>
          <span>{d.name}</span>
          <small class="num">{total !== undefined ? `${solvedCount(game.profile, id, d.id)} / ${total}` : count(solvedCount(game.profile, id, d.id), 'résolue', 'résolues')}</small>
        </h3>
        <div class="grid">
          {#each Array.from({ length: shown }, (_, i) => i) as n (n)}
            {@const rec = solveOf(game.profile, id, d.id, n)}
            {@const open = isUnlocked(game.profile, id, d.id, n)}
            <button class="lv" class:solved={rec} class:locked={!open} disabled={!open} aria-label="{d.name}, grille {n + 1}" onclick={() => play(d.id, n)}>
              {#if open}
                <b class="num">{n + 1}</b>
                <Stars value={rec?.stars ?? 0} size={11} />
              {:else}
                <Art name="locked" size={22} />
              {/if}
            </button>
          {/each}
        </div>
      </section>
    {/each}

    <Button variant="secondary" full onclick={() => (help = true)}>Comment jouer</Button>
  </div>
</div>
{#if help}<HowToPlay title={def.name} rules={def.rules} onclose={() => (help = false)} />{/if}

<style>
  .col { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: var(--safe-top); }
  .body { flex: 1; min-height: 0; overflow-y: auto; touch-action: pan-y; padding: 6px 16px calc(28px + var(--safe-bottom)); display: flex; flex-direction: column; gap: 18px; width: min(100%, 480px); margin-inline: auto; }
  .day { flex: none; min-height: 76px; display: flex; align-items: center; gap: 12px; padding: 10px 16px 10px 10px; border-radius: 20px; text-align: left; background: linear-gradient(180deg, #24523a, #173a29); box-shadow: inset 0 0 0 2px rgba(255, 201, 74, 0.4), 0 6px 0 rgba(0, 0, 0, 0.3); transition: transform 0.08s var(--ease-out); }
  .day:active { transform: translateY(4px); box-shadow: inset 0 0 0 2px rgba(255, 201, 74, 0.4), 0 2px 0 rgba(0, 0, 0, 0.3); }
  .disc { width: 54px; height: 54px; flex: none; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--c) 28%, #0b1a12); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--c) 70%, transparent); }
  .dt { flex: 1; display: flex; flex-direction: column; }
  .dt b { font-family: var(--font-display); font-weight: 400; font-size: 21px; line-height: 1.05; }
  .dt small { font-size: 14px; font-weight: 700; color: var(--ink-dim); }
  .go { font-family: var(--font-display); font-size: 18px; color: #3a2600; background: var(--gold); padding: 6px 16px; border-radius: 14px; }
  h3 { margin: 0 4px 10px; display: flex; justify-content: space-between; align-items: baseline; font-family: var(--font-display); font-weight: 400; font-size: 22px; }
  h3 small { font-size: 15px; color: var(--ink-dim); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(58px, 1fr)); gap: 10px; }
  .lv { aspect-ratio: 1; min-height: 58px; border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; background: rgba(255, 244, 214, 0.07); box-shadow: inset 0 0 0 2.5px color-mix(in srgb, var(--c) 75%, transparent), 0 4px 0 rgba(0, 0, 0, 0.28); transition: transform 0.08s var(--ease-out); }
  .lv:active:not(.locked) { transform: translateY(3px); box-shadow: inset 0 0 0 2.5px color-mix(in srgb, var(--c) 75%, transparent), 0 1px 0 rgba(0, 0, 0, 0.28); }
  .lv b { font-size: 21px; font-weight: 400; line-height: 1; }
  .lv.solved { background: color-mix(in srgb, var(--c) 22%, #12301f); box-shadow: inset 0 0 0 2.5px var(--c), 0 4px 0 rgba(0, 0, 0, 0.28); }
  .lv.locked { box-shadow: inset 0 0 0 2px var(--panel-line); opacity: 0.55; cursor: default; }
</style>
