<script lang="ts">
  import { login, register } from '../lib/auth.svelte'
  import { authErrorMessage } from '../lib/errors'
  import { T } from '../lib/texte'

  let mode = $state<'login' | 'register'>('login')
  let email = $state('')
  let password = $state('')
  let busy = $state(false)
  let error = $state('')

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    busy = true
    error = ''
    try {
      if (mode === 'login') await login(email.trim(), password)
      else await register(email.trim(), password)
    } catch (err) {
      error = authErrorMessage(err, mode)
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
  </form>
</main>

<style>
  .login { padding-top: calc(40px + env(safe-area-inset-top)); }
  .hero { margin-bottom: 24px; }
  .hero h1 { margin: 12px 0 6px; }
</style>
