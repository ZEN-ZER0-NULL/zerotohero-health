<script lang="ts">
  // Wochenbericht der Vorwoche unter „Heute“, bis die Person ihn als gelesen markiert.
  // Danach im Kalender abrufbar. Ab Montag erscheint der Bericht der neuen Vorwoche.
  import WeekReport from './WeekReport.svelte'
  import { coreMetrics, loadCoreMetrics } from '../lib/coremetrics.svelte'
  import { readUserItem, writeUserItem } from '../lib/userstorage'
  import { syncState } from '../lib/sync.svelte'
  import { localDate } from '../lib/dates'
  import { lastWeek } from '../lib/report'
  import { T } from '../lib/texte'

  const start = lastWeek(localDate())
  let seen = $state(readUserItem<string>('core.bericht_gelesen', ''))
  // Ohne jede Kennzahl in der Vorwoche gibt es nichts zu berichten
  const hasData = $derived(Object.values(coreMetrics.points).some((pts) => pts.some((p) => p.date >= start && p.date < localDate())))

  $effect(() => {
    void loadCoreMetrics(false).then(() => loadCoreMetrics(true))
  })
  $effect(() => {
    if (!syncState.syncing) void loadCoreMetrics(false)
  })

  function dismiss() {
    writeUserItem('core.bericht_gelesen', start)
    seen = start
  }
</script>

{#if seen !== start && hasData}
  <section class="card stack" aria-label={T.reportTitle}>
    <h2>{T.reportTitle}</h2>
    <WeekReport {start} />
    <button class="btn secondary" type="button" onclick={dismiss}>{T.reportDismiss}</button>
  </section>
{/if}

<style>
  h2 { margin: 0; }
</style>
