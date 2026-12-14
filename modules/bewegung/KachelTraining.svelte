<script lang="ts">
  // Kachel unter „Heute“: Wochenziel. Trainings und Wochenstand folgen mit Schritt 3.
  import { onMount } from 'svelte'
  import { TB } from './texte'
  import { einstellungen, loadEinstellungen } from './einstellungen.svelte'

  onMount(() => void loadEinstellungen())
</script>

{#if einstellungen.settings?.weekly_goal}
  <p class="small">{TB.tileGoal(einstellungen.settings.weekly_goal)}</p>
{:else}
  <p class="small muted">{TB.tileNoGoal}</p>
{/if}

<style>
  p { margin: 0; }
</style>
