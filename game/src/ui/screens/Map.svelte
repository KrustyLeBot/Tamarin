<script lang="ts">
  import { onMount } from 'svelte';
  import { audio } from '../../audio';
  import { ETAGES, bossDef, branchQuota, branchReward } from '../../core';
  import { game } from '../../state/game.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import Header from '../components/Header.svelte';
  import ItemCard from '../components/ItemCard.svelte';
  import LevelUpBanner from '../components/LevelUpBanner.svelte';
  import Rich from '../components/Rich.svelte';
  import { reducedMotion } from '../feedback';
  import { fmt } from '../fmt';
  import ItemSheet from '../hud/ItemSheet.svelte';
  import TotemRow from '../hud/TotemRow.svelte';
  import TotemSheet from '../hud/TotemSheet.svelte';
  import Tutorial from '../tutorial/Tutorial.svelte';
  import { useRun } from '../useRun';

  const rs = useRun((r) => r.phase === 'map');
  const run = $derived(rs.run);
  const boss = $derived(bossDef(run.boss));
  let slot = $state<number | null>(null);
  let itemIdx = $state<number | null>(null);
  let banners = $state<{ kind: string; level: number }[]>([]);

  const NAMES = ['Branche basse', 'Branche haute', 'Cime de l’étage'];
  const nodes = [2, 1, 0];
  const stateOf = (i: number) => (i < run.branch ? 'done' : i === run.branch ? 'now' : 'next');

  let climb: HTMLElement;
  let hopper: HTMLElement | undefined = $state();
  const medals: (HTMLElement | undefined)[] = [];

  /** Centre of a medal in the coordinates of the climb container. */
  function medalPos(i: number): { x: number; y: number } {
    const c = climb.getBoundingClientRect();
    const m = medals[i]?.getBoundingClientRect();
    if (!m) return { x: 52, y: c.height };
    // The marker stands on the top edge of the medal.
    return { x: m.left - c.left + m.width / 2, y: m.top - c.top + 8 };
  }

  onMount(() => {
    const SIZE = 50;
    const place = (p: { x: number; y: number }) => `translate(${p.x - SIZE / 2}px, ${p.y - SIZE}px)`;
    const target = medalPos(run.branch);
    if (!hopper) return;
    hopper.style.transform = place(target);
    const arrived = run.stats.branchesWon > 0;
    if (!arrived || reducedMotion()) return;
    const from = run.branch === 0 ? { x: target.x, y: climb.getBoundingClientRect().height + SIZE } : medalPos(run.branch - 1);
    const mid = { x: (from.x + target.x) / 2 + 30, y: Math.min(from.y, target.y) - 54 };
    const el = hopper;
    el.style.transform = place(from);
    const t = setTimeout(() => {
      audio.sfx('link', { step: 2 });
      const anim = el.animate(
        [
          { transform: `${place(from)} scale(1, 1)` },
          { transform: `${place(from)} scale(1.12, 0.84)`, offset: 0.12 },
          { transform: `${place(mid)} scale(0.92, 1.12)`, offset: 0.55 },
          { transform: `${place(target)} scale(1.14, 0.86)`, offset: 0.9 },
          { transform: `${place(target)} scale(1, 1)` },
        ],
        { duration: 820, easing: 'cubic-bezier(0.3, 0.6, 0.4, 1)', fill: 'forwards' },
      );
      void anim.finished.then(() => {
        el.style.transform = place(target);
        audio.sfx('link', { step: 5 });
      }, () => {});
    }, 380);
    return () => clearTimeout(t);
  });

  const strip = Array.from({ length: ETAGES }, (_, i) => i + 1);
</script>

<div class="map">
  <Header title="Étage {run.etage}" noix={run.noix} />
  {#if run.endless}
    <div class="endless" aria-label="Étage {run.etage} — au-delà de la cime"><span class="inf">∞</span> Au-delà de la cime</div>
  {:else}
    <div class="strip" role="img" aria-label="Étage {run.etage} sur {ETAGES}">
      {#each strip as n (n)}
        <span class="dot" class:done={n < run.etage} class:cur={n === run.etage} class:final={n === ETAGES}>
          {#if n === ETAGES}<Art name="crown" size={n === run.etage ? 30 : 24} />{/if}
        </span>
        {#if n < ETAGES}<i class="link" class:done={n < run.etage}></i>{/if}
      {/each}
    </div>
  {/if}

  <div class="climb" bind:this={climb}>
    <div class="vine" aria-hidden="true">
      {#each [8, 22, 36, 50, 64, 78, 92] as t, k (t)}<span class="leaf" class:r={k % 2 === 1} style="top:{t}%"></span>{/each}
    </div>
    {#each nodes as i (i)}
      {@const st = stateOf(i)}
      <div class="node {st}" class:boss={i === 2} data-tuto={i === 2 ? 'boss' : undefined}>
        <div class="mcol"><div class="medal" bind:this={() => medals[i], (el) => (medals[i] = el ?? undefined)}>
          {#if i === 2}<Art name={boss.art} size={40} />
          {:else if st === 'done'}<span class="tick">✓</span>
          {:else}<span class="idx num">{i + 1}</span>{/if}
        </div></div>
        <div class="card">
          <div class="t">
            {#if i === 2}
              <b>{boss.name}</b><span class="tag red">Prédateur</span>
            {:else}
              <b>{NAMES[i]}</b><span class="tag">{st === 'done' ? 'Franchie' : st === 'now' ? 'Ici' : `Branche ${i + 1}/3`}</span>
            {/if}
          </div>
          {#if i === 2}<div class="rule"><Rich text={boss.desc} /></div>{/if}
          <div class="meta">
            <span class="q"><span class="cap">Quota</span> <b class="num nectar">{fmt(branchQuota(run, i))}</b></span>
            <span class="r"><Art name="chestnut" size={20} /> <b class="num noix">+{branchReward(run, i)}</b></span>
          </div>
        </div>
      </div>
    {/each}
    <img bind:this={hopper} class="hopper" src="{import.meta.env.BASE_URL}art/troupe_{run.troupe}.svg" alt="" width="50" height="50" draggable="false" />
  </div>

  <div class="foot">
    <TotemRow badges={{}} hidden={{}} {run} disabled={false} onselect={(s) => (slot = s)} onmove={(from, to) => game.dispatch({ a: 'moveTotem', from, to })} />
    <div class="bag" style="--c:{Math.min(run.itemSlots, 3)}" data-tuto="bag">
      {#each Array.from({ length: run.itemSlots }, (_, i) => i) as i (i)}
        {@const id = run.items[i]}
        <div class="bslot" class:empty={!id}>
          {#if id}<ItemCard item={id} size="chip" onclick={() => (itemIdx = i)} />{:else}<span class="vide">Besace vide</span>{/if}
        </div>
      {/each}
    </div>
    <div class="cta"><Button size="l" full onclick={() => game.dispatch({ a: 'start' })}><span data-tuto="climb">Grimper</span></Button></div>
  </div>
</div>

{#if slot !== null}<TotemSheet {run} {slot} onclose={() => (slot = null)} />{/if}
{#if itemIdx !== null}
  <ItemSheet {run} index={itemIdx} onclose={() => (itemIdx = null)} ontiles={() => {}} onused={(l) => (banners = [...banners, ...l])} />
{/if}
{#if banners.length}
  {#key banners[0]}<LevelUpBanner kind={banners[0].kind} level={banners[0].level} onend={() => (banners = banners.slice(1))} />{/key}
{/if}
<Tutorial where="map" />

<style>
  .map { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: var(--safe-top); }
  .strip { flex: none; height: 34px; margin: 0 auto; display: flex; align-items: center; padding: 0 14px; border-radius: 17px; background: rgba(0, 0, 0, 0.28); }
  .dot { width: 14px; height: 14px; border-radius: 50%; display: grid; place-items: center; box-shadow: inset 0 0 0 2px var(--ink-faint); transition: transform 0.3s var(--ease-back); }
  .dot.done { background: var(--leaf); box-shadow: 0 0 0 2px #1c7a3e; }
  .dot.cur { width: 20px; height: 20px; background: var(--gold); box-shadow: 0 0 0 3px var(--gold-deep), 0 0 14px rgba(255, 201, 74, 0.7); animation: beat 1.2s ease-in-out infinite alternate; }
  .dot.final { width: 28px; height: 28px; background: none; box-shadow: none; }
  .dot.final.cur { width: 34px; height: 34px; }
  .dot.final :global(img) { filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.5)) grayscale(0.6) brightness(0.8); }
  .dot.final.cur :global(img) { filter: drop-shadow(0 0 8px rgba(255, 201, 74, 0.8)); }
  @keyframes beat { to { transform: scale(1.18); } }
  .link { width: 14px; height: 3px; border-radius: 2px; background: var(--ink-faint); opacity: 0.5; }
  .link.done { background: var(--leaf); opacity: 1; }
  .endless { flex: none; height: 34px; margin: 0 auto; padding: 0 18px; border-radius: 17px; display: flex; align-items: center; gap: 8px; background: rgba(0, 0, 0, 0.28); box-shadow: inset 0 0 0 1.5px rgba(255, 201, 74, 0.4); font-family: var(--font-display); font-size: 16px; color: var(--gold); }
  .inf { font-size: 24px; line-height: 1; }

  .climb { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: space-evenly; gap: 6px; padding: 8px 14px; }
  .vine { position: absolute; left: 40px; top: 2%; bottom: 0; width: 14px; border-radius: 7px; background: linear-gradient(90deg, #3b2a14, #6b4a24 45%, #3b2a14); box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.25); }
  .leaf { position: absolute; left: 11px; width: 26px; height: 14px; border-radius: 0 100% 0 100%; background: linear-gradient(135deg, #8cf0a8, #3aa862); transform: rotate(-20deg); transform-origin: left center; opacity: 0.85; }
  .leaf.r { left: auto; right: 11px; transform: scaleX(-1) rotate(-20deg); transform-origin: right center; }
  .node { position: relative; display: flex; align-items: center; gap: 12px; z-index: 1; }
  .mcol { flex: none; width: 66px; display: grid; place-items: center; }
  .medal { width: 62px; height: 62px; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle at 35% 30%, #2f6a4a, #153324); box-shadow: inset 0 0 0 3px rgba(255, 244, 214, 0.2), 0 4px 0 rgba(0, 0, 0, 0.3); }
  .now .medal { box-shadow: inset 0 0 0 3px var(--gold), 0 0 22px rgba(255, 201, 74, 0.45), 0 4px 0 rgba(0, 0, 0, 0.3); }
  .done .medal { background: radial-gradient(circle at 35% 30%, #3a8a5a, #1c4a30); }
  .next .medal { filter: saturate(0.6) brightness(0.8); }
  .boss .medal { width: 66px; height: 66px; background: radial-gradient(circle at 35% 30%, #7a2a38, #3a1219); box-shadow: inset 0 0 0 3px rgba(255, 90, 106, 0.6), 0 4px 0 rgba(0, 0, 0, 0.3); }
  .boss .medal :global(img) { width: 46px; height: 46px; }
  .tick { font-size: 30px; color: #d9ffe6; font-weight: 800; }
  .idx { font-size: 30px; color: var(--ink); }
  .card { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; padding: 9px 14px 10px; border-radius: 20px; background: var(--panel); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 5px 0 rgba(0, 0, 0, 0.28); }
  .next .card { opacity: 0.78; }
  .done .card { opacity: 0.6; }
  .now .card { box-shadow: inset 0 0 0 2.5px var(--gold), 0 0 22px rgba(255, 201, 74, 0.22), 0 5px 0 rgba(0, 0, 0, 0.28); }
  .boss .card { opacity: 1; background: linear-gradient(180deg, rgba(88, 26, 38, 0.86), rgba(50, 16, 24, 0.9)); box-shadow: inset 0 0 0 2px rgba(255, 90, 106, 0.5), 0 5px 0 rgba(0, 0, 0, 0.28); }
  .boss.now .card { box-shadow: inset 0 0 0 2.5px var(--danger), 0 0 22px rgba(255, 90, 106, 0.3), 0 5px 0 rgba(0, 0, 0, 0.28); }
  .t { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
  .t b { font-family: var(--font-display); font-weight: 400; font-size: 20px; line-height: 1.05; }
  .tag { flex: none; font-size: 11px; font-weight: 800; letter-spacing: 0.07em; text-transform: uppercase; color: var(--ink-faint); }
  .now .tag { color: var(--gold); }
  .tag.red { color: #ff9aa5; }
  .rule { font-size: 14px; line-height: 1.2; }
  .meta { display: flex; gap: 16px; align-items: center; }
  .q, .r { display: flex; align-items: center; gap: 5px; }
  .cap { font-size: 11px; font-weight: 800; letter-spacing: 0.08em; color: var(--ink-faint); text-transform: uppercase; }
  .meta b { font-size: 21px; font-weight: 400; }
  .nectar { color: var(--gold); }
  .hopper { position: absolute; left: 0; top: 0; z-index: 3; pointer-events: none; filter: drop-shadow(0 5px 3px rgba(0, 0, 0, 0.5)); will-change: transform; }

  .foot { flex: none; }
  .bag { display: grid; grid-template-columns: repeat(var(--c), 1fr); gap: 8px; padding: 0 12px 8px; }
  .bslot { min-height: 46px; display: flex; border-radius: 14px; }
  .bslot :global(.pouch) { flex: 1; }
  .bslot.empty { border: 2px dashed rgba(255, 244, 214, 0.12); align-items: center; justify-content: center; }
  .vide { color: var(--ink-faint); font-weight: 700; font-size: 13px; }
  .cta { padding: 2px 24px calc(14px + var(--safe-bottom)); }
  @media (max-height: 790px) {
    .mcol { width: 60px; }
    .medal { width: 54px; height: 54px; }
    .boss .medal { width: 58px; height: 58px; }
    .card { padding: 7px 12px 8px; }
    .rule { font-size: 13px; }
    .vine { left: 37px; }
    .bslot { min-height: 42px; }
  }
</style>
