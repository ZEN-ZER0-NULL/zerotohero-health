<script lang="ts">
  // Kachel unter „Heute“: Budget, getrackt und übrig.
  import { onMount } from 'svelte'
  import { TE } from './texte'
  import { fmt } from './foods'
  import { forDay, totals } from './entries'
  import { diary, loadDiary } from './entries.svelte'
  import { currentBudget, loadZiel } from './ziel.svelte'
  import { localDate } from '../../web/src/lib/dates'

  const sum = $derived(totals(forDay(diary.entries, localDate())))
  const b = $derived(currentBudget())
  onMount(() => {
    void loadDiary()
    void loadZiel()
  })
</script>

{#if b.ok}
  {@const rest = b.budget - sum.kcal}
  <p class="kcal"><strong>{fmt(Math.abs(rest), 0)}</strong> {TE.kcal} {rest >= 0 ? TE.left.toLowerCase() : TE.over.toLowerCase()}</p>
  <p class="small muted">{TE.tracked(fmt(sum.kcal, 0))} · {TE.budget} {fmt(b.budget, 0)} {TE.kcal}</p>
{:else if sum.kcal > 0}
  <p class="kcal"><strong>{fmt(sum.kcal, 0)}</strong> {TE.kcal} {TE.eaten.toLowerCase()}</p>
{:else}
  <p class="small muted">{TE.nothingTracked}</p>
{/if}

<style>
  .kcal { margin: 0; }
  .kcal strong { font-size: 1.6rem; font-variant-numeric: tabular-nums; }
</style>
