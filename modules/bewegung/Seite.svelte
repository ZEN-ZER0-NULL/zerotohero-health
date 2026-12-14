<script lang="ts">
  // Seite des Moduls Bewegung (Etappe 4, Schritt 1: Wochenziel und Einstellungen).
  import { onMount } from 'svelte'
  import { TB } from './texte'
  import Wochenziel from './Wochenziel.svelte'
  import { afterSync, einstellungen, loadEinstellungen, saveEinstellungen } from './einstellungen.svelte'
  import { syncState } from '../../web/src/lib/sync.svelte'

  onMount(() => void loadEinstellungen())
  $effect(() => {
    if (!syncState.syncing) void afterSync()
  })
</script>

<h1>{TB.pageTitle}</h1>
<p class="muted">{TB.intro}</p>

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

<style>
  .toggle { display: flex; gap: 10px; align-items: center; min-height: 44px; }
  .toggle input { width: 22px; height: 22px; accent-color: var(--green); }
</style>
