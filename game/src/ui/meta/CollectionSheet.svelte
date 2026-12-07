<script lang="ts">
  import Art from '../components/Art.svelte';
  import Modal from '../components/Modal.svelte';
  import Rich from '../components/Rich.svelte';
  import { staticRules, type Entry } from './collection';

  let { entry, onclose }: { entry: Entry; onclose: () => void } = $props();
  const rules = $derived(staticRules(entry.id, entry.desc));
  const hidden = $derived(entry.state !== 'seen');
</script>

<Modal onclose={onclose}>
  <div class="wrap">
    <div class="card" class:hidden style="--rc:{entry.tone}">
      {#if entry.state === 'locked'}
        <Art name="locked" size={72} />
      {:else if hidden}
        <span class="q">?</span>
      {:else}
        <Art name={entry.art} size={88} />
      {/if}
      <span class="name">{hidden ? '???' : entry.name}</span>
      <span class="tag">{entry.tag}</span>
      {#if entry.cost !== undefined && !hidden}<span class="cost num"><Art name="chestnut" size={18} />{entry.cost}</span>{/if}
    </div>
    {#if entry.state === 'seen'}
      <p class="desc"><Rich text={rules.text} vars={rules.vars} /></p>
    {:else if entry.state === 'locked' && entry.need}
      <div class="need"><small>Se débloque avec le succès</small><b>{entry.need.name}</b><span><Rich text={entry.need.desc} /></span></div>
    {:else}
      <p class="desc dim">Pas encore rencontré : il apparaîtra dans cette fiche dès que tu le croiseras en expédition.</p>
    {/if}
  </div>
</Modal>

<style>
  .wrap { display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 10px 0 6px; }
  .card { --rc: var(--r-commun); position: relative; width: 150px; padding: 18px 8px 16px; display: flex; flex-direction: column; align-items: center; gap: 3px; border-radius: 22px; background: linear-gradient(180deg, #24523a, #153324); box-shadow: inset 0 0 0 3px var(--rc), 0 5px 0 rgba(0, 0, 0, 0.35); }
  .card::before { content: ''; position: absolute; inset: 4px; border-radius: 18px; background: radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--rc) 28%, transparent), transparent 70%); pointer-events: none; }
  .card.hidden { filter: saturate(0.4) brightness(0.8); }
  .card > :global(*) { position: relative; }
  .q { width: 72px; height: 72px; display: grid; place-items: center; font-family: var(--font-display); font-size: 48px; color: var(--ink-faint); }
  .name { font-family: var(--font-display); font-size: 19px; text-align: center; line-height: 1.1; margin-top: 4px; }
  .tag { font-size: 12px; font-weight: 800; color: var(--rc); letter-spacing: 0.04em; }
  .cost { position: absolute !important; top: -12px; right: -8px; display: flex; align-items: center; gap: 3px; padding: 2px 10px 2px 6px; border-radius: 12px; background: #1a1305; border: 2px solid var(--gold-deep); color: var(--gold); font-size: 16px; }
  .desc { margin: 0; text-align: center; font-size: 17px; line-height: 1.3; max-width: 340px; }
  .desc.dim { color: var(--ink-faint); font-size: 15px; font-weight: 600; }
  .need { display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center; max-width: 320px; padding: 12px 16px; border-radius: 16px; background: rgba(0, 0, 0, 0.3); font-size: 15px; line-height: 1.25; color: var(--ink-dim); }
  .need small { font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-faint); }
  .need b { font-family: var(--font-display); font-weight: 400; font-size: 20px; color: var(--gold); }
</style>
