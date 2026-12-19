<script lang="ts">
  // Start der Live-Stoppuhr: Schnellwahl für Geräte mit Zeit, sonst Suche über Übungen mit Dauer.
  // Läuft schon eine Uhr, zeigt die Karte sie an und öffnet sie wieder.
  import { onDestroy, onMount } from 'svelte'
  import Sheet from '../../web/src/components/Sheet.svelte'
  import UebungenListe from './UebungenListe.svelte'
  import { allExercises } from './uebungen.svelte'
  import { clock, elapsed, type Live } from './stoppuhr'
  import { LIVE_SCHNELL } from './vorlagen'
  import type { Exercise } from './katalog'
  import { TB } from './texte'

  let { live, onstart, onopen }: { live: Live | null; onstart: (e: Exercise) => void; onopen: () => void } = $props()

  let picking = $state(false)
  let now = $state(Date.now())
  const quick = LIVE_SCHNELL.map((id) => allExercises().find((e) => e.id === id)).filter((e): e is Exercise => !!e)

  function pick(e: Exercise) {
    picking = false
    onstart(e)
  }

  let tick: ReturnType<typeof setInterval>
  onMount(() => (tick = setInterval(() => (now = Date.now()), 1000)))
  onDestroy(() => clearInterval(tick))
</script>

{#if live}
  <button class="btn big" type="button" onclick={onopen} data-testid="live-running">
    {TB.liveRunning(live.name, clock(elapsed(live, now)))}
  </button>
{:else}
  <div class="stack">
    <div class="chips" role="group" aria-label={TB.livePick}>
      {#each quick as e (e.id)}
        <button type="button" class="chip" onclick={() => pick(e)}>{e.name}</button>
      {/each}
      <button type="button" class="chip" onclick={() => (picking = true)}>{TB.liveOther}</button>
    </div>
  </div>
{/if}

{#if picking}
  <Sheet title={TB.liveStart} onclose={() => (picking = false)}>
    <div class="stack">
      <p class="lead">{TB.livePick}</p>
      <UebungenListe onpick={pick} only="duration" />
    </div>
  </Sheet>
{/if}

<style>
  .lead { font-weight: 600; margin: 0; }
</style>
