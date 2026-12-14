<script lang="ts">
  // Seite des Moduls Bewegung: Trainings, Abläufe mit Timer, Übungen, Wochenziel, Einstellungen.
  import { onMount } from 'svelte'
  import { TB } from './texte'
  import Wochenziel from './Wochenziel.svelte'
  import UebungenListe from './UebungenListe.svelte'
  import UebungForm from './UebungForm.svelte'
  import TrainingTag from './TrainingTag.svelte'
  import { loadTraining, afterSync as trainingAfterSync } from './training.svelte'
  import RoutinenListe from './RoutinenListe.svelte'
  import RoutineForm from './RoutineForm.svelte'
  import RoutineTimer from './RoutineTimer.svelte'
  import { loadRoutinen, readRun, writeRun, afterSync as routinenAfterSync, type Routine, type Run } from './routinen.svelte'
  import { start } from './timer'
  import type { Exercise } from './katalog'
  import { afterSync, einstellungen, loadEinstellungen, saveEinstellungen } from './einstellungen.svelte'
  import { loadUebungen, afterSync as uebungenAfterSync } from './uebungen.svelte'
  import { syncState } from '../../web/src/lib/sync.svelte'

  let form = $state<{ exercise: Exercise | null; preset: string } | null>(null)
  let routineForm = $state<{ routine: Routine | null } | null>(null)
  // laufender Timer, auch nach dem Neuladen
  let run = $state<Run | null>(readRun())

  function startRoutine(r: Routine) {
    const now = Date.now()
    const next: Run = { routine: { id: r.id, name: r.name, items: $state.snapshot(r.items) }, state: start(now), started: now }
    writeRun(next)
    run = next
  }

  onMount(() => {
    void loadEinstellungen()
    void loadUebungen()
    void loadTraining()
    void loadRoutinen()
  })
  $effect(() => {
    if (!syncState.syncing) {
      void afterSync()
      void uebungenAfterSync()
      void trainingAfterSync()
      void routinenAfterSync()
    }
  })
</script>

<h1>{TB.pageTitle}</h1>
<p class="muted">{TB.intro}</p>

<section class="card stack" aria-labelledby="bew-training">
  <h2 id="bew-training">{TB.trainingTitle}</h2>
  <TrainingTag />
</section>

<section class="card stack" aria-labelledby="bew-ablaeufe">
  <h2 id="bew-ablaeufe">{TB.routinesTitle}</h2>
  <p class="small muted">{TB.routinesHint}</p>
  <RoutinenListe onstart={startRoutine} onedit={(r) => (routineForm = { routine: r })} onnew={() => (routineForm = { routine: null })} />
</section>

<section class="card stack" aria-labelledby="bew-uebungen">
  <h2 id="bew-uebungen">{TB.exercisesTitle}</h2>
  <p class="small muted">{TB.exercisesHint}</p>
  <UebungenListe onpick={(e) => e.own && (form = { exercise: e, preset: '' })} onnew={(name) => (form = { exercise: null, preset: name })} />
</section>

<section class="card stack" aria-labelledby="bew-ziel">
  <h2 id="bew-ziel">{TB.goalTitle}</h2>
  <Wochenziel onsaved={() => {}} />
</section>

<section class="card stack" aria-labelledby="bew-einstellungen">
  <h2 id="bew-einstellungen">{TB.settingsTitle}</h2>
  <label class="toggle">
    <input type="checkbox" checked={!einstellungen.settings?.beep_off} onchange={(e) => saveEinstellungen({ beep_off: !e.currentTarget.checked })} />
    {TB.beepToggle}
  </label>
</section>

{#if routineForm}<RoutineForm routine={routineForm.routine} onclose={() => (routineForm = null)} />{/if}
{#if run}<RoutineTimer {run} onclose={() => (run = null)} />{/if}
{#if form}<UebungForm exercise={form.exercise} preset={form.preset} onclose={() => (form = null)} />{/if}

<style>
  .toggle { display: flex; gap: 10px; align-items: center; min-height: 44px; }
  .toggle input { width: 22px; height: 22px; accent-color: var(--green); }
</style>
