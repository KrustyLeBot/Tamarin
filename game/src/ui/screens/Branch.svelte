<script lang="ts">
  import { untrack } from 'svelte';
  import { audio } from '../../audio';
  import { placeError, previewDay, type Tile } from '../../core';
  import { game, type Anim } from '../../state/game.svelte';
  import Board from '../board/Board.svelte';
  import Fx from '../board/Fx.svelte';
  import Hand from '../board/Hand.svelte';
  import type { HudApi, ScoreView } from '../board/hudapi';
  import { cancelSequence, makeControl, playEvents } from '../board/sequencer';
  import { reducedMotion } from '../feedback';
  import BottomBar from '../hud/BottomBar.svelte';
  import ItemSheet from '../hud/ItemSheet.svelte';
  import QuotaBar from '../hud/QuotaBar.svelte';
  import ScoreLine from '../hud/ScoreLine.svelte';
  import TopBar from '../hud/TopBar.svelte';
  import TotemRow from '../hud/TotemRow.svelte';
  import TotemSheet from '../hud/TotemSheet.svelte';
  import VergerSheet from '../hud/VergerSheet.svelte';
  import { tuto } from '../tutorial/progress.svelte';
  import Tutorial from '../tutorial/Tutorial.svelte';
  import { useRun } from '../useRun';

  const rs = useRun((r) => r.phase === 'branch' || !!r.b);
  const run = $derived(rs.run);
  const b = $derived(run.b!);

  let boardC: Board;
  let handC: Hand;
  let fxC: Fx;
  let topBar: TopBar;
  let quotaBar: QuotaBar;
  let scoreLine: ScoreLine;
  let totemRow: TotemRow;
  let stage: HTMLElement;
  let flashEl: HTMLElement;

  // The player's choice for today: a card, then a cell (tap twice to confirm), or a rest.
  let selHand = $state<number | null>(null);
  let selCell = $state<number | null>(null);
  let restArmed = $state(false);
  let pick = $state<{ index: number; target: 'hand' | 'cells'; max: number; chosen: number[] } | null>(null);
  let sheet = $state<{ kind: 'totem'; slot: number } | { kind: 'item'; index: number } | { kind: 'verger' } | null>(null);

  const score = $state<ScoreView>({ mode: 'idle', label: '', eaters: 0, pulpe: 0, zeste: 1, nectar: null });
  let quotaOv = $state<number | null>(null);
  let noixOv = $state<number | null>(null);
  let daysOv = $state<number | null>(null);
  let handOv = $state<Tile[] | null>(null);
  let quiet = $state(false);
  let badges = $state<Record<number, string>>({});
  let hidden = $state<Record<number, boolean>>({});

  const busy = $derived(!!game.anim);
  const handShown = $derived(handOv ?? b.hand);
  const tile = $derived(!busy && selHand !== null ? (b.hand[selHand] ?? null) : null);

  // ---------------------------------------------------------------- what the choice would do
  const legal = $derived.by((): Set<number> => {
    const set = new Set<number>();
    if (busy) return set;
    if (pick?.target === 'cells') {
      b.fruits.forEach((_, i) => !b.rocks[i] && set.add(i));
      return set;
    }
    if (!tile) return set;
    for (let c = 0; c < b.fruits.length; c++) if (placeError(b, c, tile) === null) set.add(c);
    return set;
  });

  // One preview per legal cell, once per selection: the badges.
  const scores = $derived.by((): Record<number, number> => {
    const out: Record<number, number> = {};
    if (!tile || selHand === null || pick) return out;
    for (const c of legal) out[c] = previewDay(run, selHand, c)?.score ?? 0;
    return out;
  });

  const restPv = $derived(busy || run.phase !== 'branch' ? null : previewDay(run, null, null));
  const choicePv = $derived(tile && selCell !== null && selHand !== null && !busy ? previewDay(run, selHand, selCell) : null);
  const pv = $derived(choicePv ?? restPv);
  const ghost = $derived(tile && selCell !== null && choicePv ? { tile, wait: choicePv.wait ?? 0 } : null);

  const live = $derived.by((): { view: ScoreView; hint: string } => {
    const idle: ScoreView = { mode: 'idle', label: '', eaters: 0, pulpe: 0, zeste: 1, nectar: null };
    if (pick) return { view: idle, hint: pick.target === 'hand' ? 'Choisis le fruit de ta main' : 'Choisis une case de la clairière' };
    const p = restArmed ? restPv : choicePv;
    if (p && p.eaters > 0) return { view: { mode: 'live', label: p.label, eaters: p.eaters, pulpe: p.pulpe, zeste: p.zeste, nectar: p.score }, hint: '' };
    if (restArmed) return { view: idle, hint: 'Se reposer : personne ne mange' };
    if (choicePv) return { view: idle, hint: 'Personne ne mange aujourd’hui' };
    if (tile) return { view: idle, hint: 'Touche une case pour y poser le fruit' };
    return { view: idle, hint: 'Choisis un fruit de ta main' };
  });
  const view = $derived<ScoreView>(game.anim || tuto.hold ? score : live.view);

  function clearChoice(): void {
    selHand = null;
    selCell = null;
    restArmed = false;
  }

  function resetOverrides(): void {
    quotaOv = noixOv = daysOv = null;
    handOv = null;
    quiet = false;
    badges = {};
    hidden = {};
    score.mode = 'idle';
    score.nectar = null;
  }

  // ---------------------------------------------------------------- animation of an action
  const hud: HudApi = {
    el: (n) => (n === 'noix' ? topBar.noixTarget() : n === 'quota' ? quotaBar.el('quota') : n === 'boss' ? quotaBar.el('boss') : scoreLine.el(n)),
    totemEl: (uid) => totemRow.card(uid)?.el() ?? null,
    setScore: (p) => Object.assign(score, p),
    bump: (w) => scoreLine.bump(w),
    slam: () => scoreLine.slam(),
    setQuota: (n) => (quotaOv = n),
    setNoix: (n) => {
      noixOv = n;
      topBar.bumpNoix();
    },
    setDays: (n) => (daysOv = n),
    setBadge: (uid, t) => (badges[uid] = t),
    bumpTotem: (uid) => totemRow.card(uid)?.pulse(),
    hideTotem: (uid) => (hidden[uid] = true),
    crumbleTotem: (uid) => {
      const el = totemRow.card(uid)?.el();
      if (!el) return;
      el.animate(
        [{ transform: 'scale(1) rotate(0)', opacity: 1 }, { transform: 'scale(1.12) rotate(-6deg)', opacity: 1, offset: 0.25 }, { transform: 'translateY(40px) scale(0.3) rotate(25deg)', opacity: 0 }],
        { duration: 420, easing: 'ease-in', fill: 'forwards' },
      );
      const center = el.getBoundingClientRect();
      fxC.burst(center.left + center.width / 2, center.top + center.height / 2, '#a9bdb0', 14, 1);
      setTimeout(() => (hidden[uid] = true), 430);
    },
    bossPulse: () => quotaBar.pulseBoss(),
    toast: (t) => game.toast(t),
    shake: (a) => {
      if (reducedMotion()) return;
      const amp = 3 + 10 * a;
      const k = (n: number) => ({ transform: `translate(${(Math.random() - 0.5) * 2 * amp * n}px, ${(Math.random() - 0.5) * 2 * amp * n}px)` });
      stage.animate([k(0), k(1), k(0.85), k(0.6), k(0.4), k(0.2), k(0)], { duration: 280 + 260 * a, easing: 'ease-out' });
    },
    flash: (a) => {
      if (reducedMotion()) return;
      flashEl.animate([{ opacity: 0 }, { opacity: 0.08 + 0.32 * a, offset: 0.2 }, { opacity: 0 }], { duration: 380 });
    },
    cardRect: (id) => handC?.cardRect(id) ?? null,
    takeCard: (id) => {
      quiet = true;
      handOv = (handOv ?? b.hand).filter((t) => t.id !== id);
    },
    clearHand: () => {
      quiet = false;
      handOv = [];
    },
    dealCards: (tiles) => {
      quiet = false;
      handOv = [...(handOv ?? b.hand), ...tiles];
    },
  };

  let skipNow: (() => void) | null = null;
  let wasAnimating = false;

  // Held numbers (tutorial) are released once the tutorial lets go of them.
  $effect(() => {
    if (!tuto.hold && !untrack(() => game.anim)) untrack(resetOverrides);
  });

  function runAnim(a: Anim): () => void {
    const ctl = makeControl();
    const ctx = { before: a.before, after: a.after, speed: game.settings.fast ? 2 : 1, board: boardC, fx: fxC, hud, ctl };
    const stop = () => {
      cancelSequence(ctl);
      fxC.clear();
    };
    skipNow = stop;
    void playEvents(a.events, ctx).then(() => {
      if (!ctl.cancelled && game.anim === a) game.settle();
    });
    return () => {
      stop();
      skipNow = null;
    };
  }

  $effect(() => {
    const a = game.anim;
    if (!a) {
      untrack(() => {
        if (wasAnimating) tuto.maybeHold();
        wasAnimating = false;
        if (!tuto.hold) resetOverrides();
      });
      return;
    }
    wasAnimating = true;
    return untrack(() => runAnim(a));
  });

  function skip(e: PointerEvent): void {
    if (!game.anim) return;
    e.stopPropagation();
    e.preventDefault();
    skipNow?.();
    game.settle();
  }

  // ---------------------------------------------------------------- player actions
  function toggle(list: number[], v: number, max: number): number[] {
    if (list.includes(v)) return list.filter((x) => x !== v);
    if (list.length >= max) {
      audio.sfx('invalid');
      return list;
    }
    return [...list, v];
  }

  function tapCard(i: number): void {
    if (busy) return;
    audio.sfx('click');
    if (pick?.target === 'hand') {
      pick.chosen = toggle(pick.chosen, i, pick.max);
      return;
    }
    restArmed = false;
    if (selHand === i) return clearChoice();
    selHand = i;
    const t = b.hand[i];
    if (selCell !== null && t && placeError(b, selCell, t)) selCell = null;
  }

  function tapCell(cell: number): void {
    if (busy) return;
    if (pick?.target === 'cells') {
      audio.sfx('click');
      pick.chosen = toggle(pick.chosen, cell, pick.max);
      return;
    }
    if (selHand === null) {
      restArmed = false;
      return;
    }
    if (!legal.has(cell)) return;
    if (selCell === cell) {
      const hand = selHand;
      clearChoice();
      game.dispatch({ a: 'place', hand, cell });
      return;
    }
    audio.sfx('click');
    selCell = cell;
  }

  function tapRest(): void {
    if (busy) return;
    if (restArmed) {
      clearChoice();
      game.dispatch({ a: 'rest' });
      return;
    }
    audio.sfx('click');
    selHand = null;
    selCell = null;
    restArmed = true;
  }

  function toss(): void {
    clearChoice();
    game.dispatch({ a: 'toss' });
  }

  function startPick(index: number, target: 'hand' | 'cells', max: number): void {
    clearChoice();
    pick = { index, target, max, chosen: [] };
  }

  function cancelPick(): void {
    pick = null;
  }

  function confirmPick(): void {
    if (!pick) return;
    const { index, target, chosen } = pick;
    if (game.dispatch({ a: 'item', index, use: target === 'hand' ? { hand: chosen } : { cells: chosen } })) pick = null;
  }

  $effect(() => {
    // The branch went away (new phase): leave any selection.
    if (game.view?.phase !== 'branch') {
      untrack(() => {
        clearChoice();
        pick = null;
      });
    }
  });

  const muted = $derived<Record<number, boolean>>(b.boss === 'hurleur' && typeof b.bossData.mute === 'number' && b.bossData.mute >= 0 ? { [b.bossData.mute]: true } : {});
</script>

<div class="stage" bind:this={stage} onpointerdowncapture={skip}>
  <div class="hudtop">
    <TopBar bind:this={topBar} etage={run.etage} branch={run.branch} endless={run.endless} noix={noixOv ?? run.noix} onmenu={() => (game.pauseOpen = true)} />
    <QuotaBar bind:this={quotaBar} {run} score={quotaOv ?? b.score} days={daysOv ?? b.daysLeft} />
    <ScoreLine bind:this={scoreLine} {view} hint={live.hint} />
    <TotemRow
      bind:this={totemRow}
      {run}
      {badges}
      {hidden}
      {muted}
      disabled={busy}
      onselect={(slot) => (sheet = { kind: 'totem', slot })}
      onmove={(from, to) => game.dispatch({ a: 'moveTotem', from, to })}
    />
  </div>

  <div class="boardslot">
    <Board
      bind:this={boardC}
      {run}
      {legal}
      {scores}
      chosen={selCell}
      picked={pick?.target === 'cells' ? pick.chosen : []}
      {ghost}
      intents={busy ? [] : (pv?.intents ?? [])}
      hunts={busy ? [] : (pv?.hunts ?? [])}
      oncell={tapCell}
    />
  </div>

  <Hand
    bind:this={handC}
    {run}
    tiles={handShown}
    selected={pick ? null : selHand}
    picks={pick?.target === 'hand' ? pick.chosen : []}
    disabled={busy}
    {quiet}
    ontap={tapCard}
  />

  <BottomBar
    {run}
    tossesLeft={b.tossesLeft}
    {restArmed}
    picking={pick ? { count: pick.chosen.length, max: pick.max, label: 'Utiliser' } : null}
    disabled={busy}
    onToss={toss}
    onRest={tapRest}
    onConfirm={confirmPick}
    onCancel={cancelPick}
    onItem={(index) => (sheet = { kind: 'item', index })}
    onVerger={() => (sheet = { kind: 'verger' })}
  />

  <div bind:this={flashEl} class="flash"></div>
</div>
<Fx bind:this={fxC} />
<Tutorial where="branch" />

{#if sheet?.kind === 'totem'}
  {@const s = sheet}
  <TotemSheet {run} slot={s.slot} onclose={() => (sheet = null)} canSell={!busy} />
{:else if sheet?.kind === 'item'}
  {@const s = sheet}
  <ItemSheet {run} index={s.index} onclose={() => (sheet = null)} onpick={startPick} />
{:else if sheet?.kind === 'verger'}
  <VergerSheet {run} onclose={() => (sheet = null)} />
{/if}

<style>
  .stage { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: max(var(--safe-top), 4px); }
  .hudtop { flex: none; display: flex; flex-direction: column; gap: 4px; }
  .boardslot { flex: 1; min-height: 0; padding: 0 8px 8px; }
  .flash { position: absolute; inset: 0; pointer-events: none; opacity: 0; background: radial-gradient(circle at 50% 30%, #fff6cf, #ffc94a 55%, transparent 80%); z-index: 40; }
</style>
