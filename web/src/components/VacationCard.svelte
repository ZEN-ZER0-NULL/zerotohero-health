<script lang="ts">
  // Urlaubsmodus: Zeiträume eintragen und löschen. Pausiert Streaks und Erinnerungen.
  import { vacations, loadVacations, addVacation, removeVacation, validVacation, afterSync } from '../lib/vacations.svelte'
  import { syncState } from '../lib/sync.svelte'
  import { localDate, shortDate } from '../lib/dates'
  import { T } from '../lib/texte'

  let from = $state(localDate())
  let to = $state(localDate())
  let error = $state('')

  $effect(() => {
    void loadVacations()
  })
  $effect(() => {
    if (!syncState.syncing) void afterSync()
  })

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    if (!validVacation(from, to)) return void (error = T.vacationInvalid)
    error = ''
    await addVacation(from, to)
  }
  const range = (f: string, t: string) => T.vacationRange(shortDate(f), shortDate(t))
</script>

<section class="card stack" aria-label={T.vacationTitle}>
  <h2>{T.vacationTitle}</h2>
  <p class="small muted">{T.vacationHint}</p>
  <form class="stack" onsubmit={submit} novalidate>
    <div class="row">
      <label class="field grow"><span>{T.vacationFrom}</span><input type="date" bind:value={from} /></label>
      <label class="field grow"><span>{T.vacationTo}</span><input type="date" bind:value={to} /></label>
    </div>
    {#if error}<p class="banner error" role="alert">{error}</p>{/if}
    <button class="btn" type="submit">{T.vacationAdd}</button>
  </form>
  {#if vacations.list.length}
    <ul class="list" aria-label={T.vacationTitle}>
      {#each vacations.list as v (v.id)}
        <li class="row">
          <span class="grow">{range(v.from, v.to)}</span>
          <button class="btn icon secondary" type="button" aria-label={T.vacationDelete(range(v.from, v.to))} onclick={() => removeVacation(v)}>✕</button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="small muted">{T.vacationNone}</p>
  {/if}
</section>

<style>
  ul { margin: 0; padding: 0; list-style: none; }
  li { min-height: 44px; }
  h2, p { margin: 0; }
</style>
