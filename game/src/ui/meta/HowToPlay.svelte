<script lang="ts">
  import Button from '../components/Button.svelte';
  import Modal from '../components/Modal.svelte';

  let { title, rules, onclose }: { title: string; rules: string[]; onclose: () => void } = $props();
</script>

<Modal title="Comment jouer" {onclose}>
  <div class="col">
    <h3>{title}</h3>
    <ol>
      {#each rules as r, i (i)}<li><b class="num">{i + 1}</b><span>{r}</span></li>{/each}
    </ol>
    <Button full onclick={onclose}>Compris</Button>
  </div>
</Modal>

<style>
  .col { display: flex; flex-direction: column; gap: 12px; padding-bottom: 6px; }
  h3 { margin: -6px 0 0; text-align: center; font-family: var(--font-display); font-weight: 400; font-size: 18px; color: var(--ink-dim); }
  ol { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 10px; }
  li { display: flex; gap: 12px; align-items: flex-start; padding: 10px 12px; border-radius: 16px; background: rgba(0, 0, 0, 0.22); font-size: 16px; font-weight: 600; line-height: 1.3; color: var(--ink); }
  li b { flex: none; width: 28px; height: 28px; display: grid; place-items: center; border-radius: 50%; background: var(--gold); color: #3a2600; font-size: 16px; font-weight: 400; }
</style>
