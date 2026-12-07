<script lang="ts">
  import { onMount } from 'svelte';
  import { audio } from '../../audio';
  import { bossDef, totemDef } from '../../core';
  import { game } from '../../state/game.svelte';
  import Fx from '../board/Fx.svelte';
  import Art from '../components/Art.svelte';
  import Button from '../components/Button.svelte';
  import Header from '../components/Header.svelte';
  import Num from '../components/Num.svelte';
  import { reducedMotion } from '../feedback';
  import { boxOf, flyCoins } from '../flight';
  import { fmt } from '../fmt';
  import Tutorial from '../tutorial/Tutorial.svelte';
  import { useRun } from '../useRun';

  const rs = useRun((r) => !!r.reward);
  const run = $derived(rs.run);
  const reward = $derived(run.reward!);
  const boss = $derived(run.branch === 2 && run.b?.boss ? bossDef(run.b.boss) : null);
  const score = $derived(run.b?.score ?? 0);
  const quota = $derived(run.b?.quota ?? 1);
  const ratio = $derived(score / Math.max(1, quota));
  const smashed = $derived(ratio >= 1.5);
  const ratioText = $derived(`×${(Math.round(ratio * 10) / 10).toString().replace('.', ',')}`);

  let shown = $state(0);
  let nectar = $state(0);
  let stamped = $state(false);
  let titleOn = $state(false);
  let cracked = $state(false);
  let cashing = $state(false);
  let noixShown = $state<number | null>(null);
  let timers: number[] = [];
  let fx: Fx;
  let stage: HTMLElement;
  let totalEl: HTMLElement | undefined = $state();
  let bossEl: HTMLElement | undefined = $state();
  const lineEls: (HTMLElement | undefined)[] = [];
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

  const done = $derived(shown > reward.lines.length);
  const sum = $derived(reward.lines.slice(0, shown).reduce((s, l) => s + l.noix, 0));
  const fast = reducedMotion();

  function icon(label: string, slot?: number): string {
    if (slot !== undefined && run.totems[slot]) return totemDef(run.totems[slot].id).art;
    if (label.startsWith('Cueillettes')) return 'leaf_fluttering_in_wind';
    if (label.startsWith('Intérêts')) return 'chart_increasing';
    return boss ? 'trophy' : 'seedling';
  }

  function step(): void {
    if (shown >= reward.lines.length + 1) return;
    const i = shown;
    shown++;
    if (i < reward.lines.length) {
      audio.sfx('noix');
      const l = reward.lines[i];
      requestAnimationFrame(() => void flyCoins(Math.min(3, Math.max(1, l.noix)), boxOf(lineEls[i]), boxOf(totalEl), { ms: 420 }));
    } else audio.sfx('win');
    later(step, 460);
  }

  function crackBoss(): void {
    cracked = true;
    audio.sfx('bossAct');
    const w = window.innerWidth;
    const r = bossEl?.getBoundingClientRect();
    const cx = r ? r.left + r.width / 2 : w / 2;
    const cy = r ? r.top + r.height / 2 : 220;
    fx.burst(cx, cy, '#ff7a85', 26, 1.5);
    fx.ring(cx, cy, '#ffd0d5', 120);
    if (!fast) stage.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-7px, 4px)' }, { transform: 'translate(6px, -5px)' }, { transform: 'translate(-4px, 2px)' }, { transform: 'translate(0,0)' }], { duration: 380 });
    later(() => fx.confetti(), 250);
  }

  onMount(() => {
    if (fast) {
      nectar = score;
      stamped = true;
      titleOn = true;
      cracked = true;
      shown = reward.lines.length + 1;
      return;
    }
    audio.sfx('win');
    if (boss) {
      later(crackBoss, 900);
      later(() => (titleOn = true), 1250);
    } else {
      later(() => (titleOn = true), 100);
      later(() => fx.confetti(), 150);
    }
    const t0 = boss ? 1700 : 450;
    later(() => (nectar = score), t0);
    later(() => {
      if (smashed) {
        stamped = true;
        audio.sfx('mult');
        if (!fast) stage.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(5px, 4px)' }, { transform: 'translate(-4px, -3px)' }, { transform: 'translate(0,0)' }], { duration: 260 });
      }
    }, t0 + 1050);
    later(step, t0 + (smashed ? 1700 : 1250));
    return () => timers.forEach(clearTimeout);
  });

  function revealAll(): void {
    if (done) return;
    timers.forEach(clearTimeout);
    timers = [];
    nectar = score;
    stamped = smashed;
    titleOn = true;
    cracked = true;
    shown = reward.lines.length + 1;
  }

  function cash(): void {
    if (cashing || !done) return;
    cashing = true;
    noixShown = run.noix;
    audio.sfx('noix');
    void flyCoins(Math.min(7, reward.total), boxOf(totalEl), boxOf(document.querySelector('[data-noix]')), { ms: 640 });
    later(() => (noixShown = run.noix + reward.total), 450);
    later(() => game.dispatch({ a: 'collect' }), 1250);
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="reward" bind:this={stage} onclick={revealAll}>
  <Header title="Récompense" noix={noixShown ?? run.noix} />
  <div class="main">
    <div class="hero" class:boss={!!boss}>
      {#if boss}
        <div class="pred" class:cracked bind:this={bossEl}>
          <span class="half l"><Art name={boss.art} size={120} /></span>
          <span class="half r"><Art name={boss.art} size={120} /></span>
          <svg class="crack" viewBox="0 0 120 120" aria-hidden="true"><path d="M62 4 L52 34 L68 50 L48 74 L64 90 L56 116" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </div>
      {:else}
        <div class="seed"><Art name="seedling" size={84} /></div>
      {/if}
    </div>
    <h1 class:boss={!!boss} class:on={titleOn}>{boss ? 'Prédateur repoussé' : 'Branche franchie'} !</h1>
    {#if boss}<p class="sub" class:on={titleOn}>{boss.name} s’enfuit dans la canopée.</p>{/if}

    <div class="nectar">
      <div class="nl"><span class="cap">Nectar</span><span class="cap">Quota {fmt(quota)}</span></div>
      <div class="nv"><Num class="big" value={nectar} duration={900} /></div>
      <div class="gauge"><div class="fill" style="transform:scaleX({nectar > 0 ? Math.min(1, ratio) : 0})"></div><div class="mark"></div></div>
      {#if smashed}<div class="stamp" class:on={stamped}>Quota pulvérisé {ratioText}</div>{/if}
    </div>

    <div class="card" style="min-height:{reward.lines.length * 38 + 58}px">
      {#each reward.lines as l, i (i)}
        {#if i < shown}
          <div bind:this={() => lineEls[i], (el) => (lineEls[i] = el ?? undefined)} class="line" data-tuto={l.label.startsWith('Intérêts') ? 'interest' : undefined}>
            <Art name={icon(l.label, l.slot)} size={30} />
            <span class="lab">{l.label}</span>
            <b class="num noix">+{l.noix}</b>
          </div>
        {/if}
      {/each}
      <div class="total" class:on={done} bind:this={totalEl} data-tuto="total">
        <span>Total</span>
        <span class="sum"><Art name="chestnut" size={30} /><Num class="n" value={done ? reward.total : sum} duration={300} /></span>
      </div>
    </div>
  </div>
  <div class="cta">
    <Button size="l" full disabled={!done || cashing} onclick={cash}>Encaisser</Button>
  </div>
</div>
<Fx bind:this={fx} />
<Tutorial where="reward" ready={done} />

<style>
  .reward { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: var(--safe-top); }
  .main { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 0 22px; }
  .hero { height: 96px; display: grid; place-items: center; }
  .hero.boss { height: 124px; }
  .seed { animation: pop 0.55s var(--ease-back); }
  @keyframes pop { from { transform: scale(0.3); opacity: 0; } }
  .pred { position: relative; width: 120px; height: 120px; animation: shiver 0.5s ease-in-out 0.35s 2; }
  @keyframes shiver { 25% { transform: translateX(-4px) rotate(-3deg); } 75% { transform: translateX(4px) rotate(3deg); } }
  .half { position: absolute; inset: 0; transition: transform 0.9s var(--ease-out), opacity 0.9s ease-in; filter: drop-shadow(0 6px 6px rgba(0, 0, 0, 0.5)); }
  .half.l { clip-path: polygon(0 0, 55% 0, 44% 30%, 58% 42%, 40% 62%, 54% 76%, 47% 100%, 0 100%); }
  .half.r { clip-path: polygon(55% 0, 100% 0, 100% 100%, 47% 100%, 54% 76%, 40% 62%, 58% 42%, 44% 30%); }
  .cracked .l { transform: translate(-46px, 30px) rotate(-22deg); opacity: 0; }
  .cracked .r { transform: translate(46px, 40px) rotate(24deg); opacity: 0; }
  .crack { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; filter: drop-shadow(0 0 6px #fff); animation: flash 0.5s 0.75s both; }
  @keyframes flash { 0% { opacity: 0; } 30% { opacity: 1; } 100% { opacity: 0; } }
  h1 { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 32px; text-align: center; line-height: 1.05; color: var(--gold); text-shadow: 0 4px 0 var(--gold-deep), 0 8px 16px rgba(0, 0, 0, 0.4); opacity: 0; transform: scale(0.6); transition: opacity 0.25s, transform 0.45s var(--ease-back); }
  h1.on { opacity: 1; transform: scale(1); }
  h1.boss { font-size: 36px; color: #ffe9a0; text-shadow: 0 4px 0 #b4501f, 0 0 26px rgba(255, 150, 60, 0.6), 0 8px 16px rgba(0, 0, 0, 0.4); }
  .sub { margin: -4px 0 0; color: var(--ink-dim); font-weight: 700; font-size: 15px; opacity: 0; transition: opacity 0.4s 0.2s; }
  .sub.on { opacity: 1; }

  .nectar { position: relative; width: min(100%, 380px); padding: 10px 16px 12px; border-radius: 22px; background: var(--panel); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 5px 0 rgba(0, 0, 0, 0.28); }
  .nl { display: flex; justify-content: space-between; }
  .cap { font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-faint); }
  .nv { text-align: center; line-height: 1; margin: 2px 0 6px; }
  .nv :global(.big) { font-size: 46px; color: var(--gold); text-shadow: 0 3px 0 rgba(0, 0, 0, 0.35), 0 0 22px rgba(255, 201, 74, 0.3); }
  .gauge { position: relative; height: 14px; border-radius: 7px; overflow: hidden; background: rgba(0, 0, 0, 0.45); box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.5); }
  .fill { position: absolute; inset: 0; transform-origin: left; transform: scaleX(0); transition: transform 0.9s var(--ease-out); background: linear-gradient(180deg, #ffe08a, var(--gold) 50%, var(--gold-deep)); }
  .stamp { margin: 10px auto 0; width: fit-content; padding: 3px 12px; border-radius: 10px; background: #2a0f12; border: 3px solid var(--danger); color: #ffb3bb; font-family: var(--font-display); font-size: 17px; letter-spacing: 0.03em; transform: rotate(-5deg) scale(2.2); opacity: 0; transition: transform 0.28s cubic-bezier(0.2, 1.6, 0.5, 1), opacity 0.12s; box-shadow: 0 4px 0 rgba(0, 0, 0, 0.4); white-space: nowrap; }
  .stamp.on { transform: rotate(-5deg) scale(1); opacity: 1; }

  .card { width: min(100%, 380px); display: flex; flex-direction: column; gap: 2px; padding: 8px 16px 10px; border-radius: 22px; background: var(--panel); box-shadow: inset 0 0 0 1.5px var(--panel-line), 0 5px 0 rgba(0, 0, 0, 0.28); }
  .line { display: flex; align-items: center; gap: 10px; padding: 4px 0; border-bottom: 1px dashed var(--panel-line); font-size: 16px; font-weight: 700; animation: slide 0.3s var(--ease-out); }
  .line .lab { flex: 1; min-width: 0; line-height: 1.1; }
  .line b { font-size: 22px; font-weight: 400; }
  .total { margin-top: 4px; display: flex; justify-content: space-between; align-items: center; font-family: var(--font-display); font-size: 22px; opacity: 0.6; transition: opacity 0.3s; }
  .total.on { opacity: 1; }
  .sum { display: flex; align-items: center; gap: 6px; color: var(--gold); }
  .sum :global(.n) { font-size: 34px; }
  .cta { flex: none; padding: 6px 24px calc(14px + var(--safe-bottom)); width: min(100%, 428px); align-self: center; }
  @keyframes slide { from { transform: translateX(-24px); opacity: 0; } }
  @media (max-height: 790px) {
    .hero { height: 72px; }
    .hero.boss { height: 108px; }
    .hero.boss .pred { transform: scale(0.88); }
    .seed :global(img) { width: 64px; height: 64px; }
    h1 { font-size: 28px; }
    .nv :global(.big) { font-size: 38px; }
    .main { gap: 6px; }
    .line { padding: 2px 0; }
  }
</style>
