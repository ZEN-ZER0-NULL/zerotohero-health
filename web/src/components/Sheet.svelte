<script lang="ts">
  // Dialog von unten (Bottom Sheet), Grundbaustein des Kerns für Module (Regel 11). Aus NutriFree.
  import type { Snippet } from 'svelte'
  import { T } from '../lib/texte'
  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props()

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape') onclose()
  }
</script>

<svelte:window onkeydown={onkey} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="sheet-backdrop" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="sheet" role="dialog" aria-modal="true" aria-label={title}>
    <header>
      <h2>{title}</h2>
      <button class="btn icon secondary" onclick={onclose} aria-label={T.sheetClose}>✕</button>
    </header>
    {@render children()}
  </div>
</div>
