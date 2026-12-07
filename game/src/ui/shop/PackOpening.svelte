<script lang="ts">
  import { onMount } from 'svelte';
  import { audio } from '../../audio';
  import { itemDef, kindDef, modDef, packDef, totemDef, type PackChoice, type RunState, type ShopState } from '../../core';
  import Fx from '../board/Fx.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import FruitTile from '../components/FruitTile.svelte';
  import ItemCard from '../components/ItemCard.svelte';
  import Rich from '../components/Rich.svelte';
  import TotemCard from '../components/TotemCard.svelte';
  import TotemRow from '../hud/TotemRow.svelte';
  import { reducedMotion } from '../feedback';
  import { choiceBlocked, FAMILY, RARITY, totemWhen } from './info';

  let { run, open, onpick, onskip, onsell }: {
    run: RunState;
    open: NonNullable<ShopState['open']>;
    onpick: (index: number, from: HTMLElement | null) => void;
    onskip: () => void;
    onsell: (slot: number) => void;
  } = $props();

  const pack = $derived(packDef(open.pack));
  let stage = $state<'seal' | 'burst' | 'pick'>('seal');
  let sel = $state<number | null>(null);
  let packEl = $state<HTMLElement>();
  let flashEl: HTMLElement;
  let fx: Fx;
  const cardEls: (HTMLElement | undefined)[] = [];

  onMount(() => {
    if (reducedMotion()) {
      stage = 'pick';
      return;
    }
    audio.sfx('pack');
    packEl?.animate(
      [
        { transform: 'scale(0.4) rotate(0deg)', opacity: 0 },
        { transform: 'scale(1.05) rotate(0deg)', opacity: 1, offset: 0.18 },
        { transform: 'scale(1) rotate(-4deg)', offset: 0.3 },
        { transform: 'scale(1.04) rotate(5deg)', offset: 0.42 },
        { transform: 'scale(1.08) rotate(-8deg)', offset: 0.54 },
        { transform: 'scale(1.12) rotate(9deg)', offset: 0.66 },
        { transform: 'scale(1.18) rotate(-12deg)', offset: 0.78 },
        { transform: 'scale(1.24) rotate(0deg)', offset: 1 },
      ],
      { duration: 900, easing: 'ease-in-out', fill: 'forwards' },
    );
    const t1 = setTimeout(() => {
      stage = 'burst';
      audio.sfx('unlock');
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight * 0.36;
      fx?.burst(cx, cy, '#ffc94a', 30, 1.6);
      fx?.sparkle(cx, cy, 14);
      fx?.ring(cx, cy, '#fff2b8', 150);
      flashEl?.animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.15 }, { opacity: 0 }], { duration: 520 });
      packEl?.animate([{ transform: 'scale(1.24)', opacity: 1 }, { transform: 'scale(2.1)', opacity: 0 }], { duration: 320, easing: 'ease-out', fill: 'forwards' });
    }, 900);
    const t2 = setTimeout(() => (stage = 'pick'), 1120);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  });

  const blocked = $derived(sel === null ? '' : choiceBlocked(run, open.choices[sel]));

  function tap(i: number): void {
    if (sel === i) {
      if (!choiceBlocked(run, open.choices[i])) onpick(i, cardEls[i] ?? null);
      else audio.sfx('error');
      return;
    }
    sel = i;
    audio.sfx('click');
  }

  function info(c: PackChoice): { name: string; tag: string; desc: string; vars: Record<string, string | number>; extra: string; when: string } {
    if (c.type === 'totem') {
      const d = totemDef(c.totem.id);
      return { name: d.name, tag: RARITY[d.rarity], desc: d.desc, vars: d.vars?.(c.totem, run) ?? {}, extra: '', when: totemWhen(d) };
    }
    if (c.type === 'tile') {
      const k = kindDef(c.kind);
      const m = modDef(c.mod);
      return { name: `${k.name[0].toUpperCase()}${k.name.slice(1)} ${m.name.toLowerCase()}`, tag: 'Fruit spécial', desc: m.desc, vars: {}, extra: 'Rejoint ton verger pour toute l’expédition.', when: '' };
    }
    const d = itemDef(c.item);
    let extra = 'Rejoint ta besace.';
    if (d.family === 'engrais' && d.target === 'none') {
      const kind = c.item.slice('engrais_'.length);
      const lvl = run.kindLevels[kind] ?? 1;
      extra = `Appliqué aussitôt : ${kindDef(kind).plural} niveau ${lvl} → ${lvl + 1}.`;
    }
    return { name: d.name, tag: FAMILY[d.family], desc: d.desc, vars: {}, extra, when: '' };
  }
  const cur = $derived(sel === null ? null : info(open.choices[sel]));
  const slotBlocked = $derived(open.choices.length > 0 && open.choices.every((c) => choiceBlocked(run, c) !== ''));
  let sellOpen = $state(false);
</script>

<div class="over">
  <div bind:this={flashEl} class="flash"></div>
  {#if stage !== 'pick'}
    <div class="seal">
      <div bind:this={packEl} class="pack"><Art name={pack.art} size={150} /></div>
      <div class="glow"></div>
    </div>
  {:else}
    <div class="pickwrap">
      <h2>{pack.name}</h2>
      <p class="sub">Choisis {pack.id === 'pack_engrais' ? 'un engrais' : 'une carte'} parmi {open.choices.length}</p>
      <div class="cards">
        {#each open.choices as c, i (i)}
          {@const rot = (i - (open.choices.length - 1) / 2) * 4}
          <div bind:this={() => cardEls[i], (el) => (cardEls[i] = el ?? undefined)} class="slot" class:sel={sel === i} class:other={sel !== null && sel !== i} style="--rot:{rot}deg;--i:{i}">
            {#if c.type === 'totem'}
              <TotemCard inst={c.totem} {run} size="l" width={112} selected={sel === i} onclick={() => tap(i)} />
            {:else if c.type === 'item'}
              <ItemCard item={c.item} width={112} onclick={() => tap(i)} />
            {:else}
              <button class="fruit" class:selected={sel === i} onclick={() => tap(i)} aria-label={info(c).name}>
                <span class="fi"><FruitTile kind={c.kind} mod={c.mod} size={72} /></span>
                <span class="fname">{kindDef(c.kind).name}</span>
                <span class="fmod">{modDef(c.mod).name}</span>
              </button>
            {/if}
          </div>
        {/each}
      </div>
      <div class="panel" class:empty={!cur}>
        {#if cur}
          <div class="ph"><b>{cur.name}</b><span class="tagp">{cur.tag}</span></div>
          <p class="desc"><Rich text={cur.desc} vars={cur.vars} /></p>
          {#if cur.when}<p class="when">{cur.when}</p>{/if}
          {#if cur.extra}<p class="extra">{cur.extra}</p>{/if}
        {:else}
          <p class="hint">Touche une carte pour la découvrir. Touche-la encore pour la prendre.</p>
        {/if}
      </div>
      {#if blocked}<div class="why">{blocked}</div>{/if}
      <div class="btns">
        <Button size="l" full sound="buy" disabled={sel === null || !!blocked} onclick={() => sel !== null && onpick(sel, cardEls[sel] ?? null)}>Prendre</Button>
        <Button variant="ghost" size="s" onclick={onskip}>Passer</Button>
      </div>
      {#if slotBlocked && run.totems.length >= run.totemSlots}
        <button class="sellhint" onclick={() => (sellOpen = !sellOpen)}>{sellOpen ? 'Masquer mes totems' : 'Vendre un totem pour faire de la place'}</button>
        {#if sellOpen}<div class="sellrow"><TotemRow {run} badges={{}} hidden={{}} disabled={false} onselect={onsell} onmove={() => {}} /></div>{/if}
      {/if}
    </div>
  {/if}
  <Fx bind:this={fx} />
</div>

<style>
  .over { position: fixed; inset: 0; z-index: 48; display: flex; align-items: center; justify-content: center; background: radial-gradient(ellipse at 50% 38%, rgba(31, 74, 51, 0.96), rgba(5, 16, 11, 0.98) 72%); padding: calc(var(--safe-top) + 12px) 12px calc(var(--safe-bottom) + 12px); animation: in 0.22s ease-out; }
  @keyframes in { from { opacity: 0; } }
  .flash { position: absolute; inset: 0; background: radial-gradient(circle at 50% 36%, #fff8d8, #ffd66b 45%, transparent 75%); opacity: 0; pointer-events: none; z-index: 5; }
  .seal { position: absolute; left: 0; right: 0; top: 36%; display: grid; place-items: center; transform: translateY(-50%); }
  .pack { grid-area: 1 / 1; z-index: 2; filter: drop-shadow(0 14px 18px rgba(0, 0, 0, 0.5)); will-change: transform; }
  .glow { grid-area: 1 / 1; width: 260px; height: 260px; border-radius: 50%; background: radial-gradient(circle, rgba(255, 201, 74, 0.35), transparent 65%); animation: pulse 0.5s ease-in-out infinite alternate; }
  @keyframes pulse { to { transform: scale(1.2); opacity: 0.6; } }
  .pickwrap { width: min(100%, 420px); max-height: 100%; display: flex; flex-direction: column; align-items: center; gap: 8px; }
  h2 { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 28px; color: var(--gold); text-shadow: 0 3px 0 var(--gold-deep), 0 8px 14px rgba(0, 0, 0, 0.4); animation: drop 0.4s var(--ease-back); }
  .sub { margin: 0 0 6px; color: var(--ink-dim); font-weight: 700; font-size: 15px; }
  @keyframes drop { from { transform: translateY(-18px); opacity: 0; } }
  .cards { display: flex; justify-content: center; gap: 8px; padding: 12px 0 20px; width: 100%; }
  .slot { position: relative; flex: none; transform: rotate(var(--rot)); animation: fan 0.55s var(--ease-back) backwards; animation-delay: calc(var(--i) * 110ms); transition: transform 0.2s var(--ease-out), opacity 0.2s, filter 0.2s; }
  .slot.sel { transform: translateY(-12px) rotate(0deg) scale(1.07); z-index: 3; }
  .slot.other { opacity: 0.62; filter: saturate(0.7); }
  @keyframes fan { from { transform: translateY(170px) scale(0.5) rotate(0deg); opacity: 0; } }
  .slot :global(.card.l), .slot :global(.pouch.l) { min-height: 168px; }
  .fruit { width: 112px; min-height: 168px; padding: 14px 6px 12px; border-radius: 20px; display: flex; flex-direction: column; align-items: center; gap: 4px; background: linear-gradient(180deg, #24523a, #153324); box-shadow: inset 0 0 0 2.5px #8fa89a, 0 4px 0 rgba(0, 0, 0, 0.35); }
  .fruit.selected { box-shadow: inset 0 0 0 3px var(--leaf), 0 0 14px rgba(94, 224, 138, 0.5), 0 4px 0 rgba(0, 0, 0, 0.35); }
  .fi { margin: 4px 0 6px; }
  .fname { font-family: var(--font-display); font-size: 18px; text-transform: capitalize; line-height: 1; }
  .fmod { font-size: 12.5px; font-weight: 800; color: var(--gold); }
  .panel { width: 100%; min-height: 128px; padding: 12px 16px; border-radius: 20px; background: rgba(0, 0, 0, 0.3); box-shadow: inset 0 0 0 1.5px var(--panel-line); display: flex; flex-direction: column; gap: 4px; }
  .panel.empty { justify-content: center; }
  .ph { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
  .ph b { font-family: var(--font-display); font-weight: 400; font-size: 21px; }
  .tagp { font-size: 12px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: var(--gold); white-space: nowrap; }
  .desc { margin: 0; font-size: 16px; line-height: 1.25; }
  .when { margin: 0; font-size: 13.5px; color: var(--ink-faint); font-weight: 700; line-height: 1.25; }
  .extra { margin: 2px 0 0; font-size: 14px; font-weight: 800; color: var(--leaf); }
  .hint { margin: 0; text-align: center; color: var(--ink-dim); font-weight: 700; font-size: 15px; }
  .why { color: var(--danger); font-weight: 800; font-size: 14px; }
  .btns { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 4px; margin-top: 4px; }
  .sellhint { color: var(--ink-dim); font-weight: 700; font-size: 14px; text-decoration: underline; padding: 8px; }
  .sellrow { width: 100%; }
</style>
