<script lang="ts">
  import Art from '../components/Art.svelte';
  import TroupePortrait from './TroupePortrait.svelte';
  import type { UnlockRef } from './unlocks';

  let { u, size = 20 }: { u: UnlockRef; size?: number } = $props();
</script>

{#if u.kind === 'troupe'}<TroupePortrait art={u.art} {size} />{:else}<Art name={u.art} {size} />{/if}
