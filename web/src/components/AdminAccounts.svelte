<script lang="ts">
  import { onMount } from 'svelte'
  import { listAccounts, setRole, type Account } from '../lib/admin'
  import { auth, type Role } from '../lib/auth.svelte'
  import { errorMessage } from '../lib/errors'
  import { T } from '../lib/texte'

  let accounts = $state<Account[]>([])
  let busy = $state('')
  let error = $state('')

  const roleName = (r: Role) => (r === 'admin' ? T.roleAdmin : T.roleUser)

  async function load() {
    try {
      accounts = await listAccounts()
    } catch (err) {
      error = errorMessage(err)
    }
  }
  onMount(load)

  async function toggle(a: Account) {
    busy = a.id
    error = ''
    try {
      await setRole(a.id, a.role === 'admin' ? 'user' : 'admin')
      await load()
    } catch (err) {
      error = errorMessage(err)
    } finally {
      busy = ''
    }
  }
</script>

<section class="card stack" aria-label={T.accounts}>
  <h2>{T.accounts}</h2>
  <p class="small muted">{T.accountsHint}</p>
  <ul class="list" data-testid="accounts">
    {#each accounts as a (a.id)}
      <li class="row item">
        <span class="grow title">{a.email}{a.id === auth.user?.id ? ` (${T.you})` : ''}</span>
        <button
          class="chip"
          aria-pressed={a.role === 'admin'}
          aria-label={T.roleOf(a.email, roleName(a.role))}
          disabled={busy === a.id}
          onclick={() => toggle(a)}
        >
          {roleName(a.role)}
        </button>
      </li>
    {/each}
  </ul>
  {#if error}<p class="banner error" role="alert">{error}</p>{/if}
</section>
