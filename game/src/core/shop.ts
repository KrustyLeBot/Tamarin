// The shop between two branches: totems and items on the shelf, packs, one upgrade, rerolls.
import { RARITY_WEIGHT, SHOP_ITEM_CHANCE } from './balance';
import { addTile } from './ops';
import { REG, itemDef, packDef, totemDef, upgradeDef } from './registry';
import { pick, pickWeighted, stream, type Rand } from './rng';
import type { ItemId, Offer, PackChoice, PackId, RunState, TotemDef, TotemInst } from './types';

export function makeTotem(run: RunState, id: string, rand: Rand): TotemInst {
  const def = totemDef(id);
  return { id, uid: run.nextId++, data: def.init?.(run, rand) ?? {} };
}

const price = (run: RunState, cost: number): number => Math.max(1, cost + run.eco.discount);

function totemPool(run: RunState, exclude: Set<string>): TotemDef[] {
  const owned = new Set(run.totems.map((t) => t.id));
  return [...REG.totems.values()].filter(
    (d) => !owned.has(d.id) && !exclude.has(d.id) && !run.locked.includes(d.id) && (!d.kind || run.kinds.includes(d.kind)),
  );
}

function rollTotem(run: RunState, rand: Rand, exclude: Set<string>, minRarity = false): TotemInst | null {
  let pool = totemPool(run, exclude);
  if (minRarity) {
    const better = pool.filter((d) => d.rarity !== 'commun');
    if (better.length) pool = better;
  }
  if (pool.length === 0) return null;
  const def = pickWeighted(rand, pool, (d) => RARITY_WEIGHT[d.rarity]);
  exclude.add(def.id);
  return makeTotem(run, def.id, rand);
}

/** Items that make sense for this run: an Engrais only for a kind the deck knows. */
function itemPool(run: RunState, families?: string[]): ItemId[] {
  return [...REG.items.values()]
    .filter((d) => !run.locked.includes(d.id))
    .filter((d) => !families || families.includes(d.family))
    .filter((d) => !d.id.startsWith('engrais_') || run.kinds.includes(d.id.slice('engrais_'.length)))
    .map((d) => d.id);
}

function rollShelf(run: RunState, rand: Rand): Offer[] {
  const offers: Offer[] = [];
  const exclude = new Set<string>();
  for (let i = 0; i < run.eco.shopSlots; i++) {
    const items = itemPool(run);
    const totem = rand() < SHOP_ITEM_CHANCE && items.length ? null : rollTotem(run, rand, exclude);
    if (totem) {
      offers.push({ uid: run.nextId++, type: 'totem', totem, cost: price(run, totemDef(totem.id).cost) });
    } else if (items.length) {
      const item = pick(rand, items);
      offers.push({ uid: run.nextId++, type: 'item', item, cost: price(run, itemDef(item).cost) });
    }
  }
  return offers;
}

export function openShop(run: RunState): void {
  const rand = stream(run.rng, 'shop');
  const packIds = [...REG.packs.keys()] as PackId[];
  const packs: Offer[] = [];
  for (let i = 0; i < 2 && packIds.length; i++) {
    const pack = pick(rand, packIds);
    packs.push({ uid: run.nextId++, type: 'pack', pack, cost: price(run, packDef(pack).cost) });
  }
  const upgrades = [...REG.upgrades.values()].filter(
    (u) => !run.upgrades.includes(u.id) && !run.locked.includes(u.id) && (!u.requires || run.upgrades.includes(u.requires)),
  );
  const up = upgrades.length ? pick(rand, upgrades) : null;
  run.shop = {
    offers: rollShelf(run, rand),
    packs,
    upgrade: up ? { uid: run.nextId++, type: 'upgrade', upgrade: up.id, cost: price(run, up.cost) } : null,
    rerollCost: Math.max(0, run.eco.rerollBase),
    freeRerolls: run.eco.freeRerolls,
    open: null,
  };
}

export function reroll(run: RunState): void {
  const shop = run.shop!;
  if (shop.freeRerolls > 0) {
    shop.freeRerolls--;
  } else {
    if (run.noix < shop.rerollCost) throw new Error('Pas assez de noix');
    run.noix -= shop.rerollCost;
    shop.rerollCost += 1;
  }
  shop.offers = rollShelf(run, stream(run.rng, 'shop'));
}

function packChoices(run: RunState, pack: PackId, rand: Rand): PackChoice[] {
  const n = packDef(pack).choices;
  const out: PackChoice[] = [];
  if (pack === 'pack_totem') {
    const exclude = new Set<string>();
    for (let i = 0; i < n; i++) {
      const totem = rollTotem(run, rand, exclude, i === 0);
      if (totem) out.push({ type: 'totem', totem });
    }
  } else if (pack === 'pack_fruit') {
    const mods = [...REG.mods.keys()];
    for (let i = 0; i < n; i++) out.push({ type: 'tile', kind: pick(rand, run.kinds), mod: pick(rand, mods) });
  } else {
    const pool = itemPool(run, pack === 'pack_engrais' ? ['engrais'] : ['greffe', 'ruse']);
    for (let i = 0; i < n && pool.length; i++) {
      out.push({ type: 'item', item: pool.splice(Math.floor(rand() * pool.length), 1)[0] });
    }
  }
  return out;
}

export function buy(run: RunState, uid: number): void {
  const shop = run.shop!;
  const offer = [...shop.offers, ...shop.packs, ...(shop.upgrade ? [shop.upgrade] : [])].find((o) => o.uid === uid);
  if (!offer || offer.sold) throw new Error('Offre indisponible');
  if (run.noix < offer.cost) throw new Error('Pas assez de noix');
  if (shop.open) throw new Error('Choisis d’abord dans le paquet ouvert');
  if (offer.type === 'totem') {
    if (run.totems.length >= run.totemSlots) throw new Error('Plus de place pour un totem');
    run.totems.push(offer.totem);
    totemDef(offer.totem.id).onBuy?.(run, offer.totem);
  } else if (offer.type === 'item') {
    if (run.items.length >= run.itemSlots) throw new Error('Besace pleine');
    run.items.push(offer.item);
  } else if (offer.type === 'pack') {
    shop.open = { pack: offer.pack, choices: packChoices(run, offer.pack, stream(run.rng, 'shop')) };
  } else {
    run.upgrades.push(offer.upgrade);
    upgradeDef(offer.upgrade).apply(run);
  }
  run.noix -= offer.cost;
  offer.sold = true;
}

export function pickFromPack(run: RunState, index: number): void {
  const shop = run.shop!;
  const open = shop.open;
  if (!open) throw new Error('Aucun paquet ouvert');
  const choice = open.choices[index];
  if (!choice) throw new Error('Choix invalide');
  if (choice.type === 'totem') {
    if (run.totems.length >= run.totemSlots) throw new Error('Plus de place pour un totem');
    run.totems.push(choice.totem);
    totemDef(choice.totem.id).onBuy?.(run, choice.totem);
  } else if (choice.type === 'tile') {
    addTile(run, choice.kind, choice.mod);
  } else {
    const def = itemDef(choice.item);
    // An Engrais from a pack is spread at once; anything else goes to the pouch.
    if (def.family === 'engrais' && def.target === 'none') def.use(run, {}, stream(run.rng, 'misc'));
    else if (run.items.length >= run.itemSlots) throw new Error('Besace pleine');
    else run.items.push(choice.item);
  }
  shop.open = null;
}

export function totemSellValue(run: RunState, inst: TotemInst): number {
  const def = totemDef(inst.id);
  return def.sellValue?.(inst, run) ?? Math.max(1, Math.floor(def.cost / 2));
}

export const itemSellValue = (item: ItemId): number => Math.max(1, Math.floor(itemDef(item).cost / 2));
