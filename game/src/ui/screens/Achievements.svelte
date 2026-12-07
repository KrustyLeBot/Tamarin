<script lang="ts">
  import { REG } from '../../core';
  import { game } from '../../state/game.svelte';
  import Art from '../components/Art.svelte';
  import Rich from '../components/Rich.svelte';
  import UnlockIcon from '../meta/UnlockIcon.svelte';
  import PageHeader from '../meta/PageHeader.svelte';
  import { KIND_LABEL, unlocksOf } from '../meta/unlocks';

  const defs = [...REG.achievements.values()];
  const earnedIds = $derived(new Set(game.profile.achievements));
  const earned = $derived(defs.filter((d) => earnedIds.has(d.id)));
  // Definition order is the designer's difficulty order.
  const todo = $derived(defs.filter((d) => !earnedIds.has(d.id)));
  const pct = $derived(defs.length ? (earned.length / defs.length) * 100 : 0);
</script>

<div class="col">
  <PageHeader title="Succès" />
  <div class="prog">
    <div class="pt"><span class="num big">{earned.length}</span><span class="num of">/ {defs.length}</span><small>débloqués</small></div>
    <span class="bar"><i style="width:{pct}%"></i></span>
  </div>
  <div class="body">
    {#each [...earned, ...todo] as d (d.id)}
      {@const got = earnedIds.has(d.id)}
      {@const hide = d.secret && !got}
      {@const un = unlocksOf(d.id)}
      <div class="row" class:got>
        <span class="art" class:dim={!got}>
          {#if hide}<span class="q">?</span>{:else}<Art name={d.art} size={44} />{/if}
        </span>
        <div class="tx">
          <b>{hide ? '???' : d.name}</b>
          <span class="ds">{#if hide}Succès secret : à toi de le trouver.{:else}<Rich text={d.desc} />{/if}</span>
          {#if un.length && !hide}
            <span class="un">
              {#each un as u (u.id)}
                <span class="chip"><UnlockIcon {u} />{KIND_LABEL[u.kind]} · {u.name}</span>
              {/each}
            </span>
          {/if}
        </div>
        {#if got}<span class="ok" aria-label="Obtenu">✓</span>{/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .col { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: var(--safe-top); }
  .prog { flex: none; display: flex; flex-direction: column; gap: 8px; padding: 2px 22px 12px; }
  .pt { display: flex; align-items: baseline; gap: 6px; }
  .big { font-size: 34px; color: var(--gold); line-height: 1; }
  .of { font-size: 20px; color: var(--ink-faint); }
  .pt small { margin-left: 4px; font-size: 14px; font-weight: 700; color: var(--ink-dim); }
  .bar { height: 12px; border-radius: 6px; background: rgba(0, 0, 0, 0.4); overflow: hidden; }
  .bar i { display: block; height: 100%; border-radius: 6px; background: linear-gradient(180deg, #ffe08a, var(--gold)); }
  .body { flex: 1; min-height: 0; overflow-y: auto; touch-action: pan-y; display: flex; flex-direction: column; gap: 10px; padding: 4px 16px calc(24px + var(--safe-bottom)); }
  .row { display: flex; align-items: flex-start; gap: 12px; padding: 12px 14px 12px 12px; border-radius: 20px; background: rgba(16, 40, 28, 0.55); box-shadow: inset 0 0 0 1.5px var(--panel-line); }
  .row.got { background: var(--panel); box-shadow: inset 0 0 0 2px rgba(255, 201, 74, 0.45), 0 4px 0 rgba(0, 0, 0, 0.25); }
  .art { flex: none; width: 56px; height: 56px; display: grid; place-items: center; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #2f6a4a, #153324); box-shadow: inset 0 0 0 2.5px rgba(255, 244, 214, 0.18); }
  .row.got .art { box-shadow: inset 0 0 0 2.5px rgba(255, 201, 74, 0.7); }
  .art.dim { background: #0f2519; }
  .art.dim :global(img) { filter: grayscale(1) brightness(0.55); }
  .q { font-family: var(--font-display); font-size: 28px; color: var(--ink-faint); }
  .tx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .tx b { font-family: var(--font-display); font-weight: 400; font-size: 19px; line-height: 1.1; }
  .row:not(.got) .tx b { color: var(--ink-dim); }
  .ds { font-size: 14px; line-height: 1.25; }
  .un { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 5px; }
  .chip { display: inline-flex; align-items: center; gap: 4px; padding: 2px 10px 2px 4px; border-radius: 12px; background: rgba(94, 224, 138, 0.12); box-shadow: inset 0 0 0 1.5px rgba(94, 224, 138, 0.35); font-size: 12px; font-weight: 800; color: var(--leaf); }
  .ok { flex: none; width: 26px; height: 26px; display: grid; place-items: center; border-radius: 50%; background: var(--gold); color: #3a2600; font-weight: 800; font-size: 15px; }
</style>
