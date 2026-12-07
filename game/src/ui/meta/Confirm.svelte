<script lang="ts">
  import Button from '../components/Button.svelte';
  import Modal from '../components/Modal.svelte';

  let {
    title, text, yes, no = 'Annuler', danger = false, onyes, onclose,
  }: { title: string; text: string; yes: string; no?: string; danger?: boolean; onyes: () => void; onclose: () => void } = $props();
</script>

<Modal {title} {onclose}>
  <div class="col">
    <p>{text}</p>
    <Button variant={danger ? 'danger' : 'primary'} full onclick={onyes}>{yes}</Button>
    <Button variant="secondary" full onclick={onclose}>{no}</Button>
  </div>
</Modal>

<style>
  .col { display: flex; flex-direction: column; gap: 12px; padding-bottom: 6px; }
  p { margin: 0 0 4px; text-align: center; color: var(--ink-dim); font-size: 16px; line-height: 1.3; }
</style>
