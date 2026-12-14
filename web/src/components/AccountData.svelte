<script lang="ts">
  import { auth } from '../lib/auth.svelte'
  import { confirmMatches, deleteAccount, downloadExport } from '../lib/account'
  import { errorMessage } from '../lib/errors'
  import { T } from '../lib/texte'

  let busy = $state(false)
  let error = $state('')
  let asking = $state(false)
  let confirm = $state('')
  const ok = $derived(confirmMatches(confirm, auth.user?.email ?? ''))

  async function run(fn: () => Promise<void>) {
    busy = true
    error = ''
    try {
      await fn()
    } catch (err) {
      error = errorMessage(err)
    } finally {
      busy = false
    }
  }

  async function remove(e: SubmitEvent) {
    e.preventDefault()
    if (!ok || !auth.user) return
    const id = auth.user.id
    await run(async () => {
      await deleteAccount(id)
      auth.notice = T.accountDeleted
    })
  }
</script>

<section class="card stack" aria-label={T.myData}>
  <h2>{T.myData}</h2>
  <p class="small muted">{T.exportHint}</p>
  <button class="btn big secondary" type="button" disabled={busy} onclick={() => run(downloadExport)}>{T.exportButton}</button>

  {#if !asking}
    <button class="btn big danger" type="button" onclick={() => (asking = true)}>{T.deleteAccount}</button>
  {:else}
    <form class="stack" onsubmit={remove}>
      <p class="banner error">{T.deleteHint}</p>
      <label class="field">
        <span>{T.deleteConfirm}</span>
        <input type="email" autocomplete="off" bind:value={confirm} />
      </label>
      <button class="btn big danger" type="submit" disabled={!ok || busy}>{T.deleteFinal}</button>
      <button class="btn big ghost" type="button" onclick={() => ((asking = false), (confirm = ''))}>{T.cancel}</button>
    </form>
  {/if}
  {#if error}<p class="banner error" role="alert">{error}</p>{/if}
</section>
