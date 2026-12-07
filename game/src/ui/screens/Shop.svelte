<script lang="ts">
  import { INTEREST_STEP, bossDef, branchQuota, itemDef, totemDef, type Offer } from '../../core';
  import { audio } from '../../audio';
  import { game } from '../../state/game.svelte';
  import Fx from '../board/Fx.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import Header from '../components/Header.svelte';
  import ItemCard from '../components/ItemCard.svelte';
  import LevelUpBanner from '../components/LevelUpBanner.svelte';
  import Rich from '../components/Rich.svelte';
  import TotemCard from '../components/TotemCard.svelte';
  import { boxOf, flyCoins, flyPicture } from '../flight';
  import { fmt } from '../fmt';
  import ItemSheet from '../hud/ItemSheet.svelte';
  import TotemRow from '../hud/TotemRow.svelte';
  import TotemSheet from '../hud/TotemSheet.svelte';
  import VergerSheet from '../hud/VergerSheet.svelte';
  import OfferSheet from '../shop/OfferSheet.svelte';
  import PackOpening from '../shop/PackOpening.svelte';
  import { interestOf, levelUps, offerInfo, RARITY_COLOR } from '../shop/info';
  import Tutorial from '../tutorial/Tutorial.svelte';
  import { useRun } from '../useRun';

  const rs = useRun((r) => !!r.shop);
  const run = $derived(rs.run);
  const shop = $derived(run.shop!);

  let detailUid = $state<number | null>(null);
  let slot = $state<number | null>(null);
  let itemIdx = $state<number | null>(null);
  let verger = $state(false);
  let banners = $state<{ kind: string; level: number }[]>([]);
  /** Things that just landed: hidden until their flight ends. */
  let landing = $state<{ totem: Record<number, boolean>; bag: Record<number, boolean> }>({ totem: {}, bag: {} });

  let totemRow: TotemRow;
  let fx: Fx;
  const shelfEls: Record<number, HTMLElement | undefined> = {};
  const bagEls: (HTMLElement | undefined)[] = [];
  let mineEl: HTMLElement;

  const all = $derived<Offer[]>([...shop.offers, ...shop.packs, ...(shop.upgrade ? [shop.upgrade] : [])]);
  const detail = $derived(detailUid === null ? null : (all.find((o) => o.uid === detailUid) ?? null));
  const free = $derived(shop.freeRerolls > 0);
  const canReroll = $derived(free || run.noix >= shop.rerollCost);
  const interest = $derived(interestOf(run));
  const boss = $derived(run.branch === 2 ? bossDef(run.boss) : null);
  const quota = $derived(branchQuota(run, run.branch));
  const n = $derived(shop.offers.length);

  let compact = $state(typeof innerHeight !== 'undefined' && innerHeight <= 760);
  const noixBox = () => boxOf(document.querySelector('[data-noix]'));

  function banner(levels: { kind: string; level: number }[]): void {
    if (levels.length) banners = [...banners, ...levels];
  }

  function buy(o: Offer): void {
    const info = offerInfo(o, run);
    const from = boxOf(shelfEls[o.uid]) ?? boxOf(document.querySelector('.sheet .hero'));
    const slotIndex = run.totems.length;
    const bagIndex = run.items.length;
    const uid = o.type === 'totem' ? o.totem.uid : -1;
    if (!game.dispatch({ a: 'buy', uid: o.uid })) return;
    detailUid = null;
    if (o.type === 'totem') {
      landing.totem[uid] = true;
      const ring = RARITY_COLOR[totemDef(o.totem.id).rarity];
      void flyPicture(info.art, from ?? { left: 150, top: 300, width: 90, height: 90 }, boxOf(totemRow.cellEl(slotIndex)), { ring: ring.startsWith('var') ? '#a9bdb0' : ring }).then(() => {
        landing.totem[uid] = false;
        const box = boxOf(totemRow.cellEl(slotIndex));
        if (box) fx.sparkle(box.left + box.width / 2, box.top + box.height / 2, 8);
        totemRow.card(uid)?.pulse();
      });
    } else if (o.type === 'item') {
      landing.bag[bagIndex] = true;
      void flyPicture(info.art, from ?? { left: 150, top: 300, width: 80, height: 80 }, boxOf(bagEls[bagIndex]), { ring: '#7a5a30' }).then(() => {
        landing.bag[bagIndex] = false;
        const box = boxOf(bagEls[bagIndex]);
        if (box) fx.sparkle(box.left + box.width / 2, box.top + box.height / 2, 6);
      });
    } else if (o.type === 'upgrade') {
      void flyPicture(info.art, from ?? { left: 150, top: 300, width: 80, height: 80 }, boxOf(mineEl), { ring: '#4cc9ff' });
      game.toast(`${info.name} : en place`);
    }
  }

  function pickFromPack(index: number, fromEl: HTMLElement | null): void {
    const open = shop.open!;
    const c = open.choices[index];
    const before = game.run!;
    const from = boxOf(fromEl);
    let art = '';
    let dest: ReturnType<typeof boxOf> = null;
    let ring = '#a9bdb0';
    if (c.type === 'totem') {
      art = totemDef(c.totem.id).art;
      dest = boxOf(totemRow.cellEl(run.totems.length));
      ring = '#c77dff';
    } else if (c.type === 'item') {
      art = itemDef(c.item).art;
      dest = boxOf(bagEls[run.items.length]) ?? boxOf(mineEl);
      ring = '#7a5a30';
    } else {
      art = '';
      dest = boxOf(document.querySelector('[data-verger]'));
    }
    if (!game.dispatch({ a: 'pick', index })) return;
    audio.sfx('buy');
    banner(levelUps(before, game.run!));
    if (c.type === 'tile') {
      void fx.sparkle(dest ? dest.left + dest.width / 2 : 200, dest ? dest.top + dest.height / 2 : 600, 8);
      game.toast('Fruit ajouté au verger');
    } else if (from && art) {
      const isTotem = c.type === 'totem';
      const uid = isTotem ? c.totem.uid : -1;
      const isEngrais = c.type === 'item' && itemDef(c.item).family === 'engrais' && itemDef(c.item).target === 'none';
      if (isTotem) landing.totem[uid] = true;
      if (!isEngrais) void flyPicture(art, from, dest, { ring }).then(() => {
        if (isTotem) {
          landing.totem[uid] = false;
          totemRow.card(uid)?.pulse();
        }
      });
      else if (isTotem) landing.totem[uid] = false;
    }
  }

  function sellTotemFx(s: number): void {
    const inst = run.totems[s];
    const from = boxOf(inst ? totemRow.card(inst.uid)?.el() : null);
    const value = inst ? Math.max(1, Math.floor(totemDef(inst.id).cost / 2)) : 1;
    void flyCoins(value, from, noixBox());
  }
  function sellItemFx(i: number): void {
    const id = run.items[i];
    const from = boxOf(bagEls[i]);
    void flyCoins(id ? Math.max(1, Math.floor(itemDef(id).cost / 2)) : 1, from, noixBox());
  }

  const teaser = $derived(boss ? `${boss.name} · quota ${fmt(quota)}` : `Étage ${run.etage} · Branche ${run.branch + 1}/3 · quota ${fmt(quota)}`);
</script>

{#snippet shelfCard(o: Offer, i: number)}
  {@const poor = !o.sold && run.noix < o.cost}
  <div bind:this={() => shelfEls[o.uid], (el) => (shelfEls[o.uid] = el ?? undefined)} class="offer" class:poor style="--i:{i}" data-uid={o.uid}>
    {#if o.sold}
      <div class="soldplate"><span>Vendu</span></div>
    {:else if o.type === 'totem'}
      <TotemCard inst={o.totem} {run} size="l" price={o.cost} affordable={!poor} onclick={() => (detailUid = o.uid)} />
    {:else if o.type === 'item'}
      <ItemCard item={o.item} price={o.cost} affordable={!poor} onclick={() => (detailUid = o.uid)} />
    {/if}
  </div>
{/snippet}

{#snippet row(o: Offer, i: number)}
  {@const info = offerInfo(o, run)}
  {@const poor = !o.sold && run.noix < o.cost}
  <button bind:this={() => shelfEls[o.uid], (el) => (shelfEls[o.uid] = el ?? undefined)} class="row k-{info.kind}" class:poor class:sold={o.sold} disabled={o.sold} style="--i:{i}" data-uid={o.uid} onclick={() => (detailUid = o.uid)}>
    <span class="ri"><Art name={info.art} size={40} /></span>
    <span class="rt">
      <span class="rn"><b>{info.name}{#if info.kind === 'upgrade'}<i>Aménagement</i>{/if}</b>
        {#if o.sold}<span class="vend">Vendu</span>
        {:else}<span class="price num" class:poor><Art name="chestnut" size={16} />{o.cost}</span>{/if}
      </span>
      <small><Rich text={info.desc} /></small>
    </span>
  </button>
{/snippet}

<svelte:window onresize={() => (compact = innerHeight <= 760)} />

<div class="shop">
  <Header title="Boutique" noix={run.noix} />
  <div class="interest" data-tuto="interest">
    <Art name="chart_increasing" size={18} />
    <span>Intérêts&nbsp;: {#key interest.gain}<b class="num bump">+{interest.gain}</b>{/key} au prochain gain <em>(1 par {INTEREST_STEP}&nbsp;noix, max&nbsp;{interest.cap})</em></span>
  </div>

  <div class="body">
    <section class="zone etal" data-tuto="shelf">
      <div class="zh">
        <h3>Étal</h3>
        <Button variant="secondary" size="s" sound="reroll" disabled={!canReroll} onclick={() => game.dispatch({ a: 'reroll' })} label="Relancer l’étal">
          Relancer · {#if free}Gratuit{:else}{shop.rerollCost} <Art name="chestnut" size={18} />{/if}
        </Button>
      </div>
      <div class="shelf n{Math.min(n, 5)}">
        {#each shop.offers as o, i (o.uid)}{@render shelfCard(o, i)}{/each}
      </div>
      <div class="plank"></div>
    </section>

    <section class="zone packs">
      <h3>Paquets et aménagement</h3>
      <div class="rows">
        {#each shop.packs as o, i (o.uid)}{@render row(o, i)}{/each}
        {#if shop.upgrade}{@render row(shop.upgrade, 2)}{/if}
      </div>
    </section>

    <section class="zone mine" bind:this={mineEl}>
      <div class="zh">
        <h3>Ton équipe</h3>
        <button class="verger" data-verger aria-label="Verger" onclick={() => (verger = true)}><Art name="basket" size={22} />Verger <b class="num">{run.deck.length}</b></button>
      </div>
      <TotemRow bind:this={totemRow} {run} badges={{}} hidden={landing.totem} disabled={false} onselect={(s) => (slot = s)} onmove={(from, to) => game.dispatch({ a: 'moveTotem', from, to })} />
      <div class="bag" style="--c:{Math.min(run.itemSlots, 3)}">
        {#each Array.from({ length: run.itemSlots }, (_, i) => i) as i (i)}
          {@const id = run.items[i]}
          <div bind:this={() => bagEls[i], (el) => (bagEls[i] = el ?? undefined)} class="bslot" class:empty={!id} class:landing={landing.bag[i]}>
            {#if id}<ItemCard item={id} size="chip" onclick={() => (itemIdx = i)} />{:else}<span class="vide">Besace vide</span>{/if}
          </div>
        {/each}
      </div>
    </section>
  </div>

  <div class="cta">
    <Button size={compact ? 'm' : 'l'} full onclick={() => game.dispatch({ a: 'leaveShop' })}>
      <span class="grim">
        {#if boss}<Art name={boss.art} size={32} />{/if}
        <span class="gl"><b>Grimper</b><small>{teaser}</small></span>
      </span>
    </Button>
  </div>
</div>

{#if shop.open}
  <PackOpening {run} open={shop.open} onpick={pickFromPack} onskip={() => game.dispatch({ a: 'skipPack' })} onsell={(s) => (slot = s)} />
{/if}

{#if detail}
  <OfferSheet {run} offer={detail} onbuy={buy} onclose={() => (detailUid = null)} />
{/if}
{#if slot !== null}<TotemSheet {run} {slot} onclose={() => (slot = null)} onbeforesell={sellTotemFx} />{/if}
{#if itemIdx !== null}<ItemSheet {run} index={itemIdx} onclose={() => (itemIdx = null)} ontiles={() => {}} onused={banner} onbeforesell={sellItemFx} />{/if}
{#if verger}<VergerSheet {run} onclose={() => (verger = false)} />{/if}
{#if banners.length}
  {#key banners[0]}<LevelUpBanner kind={banners[0].kind} level={banners[0].level} onend={() => (banners = banners.slice(1))} />{/key}
{/if}
<Fx bind:this={fx} />
<Tutorial where="shop" />

<style>
  .shop { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: var(--safe-top); }
  .interest { flex: none; margin: 0 14px 8px; padding: 4px 12px; border-radius: 14px; background: rgba(0, 0, 0, 0.28); display: flex; align-items: center; justify-content: center; gap: 7px; font-size: 13px; font-weight: 700; color: var(--ink-dim); line-height: 1.15; }
  .interest em { font-style: normal; color: var(--ink-faint); }
  .interest b { color: var(--gold); font-weight: 400; font-size: 16px; display: inline-block; }
  .bump { animation: bump 0.4s var(--ease-back); }
  @keyframes bump { 0% { transform: scale(1.7); } 100% { transform: scale(1); } }
  .body { flex: 1; min-height: 0; overflow-y: auto; touch-action: pan-y; padding: 0 10px 8px; display: flex; flex-direction: column; gap: 8px; }
  .zone { border-radius: 22px; background: var(--panel); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 4px 0 rgba(0, 0, 0, 0.25); padding: 8px 10px 10px; display: flex; flex-direction: column; }
  .zh { display: flex; align-items: center; justify-content: space-between; min-height: 38px; }
  h3 { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 17px; letter-spacing: 0.04em; color: var(--ink-dim); }
  .etal { padding-bottom: 8px; }
  .shelf { display: flex; justify-content: center; align-items: stretch; gap: 12px; padding: 8px 2px 16px; }
  .offer { flex: 1 1 0; max-width: 112px; min-width: 0; min-height: 156px; display: flex; animation: deal 0.42s var(--ease-back) backwards; animation-delay: calc(var(--i) * 70ms); }
  @keyframes deal { from { transform: translateY(-30px) scale(0.85); opacity: 0; } }
  .offer :global(.card.l), .offer :global(.pouch.l), .soldplate { width: 100%; flex: 1; }
  .offer :global(.card.l) { justify-content: flex-start; padding-top: 10px; }
  .offer :global(.name) { font-size: 16px; }
  .offer :global(.pouch.l) { justify-content: flex-start; }
  .offer.poor :global(.card.l), .offer.poor :global(.pouch.l) { filter: saturate(0.55) brightness(0.72); }
  .offer.poor :global(.price) { filter: none; }
  .n4 { gap: 8px; }
  .n4 .offer, .n5 .offer { min-height: 140px; }
  .n4 .offer :global(.art img), .n5 .offer :global(.art img) { width: 54px; height: 54px; }
  .n4 .offer :global(.name), .n5 .offer :global(.name) { font-size: 15px; }
  .n4 .offer :global(.tag) { font-size: 13px; }
  .n5 { gap: 5px; }
  .n5 .offer :global(.name) { font-size: 13px; }
  .n5 .offer :global(.tag) { font-size: 11.5px; }
  .n5 .offer :global(.art img) { width: 40px; height: 40px; }
  .soldplate { display: grid; place-items: center; border-radius: 20px; border: 2.5px dashed rgba(255, 244, 214, 0.14); background: rgba(0, 0, 0, 0.18); }
  .soldplate span { font-family: var(--font-display); font-size: 18px; color: var(--ink-faint); transform: rotate(-8deg); letter-spacing: 0.04em; }
  .plank { height: 9px; margin: -9px -2px 0; border-radius: 6px; background: linear-gradient(180deg, #8a6234, #5e4120); box-shadow: 0 3px 0 rgba(0, 0, 0, 0.35), inset 0 1.5px 0 rgba(255, 226, 160, 0.3); }

  .rows { display: flex; flex-direction: column; gap: 5px; margin-top: 4px; }
  .row { position: relative; display: flex; align-items: center; gap: 10px; min-height: 50px; padding: 4px 10px 4px 6px; border-radius: 16px; text-align: left; background: linear-gradient(180deg, #1f4630, #173a28); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 3px 0 rgba(0, 0, 0, 0.3); animation: deal 0.4s var(--ease-back) backwards; animation-delay: calc(var(--i) * 70ms + 200ms); }
  .row:active:not(:disabled) { transform: translateY(2px); }
  .k-upgrade { background: linear-gradient(180deg, #1c4560, #153349); box-shadow: inset 0 0 0 1.5px rgba(76, 201, 255, 0.35), 0 3px 0 rgba(0, 0, 0, 0.3); }
  .k-pack { background: linear-gradient(180deg, #4d3a1c, #392a14); box-shadow: inset 0 0 0 1.5px rgba(255, 201, 74, 0.3), 0 3px 0 rgba(0, 0, 0, 0.3); }
  .ri { flex: none; width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; background: rgba(0, 0, 0, 0.28); }
  .rt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 0; }
  .rn { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .rt b { font-family: var(--font-display); font-weight: 400; font-size: 17px; line-height: 1.05; }
  .rt small { font-size: 12.5px; line-height: 1.15; font-weight: 600; }
  .rt i { margin-left: 8px; font-family: var(--font); font-style: normal; font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--pulpe); vertical-align: middle; }
  .row .price { position: static; flex: none; display: flex; align-items: center; gap: 3px; padding: 0 9px 0 5px; border-radius: 12px; background: #1a1305; border: 2px solid var(--gold-deep); color: var(--gold); font-size: 16px; }
  .price.poor { color: var(--danger); border-color: #8a2a36; background: #240a0e; }
  .row.poor { opacity: 0.7; }
  .row.sold { opacity: 0.4; }
  .vend { font-family: var(--font-display); font-size: 15px; color: var(--ink-faint); }

  .verger { height: 36px; display: flex; align-items: center; gap: 5px; padding: 0 12px 0 8px; border-radius: 18px; background: linear-gradient(180deg, #5a3d1c, #3d2810); box-shadow: 0 3px 0 rgba(0, 0, 0, 0.3); font-weight: 800; font-size: 14px; }
  .verger b { color: var(--gold); font-weight: 400; font-size: 16px; }
  .verger:active { transform: translateY(2px); }
  .bag { display: grid; grid-template-columns: repeat(var(--c), 1fr); gap: 8px; }
  .bslot { min-height: 52px; display: flex; border-radius: 14px; }
  .bslot.landing { visibility: hidden; }
  .bslot :global(.pouch) { flex: 1; }
  .bslot.empty { border: 2px dashed rgba(255, 244, 214, 0.12); align-items: center; justify-content: center; }
  .vide { color: var(--ink-faint); font-weight: 700; font-size: 13px; }

  .cta { flex: none; padding: 4px 18px calc(10px + var(--safe-bottom)); }
  .grim { display: flex; align-items: center; gap: 10px; }
  .gl { display: flex; flex-direction: column; align-items: flex-start; line-height: 1; text-align: left; }
  .grim:not(:has(img)) .gl { align-items: center; text-align: center; }
  .gl b { font-weight: 400; font-size: 22px; }
  .gl small { font-family: var(--font); font-weight: 800; font-size: 12.5px; opacity: 0.75; margin-top: 2px; }
  .cta :global(.face) { justify-content: center; }

  .mine :global(.row) { grid-template-columns: repeat(var(--n), minmax(0, 64px)); padding-bottom: 6px; }
  @media (max-height: 790px) {
    .interest { margin-bottom: 4px; padding: 2px 10px; }
    .body { gap: 5px; }
    .zone { padding: 4px 8px 7px; border-radius: 18px; }
    .zh { min-height: 34px; }
    .shelf { padding-top: 6px; padding-bottom: 12px; }
    .offer { min-height: 128px; }
    .offer :global(.art img) { width: 48px; height: 48px; }
    .offer :global(.card.l) { padding: 8px 6px 14px; }
    .offer :global(.pouch.l) { padding-top: 14px; padding-bottom: 14px; }
    .offer :global(.rar) { font-size: 11px; }
    .row { min-height: 42px; padding-top: 3px; padding-bottom: 3px; }
    .ri { width: 34px; height: 34px; }
    .ri :global(img) { width: 28px; height: 28px; }
    .rt b { font-size: 16px; }
    .rt small { font-size: 12px; }
    .row .price { font-size: 15px; }
    .mine :global(.row) { grid-template-columns: repeat(var(--n), minmax(0, 52px)); padding-bottom: 4px; }
    .bslot { min-height: 44px; }
    .cta { padding-bottom: calc(6px + var(--safe-bottom)); }
  }
  @media (max-height: 760px) {
    .interest { font-size: 12px; margin-bottom: 3px; }
    .zh { min-height: 30px; }
    .shelf { padding-bottom: 11px; }
    .offer { min-height: 122px; }
    .offer :global(.art img) { width: 44px; height: 44px; }
    .offer :global(.name) { font-size: 15px; }
    .offer :global(.pouch.l) { padding-top: 12px; padding-bottom: 12px; gap: 4px; }
    .offer :global(.pouch .tag) { font-size: 14px; }
    .verger { height: 30px; }
  }
</style>
