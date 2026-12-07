
import { act, newRun } from '../src/core';
import { bestChain } from './bot';
(() => {
  const reach: Record<string, number> = {};
  const lens: number[] = [];
  for (let n = 0; n < 60; n++) {
    let run = newRun({ seed: `s-${n}`, mode: 'normal', troupe: 'empereur', altitude: 0 });
    for (let g = 0; g < 3000 && run.phase !== 'lost' && run.phase !== 'won'; g++) {
      if (run.phase === 'map') run = act(run, { a: 'start' }).run;
      else if (run.phase === 'branch') { const b = bestChain(run, 3000)!; lens.push(b.path.length); run = act(run, { a: 'chain', path: b.path }).run; }
      else if (run.phase === 'reward') run = act(run, { a: 'collect' }).run;
      else if (run.phase === 'shop') {
        for (const o of run.shop!.offers) if (o.type === 'totem' && run.noix >= o.cost && run.totems.length < run.totemSlots) run = act(run, { a: 'buy', uid: o.uid }).run;
        run = act(run, { a: 'leaveShop' }).run;
      }
    }
    const k = run.phase === 'won' ? 'won' : `${run.etage}.${run.branch}`;
    reach[k] = (reach[k] ?? 0) + 1;
  }
  const hist: Record<number, number> = {};
  for (const l of lens) hist[l] = (hist[l] ?? 0) + 1;
  console.log('reach', JSON.stringify(reach)); console.log('lens', JSON.stringify(hist));
})();
