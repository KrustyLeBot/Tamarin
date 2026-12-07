// The run in progress, saved after every action. A save that cannot be trusted is set aside, never replayed.
import { SAVE_VERSION } from '../core/balance';
import { REG } from '../core/registry';
import type { Placed, RunState, Tile } from '../core/types';
import { loadData, saveData } from '../platform/bridge';

const KEY = 'run';
const CORRUPT_KEY = 'run-corrupt';

/** There is no delete in the bridge: an empty string means no saved run. */
export function saveRun(run: RunState | null): void {
  saveData(KEY, run ? JSON.stringify(run) : '');
}

/** Every id the save references must be registered, so renamed content discards the save instead of crashing. */
export function runMatchesContent(run: RunState): boolean {
  try {
    const tileOk = (t: Tile | null): boolean => t === null || (REG.kinds.has(t.kind) && (!t.mod || REG.mods.has(t.mod)));
    const fruitOk = (f: Placed | null): boolean => f === null || tileOk(f.tile);
    const b = run.b;
    const shop = run.shop;
    const offers = shop ? [...shop.offers, ...shop.packs, ...(shop.upgrade ? [shop.upgrade] : [])] : [];
    return (
      REG.troupes.has(run.troupe) &&
      run.altitude <= REG.altitudes.length &&
      (run.boss === '' || REG.bosses.has(run.boss)) &&
      run.bossesSeen.every((id) => REG.bosses.has(id)) &&
      run.kinds.every((k) => REG.kinds.has(k)) &&
      Object.keys(run.kindLevels).every((k) => REG.kinds.has(k)) &&
      Object.keys(run.stats.kindCounts).every((k) => REG.kinds.has(k)) &&
      run.deck.every(tileOk) &&
      run.totems.every((t) => REG.totems.has(t.id)) &&
      run.items.every((id) => REG.items.has(id)) &&
      run.upgrades.every((id) => REG.upgrades.has(id)) &&
      (!b ||
        ((b.boss === null || REG.bosses.has(b.boss)) &&
          b.fruits.length === b.rocks.length &&
          b.fruits.every(fruitOk) &&
          b.hand.every(tileOk) &&
          b.bag.every(tileOk) &&
          b.discard.every(tileOk))) &&
      offers.every((o) =>
        o.type === 'totem'
          ? REG.totems.has(o.totem.id)
          : o.type === 'item'
            ? REG.items.has(o.item)
            : o.type === 'pack'
              ? REG.packs.has(o.pack)
              : REG.upgrades.has(o.upgrade),
      ) &&
      (!shop?.open ||
        shop.open.choices.every((c) =>
          c.type === 'totem' ? REG.totems.has(c.totem.id) : c.type === 'item' ? REG.items.has(c.item) : REG.kinds.has(c.kind) && REG.mods.has(c.mod),
        ))
    );
  } catch {
    // A save missing whole structures is as unusable as one with unknown ids.
    return false;
  }
}

export function loadRun(): RunState | null {
  const text = loadData(KEY);
  if (text === null || text === '') return null;
  const discard = (): null => {
    saveData(CORRUPT_KEY, text);
    return null;
  };
  let run: RunState;
  try {
    run = JSON.parse(text);
  } catch {
    return discard();
  }
  if (typeof run !== 'object' || run === null || run.v !== SAVE_VERSION) return discard();
  return runMatchesContent(run) ? run : discard();
}
