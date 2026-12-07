<script lang="ts">
  import { audio } from '../../audio';
  import { REG, kindDef } from '../../core';
  import { maxAltitude, troupeUnlocked } from '../../meta/profile';
  import { game } from '../../state/game.svelte';
  import Art from '../components/Art.svelte';
  import { fmt } from '../fmt';
  import { bossSections, itemSections, seenCount, totemSections, type Entry } from '../meta/collection';
  import CollectionGrid from '../meta/CollectionGrid.svelte';
  import CollectionSheet from '../meta/CollectionSheet.svelte';
  import PageHeader from '../meta/PageHeader.svelte';
  import TroupePortrait from '../meta/TroupePortrait.svelte';
  import Rich from '../components/Rich.svelte';

  type Tab = 'totems' | 'bosses' | 'items' | 'troupes' | 'stats';
  let tab = $state<Tab>('totems');
  let picked = $state<Entry | null>(null);

  const p = $derived(game.profile);
  const totems = $derived(totemSections(p));
  const bosses = $derived(bossSections(p));
  const items = $derived(itemSections(p));
  const troupes = $derived([...REG.troupes.values()]);
  const troupeSeen = $derived(troupes.filter((t) => troupeUnlocked(p, t.id)).length);
  const count = (s: Parameters<typeof seenCount>[0]) => seenCount(s).join(' / ');

  const tabs = $derived([
    { id: 'totems' as const, label: 'Totems', n: count(totems) },
    { id: 'bosses' as const, label: 'Prédateurs', n: count(bosses) },
    { id: 'items' as const, label: 'Objets & fruits', n: count(items) },
    { id: 'troupes' as const, label: 'Troupes', n: `${troupeSeen} / ${troupes.length}` },
    { id: 'stats' as const, label: 'Statistiques', n: '' },
  ]);

  const fav = $derived.by(() => {
    const top = Object.entries(p.stats.kindCounts).sort((a, b) => b[1] - a[1])[0];
    return top && REG.kinds.has(top[0]) ? { kind: kindDef(top[0]), n: top[1] } : null;
  });
  const winRate = $derived(p.stats.runs ? `${Math.round((p.stats.wins / p.stats.runs) * 100)} %` : '—');
  const rows = $derived<[string, string][]>([
    ['Expéditions terminées', fmt(p.stats.runs)],
    ['Ascensions gagnées', `${fmt(p.stats.wins)} (${winRate})`],
    ['Meilleur festin', `${fmt(p.stats.bestFeast)} nectar`],
    ['Plus grand festin', `${p.stats.mostEaters} mangeurs`],
    ['Étage le plus haut', String(p.stats.highestEtage)],
    ['Étage max. en mode infini', p.stats.endlessEtage ? String(p.stats.endlessEtage) : '—'],
    ['Festins', fmt(p.stats.feasts)],
    ['Fruits mangés', fmt(p.stats.fruitsEaten)],
    ['Branches franchies', fmt(p.stats.branchesWon)],
    ['Prédateurs repoussés', fmt(p.stats.bossesBeaten)],
    ['Noix récoltées', fmt(p.stats.noixEarned)],
    ['Noix dépensées', fmt(p.stats.noixSpent)],
    ['Balancers utilisés', fmt(p.stats.tosses)],
    ['Objets utilisés', fmt(p.stats.itemsUsed)],
    ['Totems achetés · vendus', `${fmt(p.stats.totemsBought)} · ${fmt(p.stats.totemsSold)}`],
    ['Défis du jour joués · gagnés', `${fmt(p.stats.dailyPlayed)} · ${fmt(p.stats.dailyWon)}`],
    ['Meilleure série du défi', `${p.daily.bestStreak} j`],
  ]);
  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
</script>

<div class="col">
  <PageHeader title="Collection" />
  <div class="tabs" role="tablist">
    {#each tabs as t (t.id)}
      <button role="tab" aria-selected={tab === t.id} class="tab" class:on={tab === t.id} onclick={() => { audio.sfx('click'); tab = t.id; }}>
        <span>{t.label}</span>{#if t.n}<small class="num">{t.n}</small>{/if}
      </button>
    {/each}
  </div>

  {#key tab}
    <div class="body">
      {#if tab === 'totems'}<CollectionGrid sections={totems} onpick={(e) => (picked = e)} />
      {:else if tab === 'bosses'}<CollectionGrid sections={bosses} onpick={(e) => (picked = e)} />
      {:else if tab === 'items'}<CollectionGrid sections={items} onpick={(e) => (picked = e)} />
      {:else if tab === 'troupes'}
        <div class="list">
          {#each troupes as t (t.id)}
            {@const open = troupeUnlocked(p, t.id)}
            {@const ach = t.unlock ? REG.achievements.get(t.unlock) : undefined}
            {@const won = p.stats.troupeWins[t.id]}
            <div class="trow" class:lock={!open}>
              <TroupePortrait art={t.art} size={64} locked={!open} />
              <div class="tt">
                <b>{t.name}</b>
                <small>{t.species}</small>
                {#if open}
                  <span class="tm">{won === undefined ? 'Aucune ascension gagnée' : `Meilleure victoire : altitude ${won}`} · {p.stats.troupeRuns[t.id] ?? 0} exp.</span>
                  <span class="td"><Rich text={t.desc} /></span>
                {:else if ach}
                  <span class="tm need"><Art name="locked" size={16} /> {ach.name}</span>
                  <span class="td"><Rich text={ach.desc} /></span>
                {/if}
              </div>
            </div>
          {/each}
        </div>
      {:else}
        <div class="stats">
          {#each rows as [k, v] (k)}<div class="srow"><span>{k}</span><b class="num">{v}</b></div>{/each}
          <div class="srow"><span>Fruit préféré</span>
            <b class="fav">{#if fav}<Art name={fav.kind.art} size={26} /><span class="num">{fav.kind.plural} · {fmt(fav.n)}</span>{:else}<span class="num">—</span>{/if}</b>
          </div>
        </div>
        <h3 class="hh">Dernières expéditions</h3>
        {#if p.history.length === 0}
          <p class="empty">Aucune expédition terminée pour l’instant.</p>
        {:else}
          <div class="hist">
            {#each p.history.slice(0, 10) as h, i (h.date + i)}
              {@const t = REG.troupes.get(h.troupe)}
              <div class="hrow">
                {#if t}<TroupePortrait art={t.art} size={40} />{/if}
                <div class="ht">
                  <b>{t?.name ?? h.troupe}</b>
                  <small>{fmtDate(h.date)} · altitude {h.altitude}{h.mode === 'daily' ? ' · défi du jour' : ''}</small>
                </div>
                <div class="hr">
                  <span class="res" class:won={h.won}>{h.won ? 'Victoire' : `Étage ${h.etage}`}</span>
                  <small class="num">{fmt(h.bestFeast)}</small>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      {/if}
    </div>
  {/key}
</div>
{#if picked}<CollectionSheet entry={picked} onclose={() => (picked = null)} />{/if}

<style>
  .col { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: var(--safe-top); }
  .tabs { flex: none; display: flex; gap: 8px; overflow-x: auto; padding: 4px 14px 10px; touch-action: pan-x; scrollbar-width: none; }
  .tabs::-webkit-scrollbar { display: none; }
  .tab { flex: none; min-height: 48px; padding: 4px 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; border-radius: 16px; background: rgba(255, 244, 214, 0.07); box-shadow: inset 0 0 0 1.5px var(--panel-line); font-weight: 800; font-size: 15px; line-height: 1.1; color: var(--ink-dim); }
  .tab small { font-size: 12px; color: var(--ink-faint); }
  .tab.on { background: linear-gradient(180deg, #ffe08a, var(--gold)); color: #3a2600; box-shadow: 0 4px 0 var(--gold-deep); }
  .tab.on small { color: #6b4a08; }
  .body { flex: 1; min-height: 0; overflow-y: auto; touch-action: pan-y; padding: 4px 16px calc(24px + var(--safe-bottom)); animation: in 0.2s var(--ease-out); }
  @keyframes in { from { opacity: 0; transform: translateY(6px); } }

  .list, .hist { display: flex; flex-direction: column; gap: 10px; }
  .trow, .hrow { display: flex; gap: 12px; align-items: center; padding: 10px 12px; border-radius: 20px; background: var(--panel); box-shadow: inset 0 0 0 1.5px var(--panel-line); }
  .trow { align-items: flex-start; }
  .tt { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .tt b, .ht b { font-family: var(--font-display); font-weight: 400; font-size: 19px; line-height: 1.1; }
  .tt small, .ht small { font-size: 13px; color: var(--ink-faint); font-weight: 600; }
  .tt small { font-style: italic; }
  .tm { font-size: 13px; font-weight: 800; color: var(--gold); margin-top: 3px; }
  .tm.need { display: flex; align-items: center; gap: 4px; color: var(--ink-dim); }
  .td { font-size: 14px; line-height: 1.2; margin-top: 2px; }
  .trow.lock { opacity: 0.8; }
  .ht { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .hr { display: flex; flex-direction: column; align-items: flex-end; flex: none; }
  .hr .res { font-family: var(--font-display); font-size: 17px; color: var(--ink-dim); }
  .hr .res.won { color: var(--gold); }
  .hr small { font-size: 12px; color: var(--ink-faint); }

  .stats { padding: 4px 16px; border-radius: 22px; background: var(--panel); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 5px 0 rgba(0, 0, 0, 0.28); }
  .srow { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 9px 0; border-bottom: 1px dashed var(--panel-line); font-weight: 700; font-size: 15px; }
  .srow:last-child { border: 0; }
  .srow b { font-size: 18px; font-weight: 400; color: var(--gold); text-align: right; }
  .fav { display: flex; align-items: center; gap: 6px; }
  .hh { margin: 20px 4px 8px; font-family: var(--font-display); font-weight: 400; font-size: 20px; }
  .empty { margin: 8px 0; text-align: center; color: var(--ink-faint); font-weight: 700; }
</style>
