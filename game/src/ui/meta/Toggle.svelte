<script lang="ts">
  import { audio } from '../../audio';
  import { buzz } from '../feedback';

  let { label, hint = '', icon, checked, onchange }: { label: string; hint?: string; icon: string; checked: boolean; onchange: (v: boolean) => void } = $props();

  function flip() {
    audio.sfx('click');
    buzz('light');
    onchange(!checked);
  }
</script>

<button class="row" role="switch" aria-checked={checked} aria-label={label} onclick={flip}>
  <span class="ico" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      {#if icon === 'sound'}<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" /><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11" />
      {:else if icon === 'music'}<path d="M9 17V6l10-2v11" /><circle cx="6.5" cy="17.5" r="2.5" fill="currentColor" /><circle cx="16.5" cy="15.5" r="2.5" fill="currentColor" />
      {:else if icon === 'haptics'}<rect x="8" y="3.5" width="8" height="17" rx="2" /><path d="M4 9v6M20 9v6M1.5 11v2M22.5 11v2" />
      {:else}<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z" fill="currentColor" />{/if}
    </svg>
  </span>
  <span class="txt"><b>{label}</b>{#if hint}<small>{hint}</small>{/if}</span>
  <span class="sw" class:on={checked}><i></i></span>
</button>

<style>
  .row { width: 100%; min-height: 56px; display: flex; align-items: center; gap: 12px; padding: 6px 4px; text-align: left; }
  .ico { width: 36px; height: 36px; flex: none; display: grid; place-items: center; color: var(--gold); border-radius: 12px; background: rgba(255, 244, 214, 0.07); }
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  b { font-size: 18px; font-weight: 700; }
  small { font-size: 13px; color: var(--ink-faint); font-weight: 600; }
  .sw { position: relative; width: 58px; height: 34px; flex: none; border-radius: 17px; background: #0a1a12; box-shadow: inset 0 3px 0 rgba(0, 0, 0, 0.45), 0 0 0 2px var(--panel-line); transition: background 0.2s; }
  .sw i { position: absolute; top: 3px; left: 3px; width: 28px; height: 28px; border-radius: 50%; background: linear-gradient(180deg, #e8efe9, #aebdb3); box-shadow: 0 3px 0 rgba(0, 0, 0, 0.4); transition: transform 0.22s var(--ease-back), background 0.2s; }
  .sw.on { background: #1d6b40; box-shadow: inset 0 3px 0 rgba(0, 0, 0, 0.35), 0 0 0 2px rgba(94, 224, 138, 0.5); }
  .sw.on i { transform: translateX(24px); background: linear-gradient(180deg, #fff3c4, var(--gold)); }
  .row:active .sw i { width: 32px; }
  .row:active .sw.on i { transform: translateX(20px); }
</style>
