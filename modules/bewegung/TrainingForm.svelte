<script lang="ts">
  // Training eintragen oder bearbeiten: Übung wählen, dann Intensität, Umfang und Dauer.
  // Code und MET-Wert kommen aus der Übung (Compendium), der Verbrauch aus training.svelte.ts.
  import { untrack } from 'svelte'
  import Sheet from '../../web/src/components/Sheet.svelte'
  import UebungenListe from './UebungenListe.svelte'
  import { activity, defaultIntensity, intensitiesOf, type Exercise, type Intensity } from './katalog'
  import { allExercises } from './uebungen.svelte'
  import { removeEntry, saveEntry, weightOn } from './training.svelte'
  import { burnedKcal, type Entry } from './training'
  import { TB } from './texte'

  let { entry = null, date, onclose }: { entry?: Entry | null; date: string; onclose: () => void } = $props()

  const src = untrack(() => entry)
  let exercise = $state<Exercise | null>(src ? (allExercises().find((x) => x.id === src.exercise) ?? null) : null)
  let picking = $state(!src)
  let day = $state(src?.date ?? untrack(() => date))
  let intensity = $state<Intensity>(src?.intensity ?? 'moderate')
  let sets = $state<number | null>(src?.sets || null)
  let reps = $state<number | null>(src?.reps || null)
  let seconds = $state<number | null>(src?.seconds || null)
  let minutes = $state<number | null>(src?.minutes ?? null)
  let error = $state('')

  const measure = $derived(exercise?.measure ?? src?.measure ?? 'duration')
  const name = $derived(exercise?.name ?? src?.name ?? '')
  // Aktivität der gewählten Stufe; ohne Übung (gelöscht) die gespeicherte
  const act = $derived(exercise ? activity(exercise.levels[intensity]) : src ? { code: src.code, met: src.met } : null)
  const estimate = $derived(act && minutes ? burnedKcal(act.met, weightOn(day), minutes) : null)
  const levels = $derived(exercise ? intensitiesOf(exercise) : src ? [src.intensity] : [])

  function pick(e: Exercise) {
    exercise = e
    if (!activity(e.levels[intensity])) intensity = defaultIntensity(e) ?? 'moderate'
    picking = false
  }

  const whole = (n: number | null) => n === null || (Number.isInteger(n) && n >= 0)

  async function save(ev: SubmitEvent) {
    ev.preventDefault()
    error = ''
    if (!act) return
    if (!minutes || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return void (error = TB.errMinutes)
    if (!whole(sets) || !whole(reps) || !whole(seconds)) return void (error = TB.errVolume)
    await saveEntry(
      {
        date: day,
        exercise: exercise?.id ?? src?.exercise ?? '',
        name: name.slice(0, 80),
        measure,
        intensity,
        code: act.code,
        met: act.met,
        minutes,
        sets: measure === 'duration' ? 0 : (sets ?? 0),
        reps: measure === 'reps' ? (reps ?? 0) : 0,
        seconds: measure === 'hold' ? (seconds ?? 0) : 0,
      },
      src ?? undefined,
    )
    onclose()
  }

  async function remove() {
    if (src && window.confirm(TB.confirmDeleteEntry(src.name))) {
      await removeEntry(src)
      onclose()
    }
  }
</script>

<Sheet title={src ? TB.formEditEntry : TB.formAdd} {onclose}>
  {#if picking}
    <div class="stack">
      <p class="lead">{TB.pickExercise}</p>
      <UebungenListe onpick={pick} />
    </div>
  {:else}
    <form class="stack" onsubmit={save} novalidate>
      <div class="row">
        <p class="lead grow" data-testid="entry-exercise">{name}</p>
        {#if !src || exercise}<button class="btn secondary" type="button" onclick={() => (picking = true)}>{TB.changeExercise}</button>{/if}
      </div>
      <label class="field"><span>{TB.date}</span><input type="date" bind:value={day} required /></label>
      <fieldset class="group">
        <legend>{TB.intensityQuestion}</legend>
        <div class="chips">
          {#each levels as i (i)}
            <button type="button" class="chip" aria-pressed={intensity === i} onclick={() => (intensity = i)}>{TB.intensity[i]}</button>
          {/each}
        </div>
      </fieldset>
      {#if measure !== 'duration'}
        <div class="row">
          <label class="field grow"><span>{TB.sets}</span><input type="number" inputmode="numeric" min="0" max="100" bind:value={sets} /></label>
          {#if measure === 'reps'}
            <label class="field grow"><span>{TB.reps}</span><input type="number" inputmode="numeric" min="0" max="10000" bind:value={reps} /></label>
          {:else}
            <label class="field grow"><span>{TB.seconds}</span><input type="number" inputmode="numeric" min="0" max="3600" bind:value={seconds} /></label>
          {/if}
        </div>
      {/if}
      <label class="field">
        <span>{TB.minutes}</span>
        <input type="number" inputmode="numeric" min="1" max="1440" bind:value={minutes} />
      </label>
      {#if measure !== 'duration'}<p class="small muted">{TB.minutesHint}</p>{/if}
      {#if estimate !== null}
        <p data-testid="entry-estimate">{TB.estimate(estimate)}</p>
        <p class="small muted">{TB.estimateHint}</p>
      {:else if !weightOn(day)}
        <p class="banner warn" data-testid="entry-no-weight">{TB.noWeight}</p>
      {/if}
      {#if error}<p class="banner error" role="alert">{error}</p>{/if}
      <button class="btn big" type="submit">{TB.save}</button>
      {#if src}<button class="btn big secondary" type="button" onclick={remove}>{TB.delete}</button>{/if}
    </form>
  {/if}
</Sheet>

<style>
  .group { border: 0; padding: 0; margin: 0; }
  .group legend { padding: 0; margin-bottom: 8px; font-weight: 600; }
  .row { display: flex; gap: 12px; align-items: flex-end; }
  .lead { font-weight: 600; }
  p { margin: 0; }
</style>
