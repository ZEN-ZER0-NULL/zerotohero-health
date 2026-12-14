<script lang="ts">
  // Erinnerungen per Push: je Erinnerung an/aus und Uhrzeit (Ortszeit), dazu die Erlaubnis dieses Geräts.
  import { active } from '../lib/modules.svelte'
  import { reminderDefs } from '../lib/registry'
  import { loadReminders, reminderState, setReminder, afterSync } from '../lib/reminders.svelte'
  import { push, pushSupport, checkPush, enablePush } from '../lib/push.svelte'
  import { auth } from '../lib/auth.svelte'
  import { syncState } from '../lib/sync.svelte'
  import { errorMessage } from '../lib/errors'
  import { T } from '../lib/texte'

  const defs = $derived(reminderDefs(active().mods))
  let support = $state(pushSupport())
  let error = $state('')
  let busy = $state(false)

  $effect(() => {
    void loadReminders()
    if (auth.user) void checkPush(auth.user.id)
  })
  $effect(() => {
    if (!syncState.syncing) void afterSync()
  })

  /** Gerät anmelden; false, wenn der Browser es nicht kann oder die Person ablehnt */
  async function allow(): Promise<boolean> {
    if (push.subscribed) return true
    busy = true
    error = ''
    try {
      const ok = await enablePush(auth.user!.id)
      support = pushSupport()
      if (!ok && support === 'ok') error = T.remindersDeclined
      return ok
    } catch (err) {
      error = errorMessage(err)
      return false
    } finally {
      busy = false
    }
  }

  async function toggle(key: string, on: boolean, input: HTMLInputElement) {
    if (on && !(await allow())) {
      input.checked = false
      return
    }
    await setReminder(key, { on })
  }

  async function changeTime(key: string, time: string) {
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) await setReminder(key, { time })
  }
</script>

<section class="card stack" aria-label={T.remindersTitle} data-testid="reminders">
  <h2>{T.remindersTitle}</h2>
  {#if defs.length === 0}
    <p class="small muted">{T.remindersNone}</p>
  {:else}
    <p class="small muted">{T.remindersHint}</p>
    {#if support === 'unsupported'}
      <p class="banner" data-testid="reminders-unsupported">{T.remindersUnsupported}</p>
    {:else if support === 'denied'}
      <p class="banner" data-testid="reminders-denied">{T.remindersDenied}</p>
    {:else if push.subscribed}
      <p class="small" data-testid="reminders-device">{T.remindersDeviceOn}</p>
    {:else if push.checked}
      <button class="btn secondary" type="button" disabled={busy} onclick={allow}>{T.remindersAllow}</button>
    {/if}
    {#if error}<p class="banner error" role="alert">{error}</p>{/if}
    <ul class="list">
      {#each defs as d (d.key)}
        {@const st = reminderState(d.key, d.reminder.time)}
        <li class="stack entry">
          <label class="toggle">
            <span class="dot" style:background="var(--{d.accent})"></span>
            <span class="grow">
              <span class="title">{d.reminder.title}</span>
              <span class="sub">{d.reminder.text}</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={st.on}
              disabled={busy || support !== 'ok'}
              data-testid="reminder-{d.key}"
              onchange={(e) => toggle(d.key, e.currentTarget.checked, e.currentTarget)}
            />
          </label>
          {#if st.on}
            <label class="field time">
              <span>{T.remindersTime(d.reminder.title)}</span>
              <input type="time" value={st.time} data-testid="reminder-time-{d.key}" onchange={(e) => changeTime(d.key, e.currentTarget.value)} />
            </label>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  ul { margin: 0; padding: 0; list-style: none; }
  h2, p { margin: 0; }
  .dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
  .time { max-width: 220px; }
  .entry { padding: 4px 0 12px; gap: 8px; }
</style>
