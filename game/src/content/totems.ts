import type { TotemDef } from '../core/types';
import { COMMUNS } from './totems-commun';
import { LEGENDAIRES } from './totems-legendaire';
import { PEU_COMMUNS } from './totems-peu-commun';
import { RARES } from './totems-rare';

// Scoring hooks are pure; state lives in `inst.data`.
export const TOTEMS: TotemDef[] = [...COMMUNS, ...PEU_COMMUNS, ...RARES, ...LEGENDAIRES];
