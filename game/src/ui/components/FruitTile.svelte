<script lang="ts">
  // A fruit as the board draws it (plate colour, mod frame and badge), for places outside the board.
  import { kindDef, modDef } from '../../core';

  let { kind, mod, bonus, size = 64 }: { kind: string; mod?: string; bonus?: number; size?: number } = $props();
  const k = $derived(kindDef(kind));
  const m = $derived(mod ? modDef(mod) : null);
  const base = import.meta.env.BASE_URL;
</script>

<span class="ft" style="width:{size}px;height:{size}px;--kc:{k.color}">
  <span class="plate {mod ? `m-${mod}` : ''}"></span>
  <img class="fruit" src="{base}art/{k.art}.png" alt="" draggable="false" />
  {#if m}<img class="mod" src="{base}art/{m.art}.png" alt="" draggable="false" />{/if}
  {#if bonus}<span class="bonus num">+{bonus}</span>{/if}
</span>

<style>
  .ft { position: relative; display: inline-block; flex: none; }
  .plate {
    position: absolute; inset: 0; border-radius: 28%;
    background: radial-gradient(circle at 32% 24%, color-mix(in srgb, var(--kc) 34%, transparent), transparent 62%), color-mix(in srgb, var(--kc) 17%, #0b1d14);
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--kc) 38%, transparent), 0 4px 0 rgba(0, 0, 0, 0.32);
  }
  .fruit { position: absolute; left: 11%; top: 8%; width: 78%; height: 78%; object-fit: contain; filter: drop-shadow(0 3px 2px rgba(0, 0, 0, 0.45)); }
  .mod { position: absolute; right: -6%; top: -6%; width: 40%; height: 40%; padding: 3px; border-radius: 50%; background: #0a1a12; box-shadow: 0 0 0 1.5px rgba(255, 244, 214, 0.5), 0 2px 3px rgba(0, 0, 0, 0.5); object-fit: contain; }
  .bonus { position: absolute; left: 6%; bottom: 4%; font-size: 11px; color: #8cf0a8; text-shadow: 0 1px 2px #000; }
  .m-dore { box-shadow: inset 0 0 0 2.5px #ffc94a, inset 0 0 14px rgba(255, 201, 74, 0.55), 0 0 10px rgba(255, 201, 74, 0.35), 0 4px 0 rgba(0, 0, 0, 0.32); }
  .m-givre { background: radial-gradient(circle at 30% 22%, rgba(255, 255, 255, 0.55), transparent 55%), color-mix(in srgb, #9fdcff 28%, #0b1d14); box-shadow: inset 0 0 0 2px #cdeeff, inset 0 0 16px rgba(205, 238, 255, 0.6), 0 4px 0 rgba(0, 0, 0, 0.32); }
  .m-juteux { box-shadow: inset 0 0 0 2px #4cc9ff, inset 0 -8px 14px rgba(76, 201, 255, 0.4), 0 4px 0 rgba(0, 0, 0, 0.32); }
  .m-epice { box-shadow: inset 0 0 0 2px #ff6a3c, inset 0 -8px 14px rgba(255, 90, 40, 0.4), 0 4px 0 rgba(0, 0, 0, 0.32); }
  .m-jumeau { box-shadow: inset 0 0 0 2px #f2e6ff, inset 0 0 0 5px color-mix(in srgb, var(--kc) 55%, transparent), 0 4px 0 rgba(0, 0, 0, 0.32); }
  .m-cameleon { background: conic-gradient(from 0deg, #ef4458, #f7d038, #7cc242, #4d8df6, #a66bf0, #ef4458); opacity: 0.55; box-shadow: 0 4px 0 rgba(0, 0, 0, 0.32); }
  .m-explosif { box-shadow: inset 0 0 0 2px #ff7a2a, inset 0 0 14px rgba(255, 90, 20, 0.55), 0 0 10px rgba(255, 120, 40, 0.4), 0 4px 0 rgba(0, 0, 0, 0.32); }
  .m-murissant { box-shadow: inset 0 0 0 2px #7bd88f, inset 0 -8px 14px rgba(94, 224, 138, 0.35), 0 4px 0 rgba(0, 0, 0, 0.32); }
</style>
