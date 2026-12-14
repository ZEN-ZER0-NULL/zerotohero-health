<script lang="ts">
  import { auth, logout } from './lib/auth.svelte'
  import { update } from './lib/update.svelte'
  import { T } from './lib/texte'
  import Login from './components/Login.svelte'

  type Tab = 'start' | 'account'
  let tab = $state<Tab>('start')

  function go(t: Tab) {
    tab = t
    window.scrollTo(0, 0)
  }

  const TABS: { id: Tab; label: string; icon: string }[] = [
    { id: 'start', label: T.navStart, icon: 'M3 11l9-8 9 8M5 10v10h14V10' },
    { id: 'account', label: T.navAccount, icon: 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z' },
  ]
</script>

{#if !auth.user}
  {#if auth.notice}<p class="banner warn" role="status">{auth.notice}</p>{/if}
  <Login />
{:else}
  <header class="topbar">
    <div class="brand">
      <span class="logo"><img src="./icon.svg" alt="" /></span>
      <div><strong>{T.brand}</strong><small>{T.brandSub}</small></div>
    </div>
    <span class="sync" class:off={!auth.online} data-testid="sync-status">
      <i></i>{auth.online ? T.online : T.offline}
    </span>
  </header>

  <main>
    {#if update.available}
      <div class="banner warn" role="status">
        <span>{T.updateAvailable}</span>
        <button onclick={() => update.apply()}>{T.reload}</button>
      </div>
    {/if}

    {#if tab === 'start'}
      <h1>{T.hello}</h1>
      <section class="card" aria-label="Dashboard" data-testid="dashboard-empty">
        <h2>{T.noModules}</h2>
        <p class="muted">{T.noModulesHint}</p>
      </section>
    {:else}
      <h1>{T.account}</h1>
      <section class="card stack" aria-label={T.account}>
        <p><span class="muted">{T.email}:</span> {auth.user.email}</p>
        <p><span class="muted">{T.role}:</span> {auth.user.role === 'admin' ? T.roleAdmin : T.roleUser}</p>
        <button class="btn big secondary" onclick={() => ((tab = 'start'), logout())}>{T.logout}</button>
      </section>
    {/if}
  </main>

  <nav class="tabbar" aria-label="Navigation">
    {#each TABS as t (t.id)}
      <button class:active={tab === t.id} aria-current={tab === t.id ? 'page' : undefined} onclick={() => go(t.id)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={t.icon} /></svg>
        {t.label}
      </button>
    {/each}
  </nav>
{/if}
