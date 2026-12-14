<script lang="ts">
  // Timer für einen Ablauf. Die Zeit läuft über Zeitstempel (timer.ts); der Zustand liegt nach jeder
  // Aktion in der Ablage, damit Neuladen nichts verliert. Am Ende „Alles gemacht“ mit Korrektur.
  import { onDestroy, onMount, untrack } from 'svelte'
  import Sheet from '../../web/src/components/Sheet.svelte'
  import { localDate } from '../../web/src/lib/dates'
  import { activity } from './katalog'
  import { clock, expand, next, pause, position, resume, summary, upcoming, type TimerState } from './timer'
  import { writeRun, type Run } from './routinen.svelte'
  import { saveEntry } from './training.svelte'
  import { einstellungen } from './einstellungen.svelte'
  import { beep, keepAwake, lockLost } from './signal'
  import { TB } from './texte'

  let { run, onclose }: { run: Run; onclose: () => void } = $props()

  const r = untrack(() => run)
  const items = r.routine.items
  const steps = expand(items)
  let st = $state<TimerState>(r.state)
  let now = $state(Date.now())
  let finish = $state<{ use: boolean; minutes: number; sets: number }[] | null>(null)
  let error = $state('')

  const pos = $derived(position(steps, st, now))
  const step = $derived(pos.done ? null : steps[pos.index])
  const item = $derived(step?.item !== undefined ? items[step.item] : null)
  const after = $derived(pos.done ? null : upcoming(steps, pos.index))

  function persist() {
    writeRun({ ...r, state: $state.snapshot(st) as TimerState })
  }

  // Wechsel erkennen: Piepton, und am Ende die Übersicht
  let last = untrack(() => position(steps, st, Date.now()).index)
  $effect(() => {
    const i = pos.index
    if (i === last) return
    last = i
    if (!einstellungen.settings?.beep_off) beep()
    if (pos.done) openFinish()
  })

  function openFinish() {
    void keepAwake(false)
    finish = summary(items, steps, st, now).map((s) => ({ use: s.done, minutes: Math.max(1, Math.round(s.ms / 60000)), sets: s.sets }))
  }

  function act(skip = false) {
    st = next(steps, st, Date.now(), skip)
    now = Date.now()
    persist()
  }
  function toggle() {
    st = st.pausedAt ? resume(st, Date.now()) : pause(st, Date.now())
    now = Date.now()
    persist()
  }
  function stop() {
    if (!window.confirm(TB.confirmStop)) return
    writeRun(null)
    onclose()
  }

  async function save() {
    error = ''
    const chosen = finish!.map((f, i) => ({ f, it: items[i] })).filter(({ f }) => f.use && Number.isInteger(f.minutes) && f.minutes >= 1 && f.minutes <= 1440)
    if (!chosen.length) return void (error = TB.finishNone)
    const date = localDate(new Date(r.started))
    for (const { f, it } of chosen) {
      const a = activity(it.code)
      if (!a) continue
      await saveEntry({
        date,
        exercise: it.exercise,
        name: it.name,
        measure: it.measure,
        intensity: it.intensity,
        code: a.code,
        met: a.met,
        minutes: f.minutes,
        sets: it.measure === 'duration' ? 0 : f.sets,
        reps: it.measure === 'reps' ? (it.reps ?? 0) : 0,
        seconds: it.measure === 'hold' ? (it.seconds ?? 0) : 0,
      })
    }
    writeRun(null)
    onclose()
  }

  const visible = () => {
    if (document.visibilityState === 'visible') {
      lockLost()
      if (!finish) void keepAwake(true)
    }
  }
  let timer: ReturnType<typeof setInterval>
  onMount(() => {
    if (pos.done) openFinish()
    else void keepAwake(true)
    timer = setInterval(() => (now = Date.now()), 250)
    document.addEventListener('visibilitychange', visible)
  })
  onDestroy(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', visible)
    void keepAwake(false)
  })
</script>

<Sheet title={TB.timerTitle(r.routine.name)} onclose={() => (finish ? onclose() : stop())}>
  {#if finish}
    <div class="stack">
      <h3>{TB.finishTitle}</h3>
      <p class="small muted">{TB.finishHint}</p>
      <ul class="list" aria-label={TB.finishTitle}>
        {#each finish as f, i (i)}
          <li class="row line">
            <label class="toggle grow"><input type="checkbox" bind:checked={f.use} /> {items[i].name}</label>
            <label class="mins"><span class="sr-only">{TB.finishMinutes(items[i].name)}</span><input type="number" inputmode="numeric" min="1" max="1440" bind:value={f.minutes} disabled={!f.use} /></label>
          </li>
        {/each}
      </ul>
      {#if error}<p class="banner error" role="alert">{error}</p>{/if}
      <button class="btn big" type="button" onclick={save}>{TB.finishSave}</button>
      <button class="btn big secondary" type="button" onclick={() => { writeRun(null); onclose() }}>{TB.stop}</button>
    </div>
  {:else if step}
    <div class="stack center">
      <p class="small muted" data-testid="timer-set">{step.kind === 'rest' ? TB.rest : item ? TB.setOf(step.set ?? 1, item.sets) : ''}</p>
      <p class="now" data-testid="timer-step">{step.kind === 'rest' ? TB.rest : step.name}</p>
      {#if step.kind === 'reps'}
        <p class="big" data-testid="timer-value">{TB.repsTarget(step.reps)}</p>
      {:else}
        <p class="big" data-testid="timer-value" aria-live="off">{clock(pos.remainingMs ?? 0)}</p>
      {/if}
      {#if pos.paused}<p class="small" role="status">{TB.paused}</p>{/if}
      <p class="muted" data-testid="timer-next">{after ? TB.upNext(after.kind === 'rest' ? TB.rest : after.name) : TB.upNextNone}</p>
      {#if step.kind === 'reps'}
        <button class="btn big" type="button" onclick={() => act()}>{TB.doneNext}</button>
      {:else if step.kind === 'rest'}
        <button class="btn big" type="button" onclick={() => act()}>{TB.skipRest}</button>
      {/if}
      <div class="row">
        <button class="btn secondary grow" type="button" onclick={toggle}>{pos.paused ? TB.resume : TB.pause}</button>
        {#if step.kind !== 'rest'}<button class="btn secondary grow" type="button" onclick={() => act(true)}>{TB.skip}</button>{/if}
      </div>
      <button class="btn secondary" type="button" onclick={stop}>{TB.stop}</button>
    </div>
  {/if}
</Sheet>

<style>
  .now { font-size: 1.5rem; font-weight: 700; margin: 0; }
  .big { font-size: 3rem; font-variant-numeric: tabular-nums; margin: 0; color: var(--green); }
  .line { padding: 6px 0; border-bottom: 1px solid var(--surface0); }
  .toggle input { width: 22px; height: 22px; accent-color: var(--green); }
  .mins input { width: 90px; }
  h3 { margin: 0; font-size: 1.1rem; }
  p { margin: 0; }
</style>
