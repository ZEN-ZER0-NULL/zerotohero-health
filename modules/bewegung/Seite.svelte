<script lang="ts">
  // Seite des Moduls Bewegung: Trainings, Übungen, Wochenziel, Einstellungen.
  import { onMount } from 'svelte'
  import { TB } from './texte'
  import Wochenziel from './Wochenziel.svelte'
  import UebungenListe from './UebungenListe.svelte'
  import UebungForm from './UebungForm.svelte'
  import TrainingTag from './TrainingTag.svelte'
  import { loadTraining, afterSync as trainingAfterSync } from './training.svelte'
  import type { Exercise } from './katalog'
  import { afterSync, einstellungen, loadEinstellungen, saveEinstellungen } from './einstellungen.svelte'
  import { loadUebungen, afterSync as uebungenAfterSync } from './uebungen.svelte'
  import { syncState } from '../../web/src/lib/sync.svelte'

  let form = $state<{ exercise: Exercise | null; preset: string } | null>(null)

  onMount(() => {
    void loadEinstellungen()
    void loadUebungen()
    void loadTraining()
  })
  $effect(() => {
    if (!syncState.syncing) {
      void afterSync()
      void uebungenAfterSync()
      void trainingAfterSync()
    }
  })
</script>

<h1>{TB.pageTitle}</h1>
<p class="muted">{TB.intro}</p>

<section class="card stack" aria-labelledby="bew-training">
  <h2 id="bew-training">{TB.trainingTitle}</h2>
  <TrainingTag />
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

{#if form}<UebungForm exercise={form.exercise} preset={form.preset} onclose={() => (form = null)} />{/if}

<style>
  .toggle { display: flex; gap: 10px; align-items: center; min-height: 44px; }
  .toggle input { width: 22px; height: 22px; accent-color: var(--green); }
</style>
