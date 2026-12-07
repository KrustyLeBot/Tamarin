<script lang="ts">
  let { art, size = 96, locked = false }: { art: string; size?: number; locked?: boolean } = $props();
</script>

<img class="tp" class:locked class:small={size < 30} src="{import.meta.env.BASE_URL}art/{art}.svg" width={size} height={size} alt="" draggable="false" />

<style>
  .tp { display: block; flex: none; border-radius: 50%; pointer-events: none; box-shadow: 0 5px 0 rgba(0, 0, 0, 0.3), 0 0 0 3px rgba(255, 244, 214, 0.16); }
  .small { box-shadow: none; }
  .locked { filter: grayscale(1) brightness(0.45); }
</style>
