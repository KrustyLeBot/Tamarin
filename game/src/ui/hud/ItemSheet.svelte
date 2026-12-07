<script lang="ts">
  import { itemDef, itemSellValue, kindDef, type RunState } from '../../core';
  import { game } from '../../state/game.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import Modal from '../components/Modal.svelte';
  import Rich from '../components/Rich.svelte';
  import TotemCard from '../components/TotemCard.svelte';
  import { FAMILY, levelUps } from '../shop/info';

  let { run, index, onclose, onpick, canUseHere = true, onused, onbeforesell }: {
    run: RunState;
    index: number;
    onclose: () => void;
    onpick: (index: number, target: 'hand' | 'cells', max: number) => void;
    canUseHere?: boolean;
    /** Called after a successful use, with the kinds that gained a level. */
    onused?: (levels: { kind: string; level: number }[]) => void;
    onbeforesell?: (index: number) => void;
  } = $props();
  const id = $derived(run.items[index]);
  const def = $derived(id ? itemDef(id) : null);
  let stage = $state<'info' | 'kind' | 'totem'>('info');
  const usable = $derived(!!def && canUseHere && (def.where === 'any' || run.phase === 'branch') && (!def.canUse || def.canUse(run)));
  const color = $derived(def?.family === 'greffe' ? '#f0b25a' : def?.family === 'ruse' ? '#c79bff' : '#7bd88f');
  const engraisKind = $derived(def && def.family === 'engrais' && def.id.startsWith('engrais_') ? def.id.slice('engrais_'.length) : null);

  function use(extra?: { kind?: string; slot?: number }) {
    const before = game.run!;
    if (game.dispatch({ a: 'item', index, use: extra })) {
      const after = game.run!;
      onclose();
      onused?.(levelUps(before, after));
    }
  }
  function start() {
    if (!def) return;
    if (def.target === 'none') use();
    else if (def.target === 'kind') stage = 'kind';
    else if (def.target === 'totem') stage = 'totem';
    else if (def.target === 'hand' || def.target === 'cells') {
      const i = index;
      onclose();
      onpick(i, def.target, def.maxTargets ?? 1);
    }
  }
</script>

<Modal onclose={onclose}>
  {#if def}
    <div class="wrap">
      <div class="hero" style="--hc:{color}"><Art name={def.art} size={72} /></div>
      <span class="fam" style="--hc:{color}">{FAMILY[def.family]}</span>
      <h3>{def.name}</h3>
      <p class="desc"><Rich text={def.desc} /></p>
      {#if stage === 'info'}
        {#if engraisKind}
          {@const lvl = run.kindLevels[engraisKind] ?? 1}
          <p class="lvl">{kindDef(engraisKind).plural} : niveau {lvl} → <b>{lvl + 1}</b></p>
        {/if}
        <Button size="l" full disabled={!usable} onclick={start}>Utiliser</Button>
        {#if !usable}<span class="why">{def.where === 'branch' && run.phase !== 'branch' ? 'À utiliser pendant une branche' : 'Inutilisable maintenant'}</span>{/if}
        <Button variant="ghost" full sound="sell" onclick={() => { onbeforesell?.(index); game.dispatch({ a: 'sellItem', index }); onclose(); }}>Vendre pour {itemSellValue(def.id)} <Art name="chestnut" size={20} /></Button>
      {:else if stage === 'kind'}
        <p class="pick">Quel fruit ?</p>
        <div class="kinds">
          {#each run.kinds as k (k)}
            <button class="kind" style="--kc:{kindDef(k).color}" onclick={() => use({ kind: k })}>
              <Art name={kindDef(k).art} size={44} /><span>{kindDef(k).plural}</span><small class="num">niv. {run.kindLevels[k] ?? 1}</small>
            </button>
          {/each}
        </div>
      {:else}
        <p class="pick">Quel totem ?</p>
        <div class="totems">
          {#each run.totems as t, i (t.uid)}<div class="tc"><TotemCard inst={t} {run} onclick={() => use({ slot: i })} /></div>{/each}
        </div>
      {/if}
    </div>
  {/if}
</Modal>

<style>
  .wrap { display: flex; flex-direction: column; align-items: center; gap: 8px; padding-top: 8px; }
  .hero { width: 112px; height: 112px; border-radius: 28px; display: grid; place-items: center; background: linear-gradient(180deg, #6a4d2b, #4a3320); box-shadow: inset 0 0 0 3px var(--hc), 0 6px 0 rgba(0, 0, 0, 0.3); animation: pop 0.35s var(--ease-back); }
  @keyframes pop { from { transform: scale(0.65); opacity: 0; } }
  .fam { padding: 2px 12px; border-radius: 12px; background: var(--hc); color: #10281a; font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
  h3 { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 24px; text-align: center; }
  .desc { margin: 0 0 4px; text-align: center; font-size: 17px; line-height: 1.3; max-width: 340px; }
  .lvl { margin: 0 0 4px; color: var(--ink-dim); font-weight: 800; font-size: 15px; text-transform: capitalize; }
  .lvl b { color: var(--leaf); }
  .why { color: var(--ink-faint); font-size: 14px; font-weight: 700; }
  .pick { margin: 0; font-family: var(--font-display); font-size: 18px; color: var(--ink-dim); }
  .kinds { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; width: 100%; }
  .kind { display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 10px 4px 8px; border-radius: 16px; background: color-mix(in srgb, var(--kc) 16%, #10281c); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--kc) 55%, transparent), 0 4px 0 rgba(0, 0, 0, 0.3); font-weight: 700; font-size: 14px; text-transform: capitalize; }
  .kind small { font-size: 12px; color: var(--ink-dim); }
  .kind:active { transform: translateY(3px); }
  .totems { display: grid; grid-template-columns: repeat(auto-fill, minmax(64px, 1fr)); gap: 10px; width: 100%; }
</style>
