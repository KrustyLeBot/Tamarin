<script lang="ts">
  import { audio } from '../../audio';
  import Art from '../components/Art.svelte';
  import type { Entry, Section } from './collection';

  let { sections, onpick }: { sections: Section[]; onpick: (e: Entry) => void } = $props();
</script>

{#each sections as sec (sec.title)}
  <section>
    <h3>{sec.title}<span class="num">{sec.entries.filter((e) => e.state === 'seen').length} / {sec.entries.length}</span></h3>
    <div class="grid">
      {#each sec.entries as e (e.id)}
        <button class="cell {e.state}" style="--rc:{e.tone}" onclick={() => { audio.sfx('click'); onpick(e); }} aria-label={e.state === 'seen' ? e.name : 'Inconnu'}>
          <span class="frame">
            {#if e.state === 'seen'}<Art name={e.art} size={44} />
            {:else if e.state === 'locked'}<span class="lk"><Art name="locked" size={28} /></span>
            {:else}<span class="q">?</span>{/if}
          </span>
          <span class="nm">{e.state === 'seen' ? e.name : e.state === 'locked' ? 'Verrouillé' : '???'}</span>
        </button>
      {/each}
    </div>
  </section>
{/each}

<style>
  section { margin-bottom: 18px; }
  h3 { margin: 0 4px 8px; display: flex; justify-content: space-between; align-items: baseline; font-family: var(--font-display); font-weight: 400; font-size: 18px; color: var(--ink-dim); }
  h3 span { font-size: 15px; color: var(--ink-faint); }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px 8px; }
  .cell { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; padding: 0; }
  .frame { position: relative; width: 100%; aspect-ratio: 1; display: grid; place-items: center; border-radius: 16px; background: linear-gradient(180deg, #24523a, #153324); box-shadow: inset 0 0 0 2.5px var(--rc), 0 4px 0 rgba(0, 0, 0, 0.35); transition: transform 0.08s; }
  .frame::before { content: ''; position: absolute; inset: 3px; border-radius: 13px; background: radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--rc) 28%, transparent), transparent 70%); }
  .frame > :global(*) { position: relative; filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.4)); }
  .cell:active .frame { transform: translateY(2px); }
  .unseen .frame, .locked .frame { background: #0b1a12; box-shadow: inset 0 0 0 2px rgba(255, 244, 214, 0.08), 0 4px 0 rgba(0, 0, 0, 0.35); }
  .unseen .frame::before, .locked .frame::before { display: none; }
  .q { font-family: var(--font-display); font-size: 30px; color: var(--ink-faint); filter: none !important; }
  .lk { opacity: 0.55; display: grid; }
  .nm { width: 100%; font-size: 12px; line-height: 1.1; font-weight: 700; text-align: center; color: var(--ink-dim); display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 2.2em; }
  .unseen .nm, .locked .nm { color: var(--ink-faint); }
</style>
