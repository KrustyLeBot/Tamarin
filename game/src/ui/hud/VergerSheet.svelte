<script lang="ts">
  import { LEVEL_TILE_PULPE, LEVEL_ZESTE, TILE_PULPE, deckCounts, kindDef, modDef, type RunState } from '../../core';
  import Art from '../components/Art.svelte';
  import Modal from '../components/Modal.svelte';
  import { fmtZeste } from '../fmt';

  let { run, onclose }: { run: RunState; onclose: () => void } = $props();
  const counts = $derived(deckCounts(run));
  const mods = $derived.by(() => {
    const m: Record<string, number> = {};
    for (const t of run.deck) if (t.mod) m[t.mod] = (m[t.mod] ?? 0) + 1;
    return Object.entries(m);
  });
  const ripened = $derived(run.deck.filter((t) => t.bonus).length);
</script>

<Modal title="Verger" onclose={onclose}>
  <div class="head"><span>{run.deck.length} fruits</span>{#if run.b}<span>· {run.b.bag.length} dans le sac</span>{/if}</div>
  <div class="list">
    {#each run.kinds as k (k)}
      {@const lvl = run.kindLevels[k] ?? 1}
      <div class="row" style="--kc:{kindDef(k).color}">
        <Art name={kindDef(k).art} size={40} />
        <div class="name">{kindDef(k).plural}<small>×{counts[k] ?? 0}</small></div>
        <div class="lvl num">Niv. {lvl}</div>
        <div class="vals">
          <span class="pulpe num">{TILE_PULPE + (lvl - 1) * LEVEL_TILE_PULPE}</span><small>Pulpe</small>
          <span class="zeste num">+{fmtZeste((lvl - 1) * LEVEL_ZESTE)}</span><small>Zeste</small>
        </div>
      </div>
    {/each}
  </div>
  {#if mods.length}
    <h3>Fruits spéciaux</h3>
    <div class="mods">
      {#each mods as [id, n] (id)}
        <div class="mod"><Art name={modDef(id).art} size={26} /><span>{modDef(id).name}</span><b class="num">×{n}</b></div>
      {/each}
    </div>
  {/if}
  {#if ripened}<p class="note">{ripened} fruit{ripened > 1 ? 's ont' : ' a'} mûri.</p>{/if}
</Modal>

<style>
  .head { display: flex; justify-content: center; gap: 8px; margin: -4px 0 12px; color: var(--ink-dim); font-weight: 700; }
  .list { display: flex; flex-direction: column; gap: 8px; }
  .row { display: grid; grid-template-columns: 44px 1fr auto auto; align-items: center; gap: 10px; padding: 6px 12px 6px 8px; border-radius: 14px; background: color-mix(in srgb, var(--kc) 13%, #0f241a); box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--kc) 40%, transparent); }
  .name { text-transform: capitalize; font-weight: 800; font-size: 17px; line-height: 1.05; display: flex; flex-direction: column; }
  .name small { color: var(--ink-dim); font-weight: 700; font-size: 13px; }
  .lvl { font-size: 15px; color: var(--gold); }
  .vals { display: grid; grid-template-columns: auto auto; column-gap: 5px; align-items: baseline; justify-items: end; font-size: 16px; line-height: 1.1; }
  .vals small { font-size: 10px; font-weight: 800; color: var(--ink-faint); justify-self: start; text-transform: uppercase; }
  h3 { margin: 16px 0 8px; font-family: var(--font-display); font-weight: 400; font-size: 18px; color: var(--ink-dim); }
  .mods { display: flex; flex-wrap: wrap; gap: 8px; }
  .mod { display: flex; align-items: center; gap: 6px; padding: 4px 12px 4px 6px; border-radius: 20px; background: rgba(0, 0, 0, 0.3); font-weight: 700; font-size: 14px; }
  .mod b { color: var(--gold); }
  .note { text-align: center; color: var(--ink-faint); font-size: 14px; margin: 12px 0 0; }
</style>
