<script lang="ts">
  // Six short cards, readable at any time (the pause sheet opens it).
  import Art from '../components/Art.svelte';
  import Modal from '../components/Modal.svelte';

  let { onclose }: { onclose: () => void } = $props();

  const CARDS = [
    { art: 'banana', title: 'Nourris la troupe', text: 'Chaque jour, pose un fruit de ta main sur la clairière : touche le fruit, puis une case, puis la même case pour confirmer. Tu peux aussi te reposer.' },
    { art: 'monkey_face', title: 'Les tamarins ont faim', text: 'Chacun, dans l’ordre des numéros, court vers le fruit mûr le plus proche, à deux cases au plus. Les flèches montrent leur choix du soir.' },
    { art: 'strawberry', title: 'Les fruits mûrissent', text: 'Une banane est mûre aussitôt, une fraise dans 1 jour, un kiwi dans 3. Les fruits lents donnent plus de Pulpe. Un fruit pas mûr n’attire personne.' },
    { art: 'fork_and_knife_with_plate', title: 'Festin et nectar', text: 'Les fruits mangés le même jour forment un festin : Pulpe × Zeste = nectar. Plus de mangeurs, plus de Zeste. Vise le Grand festin !' },
    { art: 'hourglass_not_done', title: 'Jours et quota', text: 'Atteins le quota de nectar avant la fin des jours. Balancer jette ta main pour en piocher une autre, sans coûter un jour.' },
    { art: 'crown', title: 'Noix, totems et Prédateurs', text: 'Les noix s’échangent contre des totems qui changent tes règles. La troisième branche est gardée : un Prédateur peut geler tes tamarins, lis sa règle.' },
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
