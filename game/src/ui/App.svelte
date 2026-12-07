<script lang="ts">
  let n = $state(0);
</script>

<main>
  <h1>Tamarin</h1>
  <button onclick={() => n++}>🍌 {n}</button>
</main>

<style>
  main { display: grid; place-items: center; height: 100dvh; font-family: system-ui; background: #0d1f17; color: #fff; }
</style>
