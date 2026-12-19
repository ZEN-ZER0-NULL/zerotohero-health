<script lang="ts">
  import { tick } from 'svelte'
  import { auth, logout } from './lib/auth.svelte'
  import { engine, syncState } from './lib/sync.svelte'
  import { update } from './lib/update.svelte'
  import { active, findComponent, loadInstanceModules } from './lib/modules.svelte'
  import { T } from './lib/texte'
  import Login from './components/Login.svelte'
  import AdminModules from './components/AdminModules.svelte'
  import AdminSignup from './components/AdminSignup.svelte'
  import AdminAccounts from './components/AdminAccounts.svelte'
  import AdminBackups from './components/AdminBackups.svelte'
  import WeightCard from './components/WeightCard.svelte'
  import StreakCard from './components/StreakCard.svelte'
  import VacationCard from './components/VacationCard.svelte'
  import ReminderCard from './components/ReminderCard.svelte'
  import ReportCard from './components/ReportCard.svelte'
  import Calendar from './components/Calendar.svelte'
  import { nav } from './lib/nav.svelte'
  import Onboarding from './components/Onboarding.svelte'
  import Disclaimer from './components/Disclaimer.svelte'
  import Privacy from './components/Privacy.svelte'
  import AdminOperator from './components/AdminOperator.svelte'
  import ProfileCard from './components/ProfileCard.svelte'
  import WeekStrip from './components/WeekStrip.svelte'
  import Sheet from './components/Sheet.svelte'
  import AccountData from './components/AccountData.svelte'
  import { profile, loadProfile, afterSync as profileAfterSync } from './lib/profile.svelte'
  import { localDate, shortDate } from './lib/dates'
  import { tilesIn, tileSpans, type TileDef } from './lib/registry'

  // 'start', 'account' oder 'mod:<id>'
  let tab = $state('start')
  const view = $derived(active())
  const todayTiles = $derived(tilesIn(view.tiles, 'today'))
  const spans = $derived(tileSpans(todayTiles))

  // Stand der Instanz laden, sobald jemand angemeldet und der Server erreichbar ist
  $effect(() => {
    if (auth.user && auth.online) void loadInstanceModules()
  })

  // Profil laden, sobald jemand angemeldet ist (auch offline aus dem Gerät)
  const uid = $derived(auth.user?.id)
  // abgemeldet oder Konto gelöscht: nächste Anmeldung beginnt auf der Startseite
  $effect(() => {
    if (!uid) tab = 'start'
  })
  $effect(() => {
    if (uid) void loadProfile()
  })
  $effect(() => {
    if (auth.user && !syncState.syncing) void profileAfterSync()
  })
  const needsSetup = $derived(!!auth.user && profile.loaded && (!profile.current?.onboarded || profile.redo))
  // vor dieser Version eingerichtet: Haftungshinweis einmal bestätigen
  const needsDisclaimer = $derived(!needsSetup && !!profile.current && !profile.current.disclaimer_at)

  // abgeschaltetes Modul offen: zurück zum Start
  $effect(() => {
    if (tab.startsWith('mod:') && !view.menu.some((m) => 'mod:' + m.module === tab)) tab = 'start'
  })

  // Eintragen-Knopf: führt zur Seite des gewählten Bereichs; Gewicht liegt auf der Startseite
  let fabOpen = $state(false)
  async function pick(target: string) {
    fabOpen = false
    if (target !== 'weight') return go(target)
    go('start')
    await tick()
    const card = document.getElementById('gewicht')
    card?.scrollIntoView({ block: 'center' })
    card?.querySelector('input')?.focus()
  }

  function go(t: string) {
    tab = t
    window.scrollTo(0, 0)
  }

  // Kalender und andere Teile des Kerns können eine Seite anfordern
  $effect(() => {
    if (nav.request) {
      go(nav.request)
      nav.request = ''
    }
  })

  const HOME = 'M3 11l9-8 9 8M5 10v10h14V10'
  const CALENDAR = 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4'
  const PERSON = 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z'
  const tabs = $derived([
    { id: 'start', label: T.navStart, icon: HOME, accent: 'pink' },
    { id: 'calendar', label: T.navCalendar, icon: CALENDAR, accent: 'pink' },
    ...view.menu.map((m) => ({ id: 'mod:' + m.module, label: m.label, icon: m.icon, accent: m.accent as string })),
    { id: 'account', label: T.navAccount, icon: PERSON, accent: 'pink' },
  ])
  // Modulseiten färben ihre Kartenrahmen in der Akzentfarbe des Moduls; Kernseiten wechseln die Markenfarben ab
  const pageAccent = $derived.by(() => {
    const m = view.menu.find((x) => 'mod:' + x.module === tab)
    return m ? `var(--${m.accent})` : undefined
  })
  const page = $derived.by(() => {
    const m = view.menu.find((x) => 'mod:' + x.module === tab)
    return m ? findComponent(m.module, m.page) : null
  })
</script>

{#snippet tile(t: { module: string; accent: string; tile: TileDef }, full = false)}
  {@const Tile = findComponent(t.module, t.tile.component)}
  <section class="card tile" class:wide={full} aria-label={t.tile.title} style:--accent="var(--{t.accent})">
    <h2 class="label">{t.tile.title}</h2>
    {#if Tile}<Tile />{/if}
  </section>
{/snippet}

{#if !auth.user}
  {#if auth.notice}<p class="banner warn" role="status">{auth.notice}</p>{/if}
  <Login />
{:else if !profile.loaded}
  <main aria-busy="true"></main>
{:else if needsSetup}
  <Onboarding
    ondone={() => {
      profile.redo = false
      tab = 'start'
    }}
  />
{:else if needsDisclaimer}
  <Disclaimer />
{:else}
  <header class="topbar">
    <span class="today">{shortDate(localDate())}</span>
    <button
      class="sync"
      class:off={!syncState.online}
      class:busy={syncState.syncing}
      onclick={() => engine.sync()}
      aria-label={T.syncNow}
      data-testid="sync-status"
    >
      <i></i>{!syncState.online ? T.offline : syncState.pending ? T.waiting(syncState.pending) : T.synced}
    </button>
  </header>
  <main style:--accent={pageAccent}>
    {#if update.available}
      <div class="banner warn" role="status">
        <span>{T.updateAvailable}</span>
        <button onclick={() => update.apply()}>{T.reload}</button>
      </div>
    {/if}

    {#if syncState.rejected > 0}
      <div class="banner error" role="alert">
        <span>{T.rejected}</span>
        <button onclick={() => (syncState.rejected = 0)} aria-label={T.close}>✕</button>
      </div>
    {/if}

    {#if tab === 'start'}
      <h1>{T.today}</h1>
      <!-- Reihenfolge nach dem Alpha-Test (Entscheidung 47): Ziel, Streak, Training, Kalorienbudget, Wasser -->
      {#each tilesIn(view.tiles, 'goal') as t (t.module + '/' + t.tile.id)}
        {@render tile(t)}
      {/each}
      <WeekStrip />
      <StreakCard />
      <div class="bento">
        {#each todayTiles as t, i (t.module + '/' + t.tile.id)}
          {@render tile(t, spans[i] === 'full')}
        {/each}
      </div>
      <ReportCard />
      <WeightCard />
      {#if view.tiles.length === 0}
        <section class="card" aria-label="Dashboard" data-testid="dashboard-empty">
          <h2>{T.noModules}</h2>
          <p class="muted">{T.noModulesHint}</p>
        </section>
      {:else}
        {#each tilesIn(view.tiles, 'more') as t (t.module + '/' + t.tile.id)}
          {@render tile(t)}
        {/each}
      {/if}
    {:else if tab === 'privacy'}
      <Privacy onback={() => go('account')} />
    {:else if tab === 'calendar'}
      <Calendar />
    {:else if tab === 'account'}
      <h1>{T.account}</h1>
      <section class="card stack" aria-label={T.account}>
        <p><span class="muted">{T.email}:</span> {auth.user.email}</p>
        <p><span class="muted">{T.role}:</span> {auth.user.role === 'admin' ? T.roleAdmin : T.roleUser}</p>
        <button class="btn big secondary" onclick={async () => { if (await logout()) tab = 'start' }}>{T.logout}</button>
      </section>
      {#if profile.current}<ProfileCard />{/if}
      <VacationCard />
      <ReminderCard />
      <AccountData />
      <button class="btn big secondary" type="button" onclick={() => go('privacy')}>{T.privacyOpen}</button>
      <p class="small muted" data-testid="app-version">{T.appVersion(__APP_VERSION__)}</p>
      {#if auth.user.role === 'admin'}
        <AdminOperator />
        <AdminModules />
        <AdminSignup />
        <AdminAccounts />
        <AdminBackups />
      {/if}
    {:else if page}
      {@const Page = page}
      <Page />
    {/if}
  </main>

  <nav class="tabbar" aria-label="Navigation">
    {#each tabs as t (t.id)}
      <button
        class:active={tab === t.id}
        style:--accent="var(--{t.accent})"
        aria-current={tab === t.id ? 'page' : undefined}
        onclick={() => go(t.id)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={t.icon} /></svg>
        {t.label}
      </button>
    {/each}
  </nav>

  {#if tab === 'start'}
    <button class="fab" type="button" onclick={() => (fabOpen = true)} aria-label={T.fabLabel} data-testid="fab"><span aria-hidden="true">+</span>{T.fab}</button>
  {/if}
  {#if fabOpen}
    <Sheet title={T.fabTitle} onclose={() => (fabOpen = false)}>
      <div class="pick">
        {#each view.menu as m (m.module)}
          <button class="btn big secondary" type="button" style:--accent="var(--{m.accent})" onclick={() => pick('mod:' + m.module)}><i></i>{m.label}</button>
        {/each}
        <button class="btn big secondary" type="button" style:--accent="var(--mauve)" onclick={() => pick('weight')}><i></i>{T.fabWeight}</button>
      </div>
    </Sheet>
  {/if}
{/if}

<style>
  h1 { margin: var(--space-1) 2px var(--space-3); }
  .bento { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--gap); margin-bottom: var(--gap); }
  .bento .tile { margin: 0; }
  .bento .tile.wide { grid-column: 1 / -1; }
  .tabbar button.active svg { color: var(--accent); }
  .pick { display: grid; gap: var(--space-2); }
  .pick .btn { justify-content: flex-start; gap: 12px; }
  .pick i { width: 10px; height: 10px; border-radius: 3px; background: var(--accent); }
</style>
