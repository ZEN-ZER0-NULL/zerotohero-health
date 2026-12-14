<script lang="ts">
  import { onMount } from 'svelte'
  import { login, register } from '../lib/auth.svelte'
  import { authErrorMessage } from '../lib/errors'
  import { inviteFromHash } from '../lib/invite'
  import { inviteValid, signupOpen } from '../lib/admin'
  import { T } from '../lib/texte'

  let invite = $state(inviteFromHash(location.hash))
  let mode = $state<'login' | 'register'>(inviteFromHash(location.hash) ? 'register' : 'login')
  let email = $state('')
  let password = $state('')
  let busy = $state(false)
  let error = $state('')
  // null = unbekannt (offline): dann den Knopf anbieten, der Server entscheidet
  let open = $state<boolean | null>(null)
  const canRegister = $derived(!!invite || open !== false)

  async function checkInvite() {
    if (invite && (await inviteValid(invite)) === false) error = T.errInviteInvalid
  }

  onMount(() => {
    void signupOpen().then((o) => (open = o))
    void checkInvite()
    // Link in einem schon offenen Tab: nur das Fragment ändert sich
    const onHash = () => {
      invite = inviteFromHash(location.hash)
      error = ''
      if (invite) {
        mode = 'register'
        void checkInvite()
      }
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  })

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    busy = true
    error = ''
    try {
      if (mode === 'login') await login(email.trim(), password)
      else {
        await register(email.trim(), password, invite)
        if (invite) history.replaceState(null, '', location.pathname + location.search)
      }
    } catch (err) {
      error = authErrorMessage(err, mode, invite)
    } finally {
      busy = false
    }
  }
</script>

<main class="login">
  <div class="center hero">
    <img src="./icon.svg" alt="" width="72" height="72" />
    <h1>{T.appName}</h1>
    <p class="muted">{T.claim}</p>
  </div>

  <form class="card stack" onsubmit={submit}>
    <h2>{mode === 'login' ? T.login : T.register}</h2>
    {#if invite && mode === 'register' && !error}<p class="small muted" data-testid="invited">{T.invited}</p>{/if}
    <label class="field">
      <span>{T.email}</span>
      <input type="email" autocomplete="email" required bind:value={email} />
    </label>
    <label class="field">
      <span>{mode === 'register' ? T.passwordNew : T.password}</span>
      <input
        type="password"
        autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
        minlength={mode === 'register' ? 8 : undefined}
        required
        bind:value={password}
      />
    </label>
    {#if error}<p class="banner error" role="alert">{error}</p>{/if}
    <button class="btn big" type="submit" disabled={busy}>{mode === 'login' ? T.login : T.registerSubmit}</button>
    {#if canRegister || mode === 'register'}
      <button
        class="btn big ghost"
        type="button"
        onclick={() => {
          mode = mode === 'login' ? 'register' : 'login'
          error = ''
        }}
      >
        {mode === 'login' ? T.toRegister : T.toLogin}
      </button>
    {:else}
      <p class="small muted center" data-testid="invite-only">{T.signupInviteOnly}</p>
    {/if}
  </form>
</main>

<style>
  .login { padding-top: calc(40px + env(safe-area-inset-top)); }
  .hero { margin-bottom: 24px; }
  .hero h1 { margin: 12px 0 6px; }
</style>
