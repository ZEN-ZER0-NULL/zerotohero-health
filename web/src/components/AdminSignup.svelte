<script lang="ts">
  import { onMount } from 'svelte'
  import { createInvite, listInvites, revokeInvite, setSignupOpen, signupOpen } from '../lib/admin'
  import { inviteLink, inviteState, type Invite } from '../lib/invite'
  import { errorMessage } from '../lib/errors'
  import { T } from '../lib/texte'

  let open = $state<boolean | null>(null)
  let invites = $state<Invite[]>([])
  let note = $state('')
  let busy = $state(false)
  let error = $state('')
  let copied = $state('')

  async function load() {
    try {
      open = await signupOpen()
      invites = await listInvites()
    } catch (err) {
      error = errorMessage(err)
    }
  }
  onMount(load)

  async function run(fn: () => Promise<void>) {
    busy = true
    error = ''
    try {
      await fn()
      await load()
    } catch (err) {
      error = errorMessage(err)
    } finally {
      busy = false
    }
  }

  const link = (inv: Invite) => inviteLink(location.origin + location.pathname, inv.code)
  const until = (iso: string) => new Date(iso.replace(' ', 'T')).toLocaleDateString('de-DE')

  async function copy(inv: Invite) {
    try {
      await navigator.clipboard.writeText(link(inv))
      copied = inv.id
      setTimeout(() => (copied = ''), 2000)
    } catch {
      // ohne Zwischenablage bleibt der Link sichtbar und lässt sich markieren
    }
  }
</script>

<section class="card stack" aria-label={T.adminSignup}>
  <h2>{T.adminSignup}</h2>
  <div class="row">
    <span class="grow">
      <span class="title">{T.signupSwitch}</span>
      <span class="small muted" style:display="block">{open ? T.signupOpenHint : T.signupClosedHint}</span>
    </span>
    <button
      class="chip"
      aria-pressed={open === true}
      aria-label="{T.signupSwitch}: {open ? T.moduleOn : T.moduleOff}"
      disabled={busy || open === null}
      onclick={() => run(() => setSignupOpen(!open))}
    >
      {open ? T.moduleOn : T.moduleOff}
    </button>
  </div>

  <h3>{T.invites}</h3>
  <form
    class="stack"
    onsubmit={(e) => {
      e.preventDefault()
      void run(async () => {
        await createInvite(note)
        note = ''
      })
    }}
  >
    <label class="field">
      <span>{T.inviteNote}</span>
      <input type="text" maxlength="100" bind:value={note} />
    </label>
    <button class="btn big secondary" type="submit" disabled={busy}>{T.inviteCreate}</button>
    <p class="small muted">{T.inviteHint}</p>
  </form>

  {#if invites.length === 0}
    <p class="muted" data-testid="no-invites">{T.noInvites}</p>
  {:else}
    <ul class="list" data-testid="invites">
      {#each invites as inv (inv.id)}
        {@const state = inviteState(inv)}
        <li class="stack invite">
          <div class="row">
            <span class="grow title">{inv.note || T.inviteNoNote}</span>
            <span class="small muted">{T.inviteStates[state]}</span>
          </div>
          {#if state === 'open'}
            <input class="link" type="text" readonly value={link(inv)} aria-label={T.inviteCopy} onfocus={(e) => e.currentTarget.select()} />
            <div class="row">
              <span class="grow small muted">{T.inviteUntil(until(inv.expires))}</span>
              <button class="btn small secondary" type="button" onclick={() => copy(inv)}>{copied === inv.id ? T.inviteCopied : T.inviteCopy}</button>
              <button class="btn small danger" type="button" disabled={busy} onclick={() => run(() => revokeInvite(inv.id))}>{T.inviteRevoke}</button>
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
  {#if error}<p class="banner error" role="alert">{error}</p>{/if}
</section>

<style>
  h3 { margin: 8px 0 0; font-size: 1rem; }
  .invite { padding: 12px 2px; gap: 8px; }
  .link { font-size: .85rem; }
</style>
