<script lang="ts">
  // Six short cards, readable at any time (the pause sheet opens it).
  import Art from '../components/Art.svelte';
  import Modal from '../components/Modal.svelte';

  let { onclose }: { onclose: () => void } = $props();

  const CARDS = [
    { art: 'banana', title: 'Relie les fruits', text: 'Glisse le doigt sur au moins 3 fruits identiques voisins. Les diagonales comptent.' },
    { art: 'strawberry', title: 'Pulpe × Zeste', text: 'Chaque fruit donne de la Pulpe, les bonus de la Zeste. Leur produit est ton nectar.' },
    { art: 'grapes', title: 'Atteins le quota', text: 'Remplis la jauge de nectar avant d’épuiser tes Cueillettes. La troisième branche de chaque étage est gardée par un Prédateur.' },
    { art: 'leaf_fluttering_in_wind', title: 'Balancer', text: 'Jette quelques fruits gênants pour refaire ta grille, sans dépenser de Cueillette.' },
    { art: 'chestnut', title: 'Noix et intérêts', text: 'Chaque victoire rapporte des noix, avec des intérêts sur ton épargne. Dépense-les à la boutique.' },
    { art: 'crown', title: 'Totems et Prédateurs', text: 'Les totems changent tes règles ; chaque Prédateur en impose une. Lis-la avant de jouer.' },
  ];
</script>

<Modal title="Comment jouer" {onclose}>
  <ol class="cards">
    {#each CARDS as c, i (c.title)}
      <li>
        <span class="n num">{i + 1}</span>
        <Art name={c.art} size={46} />
        <div><b>{c.title}</b><p>{c.text}</p></div>
      </li>
    {/each}
  </ol>
</Modal>

<style>
  .cards { list-style: none; margin: 4px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  li { position: relative; display: flex; align-items: center; gap: 12px; padding: 9px 12px; border-radius: 16px; background: rgba(255, 255, 255, 0.05); box-shadow: inset 0 0 0 1.5px var(--panel-line); }
  .n { position: absolute; left: -2px; top: -4px; width: 20px; height: 20px; border-radius: 50%; background: var(--gold); color: #3b2a05; font-size: 12px; display: grid; place-items: center; }
  b { font-family: var(--font-display); font-size: 17px; }
  p { margin: 2px 0 0; font-size: 14px; line-height: 1.25; color: var(--ink-dim); font-weight: 600; }
</style>
