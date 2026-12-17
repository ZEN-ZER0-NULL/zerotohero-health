<script lang="ts">
  // Offizieller Nutri-Score aus Open Food Facts (A bis E), Farben aus der Palette des Kerns.
  import { TE } from './texte'
  let { grade }: { grade: string } = $props()
  const g = $derived(grade.toUpperCase())
</script>

<span class="ns ns-{grade}" aria-label={TE.nutriscore(g)} title={TE.nutriscore(g)}>{g}</span>

<style>
  .ns { display: inline-grid; place-items: center; min-width: 26px; height: 26px; border-radius: var(--radius-sm); font-weight: 800; font-size: .9rem; color: var(--on-primary); }
  .ns-a { background: var(--green); }
  .ns-b { background: var(--teal); }
  .ns-c { background: var(--yellow); }
  .ns-d { background: var(--peach); }
  .ns-e { background: var(--red); }
</style>
