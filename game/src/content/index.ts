// Registers every piece of content with the engine. Imported once, by core/index.ts.
import { register } from '../core/registry';
import { ACHIEVEMENTS } from './achievements';
import { BOSSES } from './bosses';
import { ITEMS } from './items';
import { KINDS, MODS } from './kinds';
import { ALTITUDES, PACKS, TROUPES, UPGRADES } from './meta';
import { TOTEMS } from './totems';

register.kinds(KINDS);
register.mods(MODS);
register.totems(TOTEMS);
register.bosses(BOSSES);
register.items(ITEMS);
register.upgrades(UPGRADES);
register.packs(PACKS);
register.troupes(TROUPES);
register.altitudes(ALTITUDES);
register.achievements(ACHIEVEMENTS);
