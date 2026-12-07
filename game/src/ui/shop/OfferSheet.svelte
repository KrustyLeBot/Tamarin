<script lang="ts">
  import { totemDef, type Offer, type RunState } from '../../core';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import Modal from '../components/Modal.svelte';
  import Rich from '../components/Rich.svelte';
  import { offerInfo, RARITY_COLOR, totemWhen, whyBlocked } from './info';

  let { run, offer, onbuy, onclose }: { run: RunState; offer: Offer; onbuy: (o: Offer) => void; onclose: () => void } = $props();
  const info = $derived(offerInfo(offer, run));
  const why = $derived(whyBlocked(run, offer));
  const def = $derived(offer.type === 'totem' ? totemDef(offer.totem.id) : null);
  const color = $derived(
    offer.type === 'totem' ? RARITY_COLOR[totemDef(offer.totem.id).rarity] : offer.type === 'item' ? 'var(--leaf)' : offer.type === 'pack' ? 'var(--gold)' : 'var(--pulpe)',
  );
  const note = $derived(
    offer.type === 'pack' ? 'Tu choisiras 1 carte parmi 3 à l’ouverture.' : offer.type === 'upgrade' ? 'Permanent jusqu’à la fin de l’expédition.' : offer.type === 'item' ? 'Va dans ta besace, utilisable quand tu veux.' : '',
  );
</script>

<Modal {onclose}>
  <div class="wrap">
    <div class="hero" style="--hc:{color}">
      <Art name={info.art} size={104} />
    </div>
    <span class="tag" style="--hc:{color}">{info.tag}</span>
    <h3>{info.name}</h3>
    <p class="desc"><Rich text={info.desc} vars={info.vars} /></p>
    {#if def}<p class="when">{totemWhen(def)}</p>{/if}
    {#if note}<p class="when">{note}</p>{/if}
    <Button size="l" full sound="buy" disabled={!!why} onclick={() => onbuy(offer)}>
      Acheter · {offer.cost} <Art name="chestnut" size={22} />
    </Button>
    <span class="why" class:hide={!why}>{why || ' '}</span>
  </div>
</Modal>

<style>
  .wrap { display: flex; flex-direction: column; align-items: center; gap: 8px; padding-top: 6px; }
  .hero { width: 144px; height: 144px; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--hc) 38%, transparent), color-mix(in srgb, var(--hc) 8%, transparent) 70%), #0f241a; box-shadow: inset 0 0 0 3px var(--hc), 0 0 28px color-mix(in srgb, var(--hc) 35%, transparent), 0 6px 0 rgba(0, 0, 0, 0.3); animation: pop 0.4s var(--ease-back); }
  @keyframes pop { from { transform: scale(0.6); opacity: 0; } }
  .tag { margin-top: 4px; padding: 2px 12px; border-radius: 12px; background: color-mix(in srgb, var(--hc) 22%, #0a1a12); color: var(--hc); font-size: 12.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--hc) 55%, transparent); }
  h3 { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 27px; text-align: center; line-height: 1.05; }
  .desc { margin: 0; text-align: center; font-size: 17px; line-height: 1.3; max-width: 340px; }
  .when { margin: 0; text-align: center; font-size: 14px; line-height: 1.25; max-width: 330px; color: var(--ink-faint); font-weight: 700; }
  .why { color: var(--danger); font-weight: 800; font-size: 14px; min-height: 18px; }
  .why.hide { visibility: hidden; }
</style>
