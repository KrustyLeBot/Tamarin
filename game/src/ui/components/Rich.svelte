<script lang="ts">
  // Renders the content's French rules text: **bold**, {var} placeholders and coloured vocabulary.
  let { text, vars = {} }: { text: string; vars?: Record<string, string | number> } = $props();

  interface Tok { t: string; bold: boolean; cls: string }
  const WORDS = /(Pulpe|Zeste|noix|nectar)/gi;

  const tokens = $derived.by((): Tok[] => {
    const filled = text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
    const out: Tok[] = [];
    filled.split('**').forEach((seg, i) => {
      const bold = i % 2 === 1;
      let last = 0;
      for (const m of seg.matchAll(WORDS)) {
        if (m.index > last) out.push({ t: seg.slice(last, m.index), bold, cls: '' });
        out.push({ t: m[0], bold, cls: m[0].toLowerCase() === 'nectar' ? 'nectar' : m[0].toLowerCase() });
        last = m.index + m[0].length;
      }
      if (last < seg.length) out.push({ t: seg.slice(last), bold, cls: '' });
    });
    return out;
  });
</script>

<span class="rich">{#each tokens as k, i (i)}<span class="{k.cls}" class:b={k.bold}>{k.t}</span>{/each}</span>

<style>
  .b { font-weight: 800; color: var(--ink); }
  .pulpe { color: var(--pulpe); }
  .zeste { color: var(--zeste); }
  .noix { color: var(--gold); }
  .nectar { color: var(--gold); }
  .rich { color: var(--ink-dim); }
</style>
