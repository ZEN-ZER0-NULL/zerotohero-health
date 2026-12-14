<script lang="ts">
  // Haftungshinweis für Konten, die vor dieser Version eingerichtet wurden: einmal bestätigen.
  import { saveProfile } from '../lib/profile.svelte'
  import { T } from '../lib/texte'

  let busy = $state(false)
  async function ok() {
    busy = true
    try {
      await saveProfile({ disclaimer_at: Date.now() })
    } finally {
      busy = false
    }
  }
</script>

<main class="setup">
  <section class="card stack" aria-label={T.disclaimerTitle}>
    <h1>{T.disclaimerTitle}</h1>
    {#each T.disclaimer as line (line)}<p>{line}</p>{/each}
    <button class="btn big" type="button" disabled={busy} onclick={ok}>{T.disclaimerOk}</button>
  </section>
</main>

<style>
  .setup { padding-top: calc(24px + env(safe-area-inset-top)); }
  h1 { font-size: 1.4rem; margin: 0; }
  p { margin: 0; }
</style>
