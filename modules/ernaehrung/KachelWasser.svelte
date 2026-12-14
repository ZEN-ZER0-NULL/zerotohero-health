<script lang="ts">
  // Kachel unter „Heute“: Wasser des Tages mit Schnellauswahl.
  import { onMount } from 'svelte'
  import { TE } from './texte'
  import WasserCard from './WasserCard.svelte'
  import { loadWasser } from './wasser.svelte'
  import { loadZiel, ziel } from './ziel.svelte'
  import { localDate } from '../../web/src/lib/dates'

  onMount(() => {
    void loadWasser()
    if (!ziel.loaded) void loadZiel()
  })
</script>

{#if ziel.settings?.water_off}
  <p class="small muted">{TE.waterOff}</p>
{:else}
  <WasserCard date={localDate()} compact />
{/if}
