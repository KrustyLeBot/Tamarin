// Dev only (not in the production bundle): mounts one puzzle alone, without the hub.
// /harness.html?puzzle=sudoku&d=facile&n=0   (add &daily=2026-12-08 for a daily seed)
import { mount } from 'svelte';
import '../ui/theme.css';
import { dailySeed, levelSeed, type PlayResult, type PuzzleDef } from './types';

const q = new URLSearchParams(location.search);
const id = q.get('puzzle') ?? 'sudoku';
const mods = import.meta.glob<{ default: PuzzleDef }>('../puzzles/*/index.ts');
const load = mods[`../puzzles/${id}/index.ts`];
if (!load) throw new Error(`No puzzle ${id}`);
const def = (await load()).default;
const difficulty = q.get('d') ?? def.difficulties[0].id;
const seed = q.get('daily') ? dailySeed(id, q.get('daily')!) : levelSeed(id, difficulty, Number(q.get('n') ?? 0));
const w = window as unknown as { __harness: { saved: unknown; done: PlayResult | null; def: PuzzleDef } };
w.__harness = { saved: null, done: null, def };
document.body.style.cssText = 'margin:0;height:100dvh;display:flex;flex-direction:column';
const target = document.getElementById('app')!;
target.style.cssText = 'flex:1;min-height:0;position:relative';
mount(def.Play, {
  target,
  props: {
    seed,
    difficulty,
    saved: null,
    paused: false,
    onsave: (s: unknown) => (w.__harness.saved = s),
    ondone: (r: PlayResult) => {
      w.__harness.done = r;
      console.log('done', JSON.stringify(r));
    },
  },
});
