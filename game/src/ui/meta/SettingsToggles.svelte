<script lang="ts">
  import { game } from '../../state/game.svelte';
  import Toggle from './Toggle.svelte';
</script>

<div class="list">
  <Toggle icon="sound" label="Son" checked={game.settings.sound} onchange={(v) => game.setSetting('sound', v)} />
  <Toggle icon="music" label="Musique" checked={game.settings.music} onchange={(v) => game.setSetting('music', v)} />
  <Toggle icon="haptics" label="Vibrations" checked={game.settings.haptics} onchange={(v) => game.setSetting('haptics', v)} />
  <Toggle icon="fast" label="Animations rapides" hint="Les animations du jeu vont deux fois plus vite" checked={game.settings.fast} onchange={(v) => game.setSetting('fast', v)} />
</div>

<style>
  .list { display: flex; flex-direction: column; }
</style>
