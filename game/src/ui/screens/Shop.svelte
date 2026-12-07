<script lang="ts">
  import { itemDef, kindDef, modDef, packDef, totemDef, upgradeDef, type Offer, type PackChoice } from '../../core';
  import { game } from '../../state/game.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import Header from '../components/Header.svelte';
  import Modal from '../components/Modal.svelte';
  import Rich from '../components/Rich.svelte';
  import TotemCard from '../components/TotemCard.svelte';
  import ItemSheet from '../hud/ItemSheet.svelte';
  import TotemRow from '../hud/TotemRow.svelte';
  import TotemSheet from '../hud/TotemSheet.svelte';
  import { useRun } from '../useRun';

  const rs = useRun((r) => !!r.shop);
  const run = $derived(rs.run);
  const shop = $derived(run.shop!);
  let detail = $state<Offer | null>(null);
  let slot = $state<number | null>(null);
  let itemIdx = $state<number | null>(null);

  const free = $derived(shop.freeRerolls > 0);
  const canReroll = $derived(free || run.noix >= shop.rerollCost);

  function info(o: Offer): { name: string; art: string; desc: string } {
    if (o.type === 'item') return { name: itemDef(o.item).name, art: itemDef(o.item).art, desc: itemDef(o.item).desc };
    if (o.type === 'pack') return { name: packDef(o.pack).name, art: packDef(o.pack).art, desc: packDef(o.pack).desc };
    if (o.type === 'upgrade') return { name: upgradeDef(o.upgrade).name, art: upgradeDef(o.upgrade).art, desc: upgradeDef(o.upgrade).desc };
    return { name: totemDef(o.totem.id).name, art: totemDef(o.totem.id).art, desc: totemDef(o.totem.id).desc };
  }

  function why(o: Offer): string {
    if (run.noix < o.cost) return 'Pas assez de noix';
    if (o.type === 'totem' && run.totems.length >= run.totemSlots) return 'Plus de place pour un totem';
    if (o.type === 'item' && run.items.length >= run.itemSlots) return 'Besace pleine';
    return '';
  }

  function buy(o: Offer) {
    const ok = game.dispatch({ a: 'buy', uid: o.uid });
    if (ok) detail = null;
  }

  const choiceInfo = (c: PackChoice) =>
    c.type === 'tile'
      ? { name: `${kindDef(c.kind).name} ${modDef(c.mod).name}`, art: kindDef(c.kind).art, mod: modDef(c.mod).art, desc: modDef(c.mod).desc }
      : c.type === 'item'
        ? { name: itemDef(c.item).name, art: itemDef(c.item).art, mod: '', desc: itemDef(c.item).desc }
        : { name: '', art: '', mod: '', desc: '' };
</script>

{#snippet offerCard(o: Offer, big: boolean)}
  <button class="offer" class:sold={o.sold} class:big disabled={o.sold} onclick={() => (detail = o)}>
    {#if o.type === 'totem'}
      <div class="tcw"><TotemCard inst={o.totem} {run} size="l" price={o.sold ? undefined : o.cost} /></div>
    {:else}
      <div class="ic">
        <div class="frame"><Art name={info(o).art} size={big ? 64 : 56} /></div>
        <span class="nm">{info(o).name}</span>
        {#if !o.sold}<span class="price num"><Art name="chestnut" size={16} />{o.cost}</span>{/if}
      </div>
    {/if}
    {#if o.sold}<span class="soldtag">Vendu</span>{/if}
  </button>
{/snippet}

<div class="shop">
  <Header title="Boutique" noix={run.noix} />
  <div class="scroll">
    <section>
      <h3>Étal</h3>
      <div class="shelf">{#each shop.offers as o (o.uid)}{@render offerCard(o, true)}{/each}</div>
      <div class="rr">
        <Button variant="secondary" sound="reroll" disabled={!canReroll} onclick={() => game.dispatch({ a: 'reroll' })}>
          Relancer · {#if free}gratuit{:else}{shop.rerollCost} <Art name="chestnut" size={20} />{/if}
        </Button>
      </div>
    </section>
    <section>
      <h3>Paquets</h3>
      <div class="shelf">
        {#each shop.packs as o (o.uid)}{@render offerCard(o, false)}{/each}
        {#if shop.upgrade}{@render offerCard(shop.upgrade, false)}{/if}
      </div>
    </section>
    <section>
      <h3>Tes totems</h3>
      <TotemRow {run} badges={{}} hidden={{}} disabled={false} onselect={(s) => (slot = s)} onmove={(from, to) => game.dispatch({ a: 'moveTotem', from, to })} />
      <h3>Besace</h3>
      <div class="bag">
        {#each Array.from({ length: run.itemSlots }, (_, i) => i) as i (i)}
          {@const id = run.items[i]}
          <button class="slot" class:empty={!id} disabled={!id} aria-label={id ? itemDef(id).name : 'Vide'} onclick={() => (itemIdx = i)}>
            {#if id}<Art name={itemDef(id).art} size={40} /><span>{itemDef(id).name}</span>{/if}
          </button>
        {/each}
      </div>
    </section>
  </div>
  <div class="cta"><Button size="l" full onclick={() => game.dispatch({ a: 'leaveShop' })}>Continuer</Button></div>
</div>

{#if detail}
  {@const o = detail}
  <Modal onclose={() => (detail = null)}>
    <div class="det">
      {#if o.type === 'totem'}<TotemCard inst={o.totem} {run} size="l" />{:else}<Art name={info(o).art} size={80} />{/if}
      <h3 class="dn">{info(o).name}</h3>
      <p><Rich text={info(o).desc} vars={o.type === 'totem' ? (totemDef(o.totem.id).vars?.(o.totem, run) ?? {}) : {}} /></p>
      <Button size="l" full sound="buy" disabled={!!why(o)} onclick={() => buy(o)}>Acheter · {o.cost} <Art name="chestnut" size={22} /></Button>
      {#if why(o)}<span class="why">{why(o)}</span>{/if}
    </div>
  </Modal>
{/if}

{#if shop.open}
  <Modal title="Choisis" dismissible={false} onclose={() => {}}>
    <div class="choices">
      {#each shop.open.choices as c, i (i)}
        {#if c.type === 'totem'}
          <button class="choice" onclick={() => game.dispatch({ a: 'pick', index: i })}>
            <TotemCard inst={c.totem} {run} size="l" />
            <span class="cd"><Rich text={totemDef(c.totem.id).desc} vars={totemDef(c.totem.id).vars?.(c.totem, run) ?? {}} /></span>
          </button>
        {:else}
          {@const ci = choiceInfo(c)}
          <button class="choice" onclick={() => game.dispatch({ a: 'pick', index: i })}>
            <div class="frame"><Art name={ci.art} size={60} />{#if ci.mod}<span class="mb"><Art name={ci.mod} size={22} /></span>{/if}</div>
            <b class="nm2">{ci.name}</b>
            <span class="cd"><Rich text={ci.desc} /></span>
          </button>
        {/if}
      {/each}
    </div>
    <Button variant="ghost" full onclick={() => game.dispatch({ a: 'skipPack' })}>Passer</Button>
  </Modal>
{/if}

{#if slot !== null}<TotemSheet {run} {slot} onclose={() => (slot = null)} />{/if}
{#if itemIdx !== null}<ItemSheet {run} index={itemIdx} onclose={() => (itemIdx = null)} ontiles={() => {}} />{/if}

<style>
  .shop { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: var(--safe-top); }
  .scroll { flex: 1; min-height: 0; overflow-y: auto; touch-action: pan-y; padding: 0 12px 14px; display: flex; flex-direction: column; gap: 6px; }
  section { display: flex; flex-direction: column; }
  h3 { margin: 10px 4px 10px; font-family: var(--font-display); font-weight: 400; font-size: 17px; color: var(--ink-dim); letter-spacing: 0.04em; }
  .shelf { display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-start; gap: 18px 14px; padding-bottom: 14px; }
  .offer { position: relative; display: block; }
  .offer:active:not(:disabled) { transform: translateY(3px); }
  .offer.sold { opacity: 0.4; }
  .tcw { width: 112px; }
  .tcw :global(.card) { width: 112px; }
  .ic { width: 112px; display: flex; flex-direction: column; align-items: center; gap: 6px; position: relative; }
  .big .frame { width: 112px; height: 112px; }
  .frame { position: relative; width: 96px; height: 96px; border-radius: 20px; display: grid; place-items: center; background: linear-gradient(180deg, #24523a, #153324); box-shadow: inset 0 0 0 2.5px var(--r-commun), 0 4px 0 rgba(0, 0, 0, 0.35); }
  .nm { font-weight: 800; font-size: 14px; line-height: 1.05; text-align: center; min-height: 15px; }
  .price { display: flex; align-items: center; gap: 3px; padding: 2px 10px 2px 6px; border-radius: 12px; background: #1a1305; border: 2px solid var(--gold-deep); color: var(--gold); font-size: 16px; }
  .soldtag { position: absolute; top: 40%; left: 50%; transform: translate(-50%, -50%) rotate(-10deg); padding: 2px 12px; border-radius: 8px; background: rgba(0, 0, 0, 0.7); font-family: var(--font-display); font-size: 18px; }
  .rr { display: flex; justify-content: center; }
  .bag { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
  .slot { width: 96px; min-height: 84px; padding: 6px; border-radius: 16px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; background: linear-gradient(180deg, #24523a, #183a29); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 4px 0 rgba(0, 0, 0, 0.3); font-weight: 700; font-size: 12px; text-align: center; line-height: 1.05; }
  .slot.empty { background: transparent; box-shadow: inset 0 0 0 2px rgba(255, 244, 214, 0.1); }
  .cta { flex: none; padding: 8px 24px calc(14px + var(--safe-bottom)); }
  .det { display: flex; flex-direction: column; align-items: center; gap: 10px; padding-top: 10px; }
  .dn { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 24px; }
  .det p { margin: 0 0 6px; text-align: center; font-size: 17px; line-height: 1.3; max-width: 340px; }
  .why { color: var(--danger); font-weight: 700; font-size: 14px; }
  .choices { display: flex; flex-direction: column; gap: 12px; margin-bottom: 12px; }
  .choice { display: flex; align-items: center; gap: 12px; text-align: left; padding: 10px 14px; border-radius: 20px; background: rgba(0, 0, 0, 0.25); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 4px 0 rgba(0, 0, 0, 0.3); }
  .choice:active { transform: translateY(3px); }
  .choice :global(.card) { width: 92px; flex: none; }
  .nm2 { font-family: var(--font-display); font-weight: 400; font-size: 18px; text-transform: capitalize; }
  .cd { font-size: 15px; line-height: 1.25; flex: 1; }
  .choice .frame { width: 80px; height: 80px; flex: none; }
  .mb { position: absolute; right: -6px; top: -6px; background: #0a1a12; border-radius: 50%; padding: 3px; box-shadow: 0 0 0 1.5px rgba(255, 244, 214, 0.5); }
</style>
