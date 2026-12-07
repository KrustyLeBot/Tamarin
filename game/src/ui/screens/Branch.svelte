<script lang="ts">
  import { untrack } from 'svelte';
  import { bossDef, kindDef, preview } from '../../core';
  import { game, type Anim } from '../../state/game.svelte';
  import Board from '../board/Board.svelte';
  import Fx from '../board/Fx.svelte';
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
  import { ext } from '../gameExt';
  import { decentChain } from '../tutorial/chains';
  import { tuto } from '../tutorial/progress.svelte';
  import Tutorial from '../tutorial/Tutorial.svelte';
  import { useRun } from '../useRun';
  import Art from '../components/Art.svelte';
  import { fmt } from '../fmt';

  const rs = useRun((r) => r.phase === 'branch' || !!r.b);
  const run = $derived(rs.run);
  const b = $derived(run.b!);

  let boardC: Board;
  let fxC: Fx;
  let topBar: TopBar;
  let quotaBar: QuotaBar;
  let scoreLine: ScoreLine;
  let totemRow: TotemRow;
  let stage: HTMLElement;
  let flashEl: HTMLElement;

  let path = $state<number[]>([]);
  let selection = $state<number[]>([]);
  let mode = $state<'play' | 'toss' | 'item'>('play');
  let itemIndex = -1;
  let itemMax = $state(1);
  let sheet = $state<{ kind: 'totem'; slot: number } | { kind: 'item'; index: number } | { kind: 'verger' } | null>(null);

  const score = $state<ScoreView>({ mode: 'idle', label: '', length: 0, pulpe: 0, zeste: 1, nectar: null });
  let quotaOv = $state<number | null>(null);
  let noixOv = $state<number | null>(null);
  let movesOv = $state<number | null>(null);
  let badges = $state<Record<number, string>>({});
  let hidden = $state<Record<number, boolean>>({});

  const live = $derived.by((): ScoreView => {
    if (path.length === 0) return { mode: 'idle', label: '', length: 0, pulpe: 0, zeste: 1, nectar: null };
    const p = preview(run, path);
    return { mode: 'live', label: p?.label ?? '', length: p?.length ?? path.length, pulpe: p?.pulpe ?? 0, zeste: p?.zeste ?? 1, nectar: p?.score ?? null };
  });
  const view = $derived<ScoreView>(game.anim || tuto.hold ? score : live);
  const busy = $derived(!!game.anim);

  function resetOverrides(): void {
    quotaOv = noixOv = movesOv = null;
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
    setMoves: (n) => (movesOv = n),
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
  };

  let skipNow: (() => void) | null = null;
  let wasAnimating = false;

  // Held numbers (tutorial step 2) are released once the tutorial lets go of them.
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
  function commit(p: number[]): void {
    if (!game.dispatch({ a: 'chain', path: p })) boardC.fadeTrail();
  }

  function startToss(): void {
    selection = [];
    mode = 'toss';
  }

  function cancelMode(): void {
    mode = 'play';
    selection = [];
    itemIndex = -1;
  }

  function confirmMode(): void {
    const cells = selection;
    const ok = mode === 'toss' ? game.dispatch({ a: 'toss', cells }) : game.dispatch({ a: 'item', index: itemIndex, use: { cells } });
    if (ok) cancelMode();
  }

  function startTiles(index: number, max: number): void {
    itemIndex = index;
    itemMax = max;
    selection = [];
    mode = 'item';
  }

  $effect(() => {
    // The board went away (new phase): leave any selection mode.
    if (game.view?.phase !== 'branch') untrack(cancelMode);
  });

  const boss = $derived(b.boss ? bossDef(b.boss) : null);
  const muted = $derived<Record<number, boolean>>(b.boss === 'hurleur' && typeof b.bossData.mute === 'number' && b.bossData.mute >= 0 ? { [b.bossData.mute]: true } : {});
  const mutedKind = $derived(b.boss === 'toucan' ? String(b.bossData.kind ?? '') : '');
  const bossHint = $derived(b.boss === 'jaguar' ? 'jaguar' : b.boss === 'anaconda' ? 'anaconda' : '');
  const lastScore = $derived(b.last?.score ?? 0);

  // ---------------------------------------------------------------- idle hint
  let idleTimer = 0;
  function armIdle(): void {
    clearTimeout(idleTimer);
    if ((ext.profile?.stats?.wins ?? 0) > 0) return;
    idleTimer = window.setTimeout(() => {
      if (game.anim || tuto.active || path.length || mode !== 'play' || sheet || game.pauseOpen || game.view?.phase !== 'branch') return armIdle();
      const cells = decentChain(game.view!);
      if (cells) boardC.shimmer(cells);
      armIdle();
    }, 8000);
  }
  $effect(() => {
    void game.view?.stats.chains;
    void path.length;
    void mode;
    armIdle();
    return () => clearTimeout(idleTimer);
  });

  const maxSelect = $derived(mode === 'toss' ? b.rules.tossSize : itemMax);
</script>

<div class="stage" bind:this={stage} onpointerdowncapture={skip}>
  <div class="hudtop">
    <TopBar bind:this={topBar} etage={run.etage} branch={run.branch} endless={run.endless} noix={noixOv ?? run.noix} onmenu={() => (game.pauseOpen = true)} />
    <QuotaBar bind:this={quotaBar} {run} score={quotaOv ?? b.score} />
    <ScoreLine bind:this={scoreLine} {view} minChain={b.rules.minChain} {bossHint} />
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

  <div class="band" aria-live="polite">
    {#if b.boss === 'braconnier' && b.last}
      <span class="chip bad"><Art name={kindDef(b.last.kind).art} size={20} /><s>{kindDef(b.last.kind).name}</s> interdit ce coup</span>
    {:else if b.boss === 'braconnier'}
      <span class="chip bad">Pas deux fois le même fruit</span>
    {:else if b.boss === 'toucan' && mutedKind}
      <span class="chip bad"><Art name={kindDef(mutedKind as never).art} size={20} />{kindDef(mutedKind as never).name} : sans Pulpe ni effet</span>
    {:else if b.boss === 'hurleur'}
      <span class="chip bad">{Object.keys(muted).length ? 'Un totem est muet ce coup' : 'Aucun totem muet'}</span>
    {:else if b.last}
      <span class="chip">Dernière <b class="num">{fmt(lastScore)}</b></span><span class="chip">Meilleure <b class="num gold">{fmt(b.best)}</b></span>
    {:else}
      <span class="chip dim">Meilleure chaîne de la branche : <b class="num">{fmt(b.best)}</b></span>
    {/if}
  </div>

  <div class="boardslot">
    <Board
      bind:this={boardC}
      {run}
      mode={mode === 'play' ? 'play' : 'select'}
      disabled={busy}
      bind:path
      bind:selection
      {maxSelect}
      {mutedKind}
      oncommit={commit}
    />
  </div>

  <BottomBar
    {run}
    moves={movesOv ?? b.movesLeft}
    {mode}
    selCount={selection.length}
    selMax={maxSelect}
    disabled={busy}
    onToss={startToss}
    onConfirm={confirmMode}
    onCancel={cancelMode}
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
  <ItemSheet {run} index={s.index} onclose={() => (sheet = null)} ontiles={startTiles} />
{:else if sheet?.kind === 'verger'}
  <VergerSheet {run} onclose={() => (sheet = null)} />
{/if}

<style>
  .stage { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: max(var(--safe-top), 4px); }
  .hudtop { flex: none; display: flex; flex-direction: column; gap: 4px; }
  .band { flex: none; display: flex; justify-content: center; gap: 8px; min-height: 26px; align-items: center; }
  .chip { display: inline-flex; align-items: center; gap: 5px; padding: 2px 11px; border-radius: 999px; background: rgba(8, 24, 16, 0.6); box-shadow: inset 0 0 0 1.5px var(--panel-line); font-size: 13px; font-weight: 800; color: var(--ink-dim); white-space: nowrap; }
  .chip .gold { color: var(--gold); }
  .chip.dim { font-weight: 700; color: var(--ink-faint); }
  .chip.bad { background: rgba(90, 24, 34, 0.75); box-shadow: inset 0 0 0 1.5px rgba(255, 90, 106, 0.6); color: #ffd3d8; animation: chipin 0.3s var(--ease-out); }
  .chip s { text-decoration-thickness: 2px; text-decoration-color: #ff5a6a; }
  @keyframes chipin { from { transform: scale(0.8); opacity: 0; } }
  .boardslot { flex: 1; min-height: 0; display: grid; place-items: center; container-type: size; padding-bottom: 6px; }
  .flash { position: absolute; inset: 0; pointer-events: none; opacity: 0; background: radial-gradient(circle at 50% 30%, #fff6cf, #ffc94a 55%, transparent 80%); z-index: 40; }
</style>
