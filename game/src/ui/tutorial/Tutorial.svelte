<script lang="ts">
  // The first expedition's coach marks. Each screen mounts one of these with its own `where`; the step shown
  // is picked from the run and from what the player already saw. Steps advance on real actions.
  import { onDestroy, untrack } from 'svelte';
  import { game } from '../../state/game.svelte';
  import { anchors } from './anchors';
  import Coach from './Coach.svelte';
  import { tuto } from './progress.svelte';
  import { craftFeast, craftStart, suggest, suggestWait, type Finger } from './script';

  let { where, ready = true }: { where: 'branch' | 'map' | 'reward' | 'shop'; ready?: boolean } = $props();

  interface Step {
    id: string;
    targets: string[];
    text: string;
    place?: 'auto' | 'top' | 'below' | 'bottom' | 'middle';
    button?: string;
    finger?: Finger;
    cycle?: boolean;
    dim?: number;
    /** Counts as seen when the screen is left while it shows. */
    onLeave?: boolean;
  }

  const run = $derived(game.view);
  let shopSub = $state(0);
  /** `stage:day` of the last crafted clearing, so a lesson is set up once per day. */
  let crafted = $state('');

  /** Where the ghost finger goes: the card, then the cell, twice. */
  const tapPlan = (hand: number, cell: number) => (): { x: number; y: number }[] => {
    const card = document.querySelector<HTMLElement>(`[data-hand="${hand}"]`)?.getBoundingClientRect();
    const at = anchors.cell?.(cell);
    if (!card || !at) return [];
    return [{ x: card.left + card.width / 2, y: card.top + card.height / 2 }, at, at];
  };

  /** The lesson the branch is at, null once they are all done. */
  const stage = $derived.by((): string | null => {
    if (!tuto.active || !run?.b || run.phase !== 'branch' || where !== 'branch') return null;
    if (!tuto.has('setup')) return 'setup';
    if (!tuto.has('eat')) return 'eat';
    if (!tuto.has('arrows')) return 'score';
    if (!tuto.has('quota')) return 'quota';
    if (!tuto.has('ripen')) return 'ripen';
    if (!tuto.has('balancer') && run.b.tossesLeft > 0) return 'balancer';
    if (!tuto.has('festin2')) return 'festin2';
    if (!tuto.has('festin3')) return 'festin3';
    return null;
  });

  // Steps that complete by a real action are detected here, never inside `step`.
  $effect(() => {
    if (!tuto.active || !run || where !== 'branch') return;
    const s = run.stats;
    const b = run.b;
    if (tuto.has('setup') && s.feasts > 0 && !tuto.has('eat')) tuto.mark('eat');
    if (tuto.has('eat') && b && (b.day >= 2 || !b.hand.some((t) => t.kind === 'fraise')) && tuto.has('quota') && !tuto.has('ripen')) tuto.mark('ripen');
    if (s.mostEaters >= 2 && tuto.has('balancer') && !tuto.has('festin2')) tuto.mark('festin2');
    if (s.mostEaters >= 3 && !tuto.has('festin3')) tuto.mark('festin3');
    // A player who cannot get a festin after several days is not stuck in the lesson.
    if (b && b.day >= 8) for (const id of ['ripen', 'festin2', 'festin3']) tuto.mark(id);
    if (s.tosses > 0 && !tuto.has('balancer')) tuto.mark('balancer');
  });

  // Crafts the clearing a lesson needs, once per day, while nothing is animating.
  $effect(() => {
    const st = stage;
    const r = run;
    if (!st || !r?.b || game.anim) return;
    untrack(() => {
      const key = `${st}:${r.b!.day}`;
      if (st === 'setup') {
        tuto.mark('setup');
        if (r.etage === 1 && r.branch === 0 && r.b!.day === 0) game.setRun(craftStart(r));
        return;
      }
      if (st !== 'festin2' && st !== 'festin3') return;
      if (crafted === key) return;
      crafted = key;
      const next = craftFeast(r, st === 'festin2' ? 2 : 3);
      if (next) game.setRun(next);
      else tuto.mark(st);
    });
  });

  const step = $derived.by((): Step | null => {
    if (!tuto.active || !run || game.pauseOpen) return null;
    if (where === 'branch') {
      if (game.anim || run.phase !== 'branch' || !run.b || !stage) return null;
      const b = run.b;
      if (stage === 'eat') {
        const s = suggest(run, { kind: 'banane', minEaters: 1 });
        return {
          id: 'eat', targets: ['board', 'hand'], place: 'below', dim: 0.5,
          text: 'Les tamarins vont vers les fruits mûrs proches. Pose une banane près d’un tamarin : touche le fruit, puis la case, puis encore la case.',
          finger: s ? { kind: 'taps', points: tapPlan(s.hand, s.cell) } : null,
        };
      }
      if (stage === 'score') {
        if (tuto.hold && !tuto.has('score')) {
          return { id: 'score', targets: ['pulpe', 'zeste', 'nectar'], cycle: true, place: 'bottom', button: 'Compris', text: 'Un tamarin a mangé : Grignotage. Pulpe × Zeste = nectar. Plus ils sont nombreux, plus la Zeste monte.' };
        }
        if (!tuto.hold) {
          return { id: 'arrows', targets: ['board'], place: 'top', dim: 0.4, button: 'Compris', text: 'Les flèches montrent où chaque tamarin ira ce soir, dans l’ordre des numéros. Rien n’est caché : prépare ton coup.' };
        }
        return null;
      }
      if (stage === 'ripen') {
        const s = suggestWait(run, 'fraise');
        return {
          id: 'ripen', targets: ['board', 'hand'], place: 'below', dim: 0.5,
          text: 'Une fraise met 1 jour à mûrir : le chiffre compte les jours. Pose-la, elle n’attire personne ce soir.',
          finger: s ? { kind: 'taps', points: tapPlan(s.hand, s.cell) } : null,
        };
      }
      if (stage === 'festin2' || stage === 'festin3') {
        const n = stage === 'festin2' ? 2 : 3;
        if (crafted !== `${stage}:${b.day}`) return null;
        const s = suggest(run, { kind: 'banane', minEaters: n });
        return {
          id: stage, targets: ['board', 'hand'], place: 'below', dim: 0.5,
          text: n === 2
            ? 'Un fruit mûr attend près d’un tamarin. Nourris-en un autre : deux mangeurs, c’est un festin ! Zeste 2.'
            : 'Deux fruits mûrs attendent. Nourris le troisième tamarin : Grand festin, Zeste 4 !',
          finger: s ? { kind: 'taps', points: tapPlan(s.hand, s.cell) } : null,
        };
      }
      if (stage === 'balancer') {
        return { id: 'balancer', targets: ['toss'], place: 'top', dim: 0.5, button: 'Compris', finger: { kind: 'tap' }, text: 'Main inutile ? Balancer jette toute la main et en pioche une autre, sans coûter un jour.' };
      }
      if (stage === 'quota') {
        return { id: 'quota', targets: ['quota', 'days'], place: 'middle', button: 'Compris', text: 'Atteins le quota de nectar avant la fin des jours. Se reposer fait passer un jour : les fruits mûrissent quand même.' };
      }
      return null;
    }
    if (where === 'reward') {
      if (!ready || tuto.has('reward')) return null;
      return { id: 'reward', targets: [document.querySelector('[data-tuto="interest"]') ? 'interest' : 'total'], place: 'top', button: 'Compris', onLeave: true, text: 'Chaque jour restant rapporte une noix. Les noix s’échangent contre des totems : garde-en, 1 noix de plus par tranche de 5 !' };
    }
    if (where === 'shop') {
      if (!ready || tuto.has('shop') || run.shop?.open) return null;
      return shopSub === 0
        ? { id: 'shop0', targets: ['shelf'], place: 'bottom', button: 'Suivant', text: 'Les totems changent la façon dont tes festins marquent.' }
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
    const t = setTimeout(() => (shownId = id), id.startsWith('shop') ? 1100 : id === 'eat' ? 800 : 650);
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
    } else if (s.id === 'arrows') {
      tuto.mark('score');
      tuto.mark('arrows');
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
