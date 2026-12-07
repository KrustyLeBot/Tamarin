<script lang="ts">
  // The first expedition's coach marks. Each screen mounts one of these with its own `where`; the step shown
  // is picked from the run and from what the player already saw. Steps advance on real actions.
  import { onDestroy, untrack } from 'svelte';
  import { game } from '../../state/game.svelte';
  import Coach from './Coach.svelte';
  import { easyChain } from './chains';
  import { tuto } from './progress.svelte';

  let { where, ready = true }: { where: 'branch' | 'map' | 'reward' | 'shop'; ready?: boolean } = $props();

  type Finger = { kind: 'path'; cells: number[]; cols: number; rows: number } | { kind: 'tap' } | null;
  interface Step {
    id: string;
    targets: string[];
    text: string;
    place?: 'auto' | 'top' | 'bottom' | 'middle';
    button?: string;
    finger?: Finger;
    cycle?: boolean;
    dim?: number;
    /** Counts as seen when the screen is left while it shows. */
    onLeave?: boolean;
  }

  const run = $derived(game.view);
  let shopSub = $state(0);

  // Steps that complete by a real action are detected here, never inside `step`.
  $effect(() => {
    if (!tuto.active || !run) return;
    if (where === 'branch') {
      if (run.stats.chains > 0 && !tuto.has('chain')) tuto.mark('chain');
      if (run.stats.tosses > 0 && !tuto.has('balancer')) tuto.mark('balancer');
    }
  });

  const step = $derived.by((): Step | null => {
    if (!tuto.active || !run || game.pauseOpen) return null;
    if (where === 'branch') {
      if (game.anim || run.phase !== 'branch' || !run.b) return null;
      if (!tuto.has('chain')) {
        const cells = easyChain(run);
        return {
          id: 'chain', targets: ['board'], place: 'top', dim: 0.5, text: 'Relie au moins 3 fruits identiques : glisse le doigt de l’un à l’autre.',
          finger: cells ? { kind: 'path', cells, cols: run.b.rules.cols, rows: run.b.rules.rows } : null,
        };
      }
      if (tuto.hold && !tuto.has('score')) {
        return { id: 'score', targets: ['pulpe', 'zeste', 'nectar'], cycle: true, place: 'bottom', button: 'Compris', text: 'Pulpe × Zeste = nectar. Plus la chaîne est longue, plus les deux montent.' };
      }
      if (!tuto.hold && !tuto.has('quota')) {
        return { id: 'quota', targets: ['quota', 'pips'], place: 'middle', button: 'Compris', text: 'Atteins le quota avant d’épuiser tes Cueillettes.' };
      }
      if (tuto.has('quota') && !tuto.has('balancer') && run.b.tossesLeft > 0) {
        return { id: 'balancer', targets: ['toss'], place: 'top', dim: 0.5, button: 'Compris', finger: { kind: 'tap' }, text: `Coincé ? Balance jusqu’à ${run.b.rules.tossSize} fruits pour en faire tomber d’autres.` };
      }
      return null;
    }
    if (where === 'reward') {
      if (!ready || tuto.has('reward')) return null;
      return { id: 'reward', targets: [document.querySelector('[data-tuto="interest"]') ? 'interest' : 'total'], place: 'top', button: 'Compris', onLeave: true, text: 'Les noix s’échangent contre des totems. Garde-en : 1 noix de plus par tranche de 5 !' };
    }
    if (where === 'shop') {
      if (!ready || tuto.has('shop') || run.shop?.open) return null;
      return shopSub === 0
        ? { id: 'shop0', targets: ['shelf'], place: 'bottom', button: 'Suivant', text: 'Les totems changent la façon dont tes chaînes marquent.' }
        : { id: 'shop1', targets: ['totems'], place: 'top', button: 'Compris', text: 'Leur ordre compte : ils jouent de gauche à droite.' };
    }
    if (run.phase !== 'map') return null;
    if (!tuto.has('climb') && run.etage === 1 && run.stats.branchesWon === 0) {
      return { id: 'climb', targets: ['climb'], place: 'top', dim: 0.55, finger: { kind: 'tap' }, onLeave: true, text: 'Un étage, c’est 3 branches à franchir. Touche Grimper !' };
    }
    if (!tuto.has('boss') && run.stats.branchesWon > 0) {
      return { id: 'boss', targets: ['boss'], place: 'bottom', button: 'Compris', text: 'Le Prédateur change une règle. Lis-la avant de grimper.' };
    }
    return null;
  });

  let shownId = $state<string | null>(null);
  $effect(() => {
    const id = step?.id ?? null;
    if (id === untrack(() => shownId)) return;
    shownId = null;
    if (!id) return;
    const t = setTimeout(() => (shownId = id), id === 'chain' ? 700 : id.startsWith('shop') ? 1100 : 650);
    return () => clearTimeout(t);
  });
  const current = $derived(step && step.id === shownId ? step : null);

  function next(): void {
    const s = current;
    if (!s) return;
    if (s.id === 'shop0') shopSub = 1;
    else if (s.id === 'shop1') tuto.mark('shop');
    else if (s.id === 'score') {
      tuto.mark('score');
      tuto.hold = false;
    } else if (s.id === 'boss') {
      tuto.mark('boss');
      tuto.finish();
    } else tuto.mark(s.id);
  }

  // A plain copy: reading the derived inside onDestroy warns (its effect is already gone).
  let lastLeave = '';
  $effect(() => {
    lastLeave = current?.onLeave ? current.id : '';
  });

  onDestroy(() => {
    if (lastLeave) tuto.mark(lastLeave);
    if (where === 'branch') tuto.hold = false;
  });
</script>

{#if current}
  {#key current.id}
    <Coach targets={current.targets} text={current.text} place={current.place} button={current.button} finger={current.finger} cycle={current.cycle} dim={current.dim} onnext={next} onskip={() => tuto.finish()} />
  {/key}
{/if}
