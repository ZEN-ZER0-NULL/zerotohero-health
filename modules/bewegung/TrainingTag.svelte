<script lang="ts">
  // Trainings eines Tages mit Dauer und geschätztem Verbrauch, dazu der Wochenstand.
  import { addDays, localDate, shortDate } from '../../web/src/lib/dates'
  import { takeFocusDate } from '../../web/src/lib/nav.svelte'
  import TrainingForm from './TrainingForm.svelte'
  import { training, weightOn } from './training.svelte'
  import { daySum, extras, volume, weekTrainings, type Entry } from './training'
  import { VORLAGEN, type Vorlage } from './vorlagen'
  import { allExercises } from './uebungen.svelte'
  import { einstellungen } from './einstellungen.svelte'
  import { TB } from './texte'

  // Tag aus dem Kalender des Kerns, sonst heute
  let day = $state(takeFocusDate() || localDate())
  let form = $state<{ entry: Entry | null; preset?: Vorlage } | null>(null)

  const today = localDate()
  const list = $derived(training.entries.filter((e) => e.date === day))
  const sum = $derived(daySum(training.entries, day))
  const week = $derived(weekTrainings(training.entries, day))
  const goal = $derived(einstellungen.settings?.weekly_goal ?? 0)
  const vorlagen = VORLAGEN.flatMap((v) => {
    const ex = allExercises().find((e) => e.id === v.exercise)
    return ex ? [{ v, label: TB.templateLabel(ex.name, v.minutes) }] : []
  })
</script>

<div class="stack">
  <div class="row nav">
    <button class="btn icon secondary" type="button" aria-label={TB.dayPrev} onclick={() => (day = addDays(day, -1))}>‹</button>
    <p class="grow center" data-testid="training-day">{day === today ? TB.today : shortDate(day)}</p>
    <button class="btn icon secondary" type="button" aria-label={TB.dayNext} disabled={day >= today} onclick={() => (day = addDays(day, 1))}>›</button>
  </div>

  {#if list.length}
    <ul class="list" aria-label={TB.trainingTitle}>
      {#each list as e (e.id)}
        <li>
          <button class="item" type="button" onclick={() => (form = { entry: e })}>
            <span class="grow">
              <span class="title">{e.name}</span>
              <span class="small muted">{TB.entryLine(TB.intensity[e.intensity], volume(e), e.minutes, extras(e))}</span>
            </span>
            {#if e.kcal}<span class="small">{TB.kcalShort(Math.round(e.kcal))}</span>{/if}
          </button>
        </li>
      {/each}
    </ul>
    <p data-testid="training-total">{TB.dayTotal(sum.minutes, sum.kcal || null)}</p>
    {#if !weightOn(day)}<p class="banner warn">{TB.noWeight}</p>{/if}
    {#if day === today}<p class="small muted" data-testid="drink-hint">{TB.drinkHint}</p>{/if}
  {:else}
    <p class="muted">{TB.noTraining}</p>
  {/if}

  <button class="btn big" type="button" onclick={() => (form = { entry: null })}>{TB.addTraining}</button>

  <div class="stack" role="group" aria-labelledby="bew-vorlagen">
    <p class="small" id="bew-vorlagen"><strong>{TB.templatesTitle}</strong></p>
    <div class="chips">
      {#each vorlagen as t (t.v.exercise)}
        <button type="button" class="chip" onclick={() => (form = { entry: null, preset: t.v })}>{t.label}</button>
      {/each}
    </div>
    <p class="small muted">{TB.templatesHint}</p>
  </div>

  <p data-testid="training-week">{goal ? TB.weekStatus(week, goal) : TB.weekStatusNoGoal(week)}</p>
  <p class="small muted">{TB.weekCountHint}</p>
</div>

{#if form}<TrainingForm entry={form.entry} preset={form.preset ?? null} date={day} onclose={() => (form = null)} />{/if}

<style>
  .nav p { margin: 0; font-weight: 600; }
  .title { display: block; }
  p { margin: 0; }
</style>
