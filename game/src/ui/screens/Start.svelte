<script lang="ts">
  import { onMount } from 'svelte';
  import { REG, type TroupeDef } from '../../core';
  import { maxAltitude, troupeUnlocked } from '../../meta/profile';
  import { game } from '../../state/game.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import Rich from '../components/Rich.svelte';
  import Confirm from '../meta/Confirm.svelte';
  import PageHeader from '../meta/PageHeader.svelte';
  import TroupePortrait from '../meta/TroupePortrait.svelte';

  const troupes: TroupeDef[] = [...REG.troupes.values()];
  let idx = $state(0);
  let altitude = $state(0);
  let scroller: HTMLElement;
  let confirming = $state(false);

  const troupe = $derived(troupes[idx]);
  const unlocked = $derived(troupeUnlocked(game.profile, troupe.id));
  const max = $derived(unlocked ? maxAltitude(game.profile, troupe.id) : 0);
  const best = $derived(game.profile.stats.troupeWins[troupe.id]);
  const mods = $derived(REG.altitudes.slice(0, altitude).map((a, i) => ({ n: i + 1, desc: a.desc })));
  const cardEls: HTMLElement[] = [];

  function select(i: number) {
    if (i === idx) return;
    idx = i;
    altitude = unlockedMax(i);
  }
  const unlockedMax = (i: number) => (troupeUnlocked(game.profile, troupes[i].id) ? maxAltitude(game.profile, troupes[i].id) : 0);

  let raf = 0;
  function onscroll() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const mid = scroller.scrollLeft + scroller.clientWidth / 2;
      let bestI = 0;
      let bestD = Infinity;
      cardEls.forEach((el, i) => {
        const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid);
        if (d < bestD) { bestD = d; bestI = i; }
      });
      select(bestI);
    });
  }
  function goTo(i: number) {
    cardEls[i]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  onMount(() => {
    altitude = unlockedMax(0);
  });

  function launch() {
    game.startRun({ mode: 'normal', troupe: troupe.id, altitude });
  }
  function go() {
    if (game.resumable) confirming = true;
    else launch();
  }
</script>

<div class="start">
  <PageHeader title="Nouvelle expédition" />

  <div class="carousel" bind:this={scroller} {onscroll}>
    {#each troupes as t, i (t.id)}
      {@const open = troupeUnlocked(game.profile, t.id)}
      {@const ach = t.unlock ? REG.achievements.get(t.unlock) : undefined}
      <button class="card" class:sel={i === idx} class:lock={!open} bind:this={cardEls[i]} onclick={() => goTo(i)} aria-label={t.name}>
        <span class="pt"><TroupePortrait art={t.art} size={112} locked={!open} />{#if !open}<span class="padlock"><Art name="locked" size={40} /></span>{/if}</span>
        <span class="name">{t.name}</span>
        <span class="sp">{t.species}</span>
        <span class="desc"><Rich text={t.desc} /></span>
        {#if !open && ach}
          <span class="need"><b>Succès requis · {ach.name}</b><span><Rich text={ach.desc} /></span></span>
        {/if}
      </button>
    {/each}
  </div>
  <div class="dots" aria-hidden="true">{#each troupes as t, i (t.id)}<i class:on={i === idx}></i>{/each}</div>

  <div class="alt">
    <div class="atop">
      <span class="lab">Altitude</span>
      <span class="bestl">{best === undefined ? 'Aucune ascension gagnée' : `Meilleure victoire : altitude ${best}`}</span>
    </div>
    <div class="pills">
      {#each Array.from({ length: REG.altitudes.length + 1 }, (_, n) => n) as n (n)}
        <button class="pill num" class:on={n === altitude} class:off={n > max} disabled={n > max} aria-label="Altitude {n}" onclick={() => (altitude = n)}>
          {#if n > max}<Art name="locked" size={16} />{:else}{n}{/if}
        </button>
      {/each}
    </div>
    <div class="mods">
      {#if mods.length === 0}
        <p class="none">Altitude 0 : l’ascension sans contrainte.</p>
      {:else}
        {#each mods as m (m.n)}<div class="mod"><span class="mn num">{m.n}</span><span><Rich text={m.desc} /></span></div>{/each}
      {/if}
    </div>
  </div>

  <div class="cta">
    <Button size="l" full disabled={!unlocked} onclick={go}>{unlocked ? 'Partir' : 'Troupe verrouillée'}</Button>
  </div>
</div>

{#if confirming}
  <Confirm
    title="Abandonner l’expédition ?"
    text="Ton expédition en cours sera abandonnée et comptée comme perdue."
    yes="Abandonner et partir"
    danger
    onyes={() => { confirming = false; launch(); }}
    onclose={() => (confirming = false)}
  />
{/if}

<style>
  .start { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: var(--safe-top); }
  .carousel { flex: none; display: flex; align-items: flex-start; gap: 12px; overflow-x: auto; overflow-y: hidden; padding: 6px 12% 14px; scroll-snap-type: x mandatory; touch-action: pan-x; scrollbar-width: none; }
  .carousel::-webkit-scrollbar { display: none; }
  .card { flex: none; width: 76%; scroll-snap-align: center; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 16px 16px 16px; border-radius: 26px; text-align: center; background: var(--panel); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 6px 0 rgba(0, 0, 0, 0.28); opacity: 0.55; transform: scale(0.94); transition: opacity 0.25s, transform 0.25s var(--ease-out); }
  .card.sel { opacity: 1; transform: none; box-shadow: inset 0 0 0 2.5px var(--gold), 0 0 22px rgba(255, 201, 74, 0.2), 0 6px 0 rgba(0, 0, 0, 0.28); }
  .card.lock.sel { box-shadow: inset 0 0 0 2.5px var(--ink-faint), 0 6px 0 rgba(0, 0, 0, 0.28); }
  .pt { position: relative; display: grid; place-items: center; margin-bottom: 6px; }
  .padlock { position: absolute; display: grid; place-items: center; filter: drop-shadow(0 3px 3px rgba(0, 0, 0, 0.5)); }
  .name { font-family: var(--font-display); font-size: 22px; line-height: 1.1; }
  .sp { font-style: italic; font-size: 14px; font-weight: 600; color: var(--ink-faint); margin-bottom: 4px; }
  .desc { font-size: 15px; line-height: 1.25; }
  .need { margin-top: 8px; display: flex; flex-direction: column; gap: 2px; padding: 8px 10px; border-radius: 12px; background: rgba(0, 0, 0, 0.3); font-size: 13px; line-height: 1.2; }
  .need b { color: var(--gold); font-weight: 800; }
  .dots { flex: none; display: flex; justify-content: center; gap: 7px; margin-top: -4px; padding-bottom: 8px; }
  .dots i { width: 8px; height: 8px; border-radius: 50%; background: var(--ink-faint); opacity: 0.5; transition: all 0.2s; }
  .dots i.on { width: 22px; border-radius: 4px; background: var(--gold); opacity: 1; }

  .alt { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; padding: 0 18px; }
  .atop { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .lab { font-family: var(--font-display); font-size: 20px; }
  .bestl { font-size: 13px; font-weight: 700; color: var(--ink-dim); text-align: right; }
  .pills { flex: none; display: grid; grid-template-columns: repeat(9, 1fr); gap: 5px; }
  .pill { min-width: 0; height: 44px; border-radius: 13px; display: grid; place-items: center; font-size: 19px; color: var(--ink); background: #1d4a33; box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 4px 0 rgba(0, 0, 0, 0.3); transition: transform 0.08s; }
  .pill:active:not(:disabled) { transform: translateY(3px); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 1px 0 rgba(0, 0, 0, 0.3); }
  .pill.on { background: linear-gradient(180deg, #ffe08a, var(--gold)); color: #3a2600; box-shadow: 0 4px 0 var(--gold-deep); }
  .pill.off { opacity: 0.4; background: #0f2519; }
  .mods { flex: 1; min-height: 0; overflow-y: auto; touch-action: pan-y; display: flex; flex-direction: column; gap: 6px; padding: 10px 12px; border-radius: 18px; background: rgba(0, 0, 0, 0.25); }
  .mod { display: flex; gap: 10px; align-items: baseline; font-size: 15px; line-height: 1.2; }
  .mn { flex: none; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-size: 13px; background: rgba(255, 201, 74, 0.18); color: var(--gold); transform: translateY(-1px); }
  .none { margin: auto; color: var(--ink-faint); font-weight: 700; font-size: 15px; text-align: center; }
  .cta { flex: none; padding: 12px 24px calc(14px + var(--safe-bottom)); }
</style>
