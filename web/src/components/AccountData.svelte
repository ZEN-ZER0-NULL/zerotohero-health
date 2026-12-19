<script lang="ts">
  import { auth } from '../lib/auth.svelte'
  import { confirmMatches, deleteAccount, downloadExport, resetData } from '../lib/account'
  import { errorMessage, isOffline } from '../lib/errors'
  import { T } from '../lib/texte'

  let busy = $state(false)
  let error = $state('')
  // welche Bestätigung offen ist: Daten zurücksetzen oder Konto löschen
  let asking = $state<'' | 'reset' | 'delete'>('')
  let confirm = $state('')
  const ok = $derived(confirmMatches(confirm, auth.user?.email ?? ''))

  async function run(fn: () => Promise<void>, offline = '') {
    busy = true
    error = ''
    try {
      await fn()
    } catch (err) {
      error = offline && isOffline(err) ? offline : errorMessage(err)
    } finally {
      busy = false
    }
  }

  function ask(what: '' | 'reset' | 'delete') {
    asking = what
    confirm = ''
    error = ''
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    if (!ok || !auth.user) return
    if (asking === 'reset') return run(() => resetData(), T.resetOffline)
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
    <button class="btn big danger" type="button" onclick={() => ask('reset')}>{T.resetData}</button>
    <button class="btn big danger" type="button" onclick={() => ask('delete')}>{T.deleteAccount}</button>
  {:else}
    <form class="stack" onsubmit={submit} aria-label={asking === 'reset' ? T.resetData : T.deleteAccount}>
      <p class="banner error">{asking === 'reset' ? T.resetHint : T.deleteHint}</p>
      {#if asking === 'reset'}<p class="small muted">{T.resetOtherDevices}</p>{/if}
      <label class="field">
        <span>{asking === 'reset' ? T.resetConfirm : T.deleteConfirm}</span>
        <input type="email" autocomplete="off" bind:value={confirm} />
      </label>
      <button class="btn big danger" type="submit" disabled={!ok || busy}>{asking === 'reset' ? T.resetFinal : T.deleteFinal}</button>
      <button class="btn big ghost" type="button" onclick={() => ask('')}>{T.cancel}</button>
    </form>
  {/if}
  {#if error}<p class="banner error" role="alert">{error}</p>{/if}
</section>
