// Every puzzle of the hub, in the order of the home screen.
import type { PuzzleDef } from '../hub/types';
import nid from './nid';
import ponts from './ponts';

export const PUZZLES: PuzzleDef[] = [nid, ponts];

export const puzzleById = (id: string): PuzzleDef => {
  const def = PUZZLES.find((p) => p.id === id);
  if (!def) throw new Error(`Unknown puzzle: ${id}`);
  return def;
};
