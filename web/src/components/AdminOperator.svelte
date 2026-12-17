<script lang="ts">
  // Admin: Name und Kontakt des Betreibers für die Seite „Datenschutz“.
  import { onMount } from 'svelte'
  import { getOperator, setOperator } from '../lib/admin'
  import { errorMessage } from '../lib/errors'
  import { T } from '../lib/texte'

  let name = $state('')
  let contact = $state('')
  let busy = $state(false)
  let error = $state('')
  let saved = $state(false)
  // Bis der gespeicherte Stand da ist, bleibt das Formular gesperrt; sonst überschreibt er die Eingabe.
  let loaded = $state(false)

  onMount(async () => {
    try {
      const op = await getOperator()
      if (op) ({ name, contact } = op)
    } finally {
      loaded = true
    }
  })

  async function save(e: SubmitEvent) {
    e.preventDefault()
    busy = true
    error = ''
    saved = false
    try {
      await setOperator({ name, contact })
      saved = true
    } catch (err) {
      error = errorMessage(err)
    } finally {
      busy = false
    }
  }
</script>

<section class="card stack" aria-label={T.operatorTitle}>
  <h2>{T.operatorTitle}</h2>
  <p class="small muted">{T.operatorHint}</p>
  <form class="stack" onsubmit={save} novalidate>
    <label class="field"><span>{T.operatorName}</span><input type="text" maxlength="200" bind:value={name} disabled={!loaded} /></label>
    <label class="field"><span>{T.operatorContact}</span><input type="text" maxlength="200" bind:value={contact} disabled={!loaded} /></label>
    {#if error}<p class="banner error" role="alert">{error}</p>{/if}
    {#if saved}<p class="small" role="status">{T.operatorSaved}</p>{/if}
    <button class="btn" type="submit" disabled={busy || !loaded}>{T.operatorSave}</button>
  </form>
</section>

<style>
  h2, p { margin: 0; }
</style>
