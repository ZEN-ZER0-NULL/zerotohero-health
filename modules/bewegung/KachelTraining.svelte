<script lang="ts">
  // Kachel unter „Heute“: Wochenstand gegen das Wochenziel und Trainingszeit von heute.
  import { onMount } from 'svelte'
  import { TB } from './texte'
  import { einstellungen, loadEinstellungen } from './einstellungen.svelte'
  import { training, loadTraining, afterSync } from './training.svelte'
  import { daySum, weekTrainings } from './training'
  import { localDate } from '../../web/src/lib/dates'
  import { syncState } from '../../web/src/lib/sync.svelte'

  const today = localDate()
  const week = $derived(weekTrainings(training.entries, today))
  const sum = $derived(daySum(training.entries, today))

  onMount(() => {
    void loadEinstellungen()
    void loadTraining()
  })
  $effect(() => {
    if (!syncState.syncing) void afterSync()
  })
</script>

{#if einstellungen.settings?.weekly_goal}
  <p data-testid="tile-week">{TB.tileWeek(week, einstellungen.settings.weekly_goal)}</p>
{:else}
  <p class="small muted">{TB.tileNoGoal}</p>
{/if}
{#if sum.count}
  <p class="small muted" data-testid="tile-today">{TB.tileToday(sum.minutes)}</p>
  <p class="small muted">{TB.drinkHint}</p>
{/if}

<style>
  p { margin: 0; }
</style>
