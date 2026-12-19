<script lang="ts">
  // Live-Stoppuhr: läuft offen, so lange man will (Entscheidung 44). Ringe füllen sich bei 5, 10, 15,
  // 25, 40 und 60 min; ist einer voll, kommt der nächste dazu. Alle 5 min ein Anfeuer-Moment mit
  // Effekt wie beim Öffnen einer Kiste, rein optisch, ohne Zufall und ohne Belohnung in der App.
  // Am Ende Minuten, Stufe und optional Strecke und Watt, dann ein Eintrag über die Warteschlange.
  import { onDestroy, onMount, untrack } from 'svelte'
  import Sheet from '../../web/src/components/Sheet.svelte'
  import { localDate } from '../../web/src/lib/dates'
  import { activity, defaultIntensity, intensitiesOf, type Intensity } from './katalog'
  import { allExercises } from './uebungen.svelte'
  import { saveEntry } from './training.svelte'
  import { kmToMeters } from './training'
  import { RINGS, cheerIndex, cheers, clock, elapsed, liveMinutes, nextRing, pauseLive, resumeLive, ringFill, tier, type Live, type Tier } from './stoppuhr'
  import { writeLive } from './live.svelte'
  import { einstellungen } from './einstellungen.svelte'
  import { chime, keepAwake, lockLost } from './signal'
  import { TB } from './texte'

  let { live, onchange, onclose }: { live: Live; onchange: (l: Live | null) => void; onclose: () => void } = $props()

  let l = $state<Live>(untrack(() => live))
  let now = $state(Date.now())
  const ms = $derived(elapsed(l, now))
  const fill = $derived(ringFill(ms))
  // sichtbar: volle Ringe und der, der sich gerade füllt
  const shown = $derived(Math.max(1, fill.filter((f) => f > 0).length))
  const full = $derived(fill.filter((f) => f >= 1).length)

  // eigene Übungen kommen nach dem Neuladen eventuell erst später aus der Ablage
  const exercise = $derived(allExercises().find((e) => e.id === l.exercise) ?? null)
  const levels = $derived(exercise ? intensitiesOf(exercise) : [])

  // Anfeuer-Moment
  let seen = untrack(() => cheers(elapsed(live, Date.now())))
  let cheer = $state<{ n: number; text: string; tier: Tier; key: number } | null>(null)
  let hide: ReturnType<typeof setTimeout> | undefined
  $effect(() => {
    const n = cheers(ms)
    if (n <= seen) return
    seen = n
    untrack(() => showCheer(n))
  })
  function showCheer(n: number) {
    cheer = { n, text: TB.cheers[cheerIndex(n, TB.cheers.length, l.started / 1000)], tier: tier(n), key: Date.now() }
    if (!einstellungen.settings?.beep_off) chime()
    clearTimeout(hide)
    hide = setTimeout(() => (cheer = null), 7000)
  }

  // Abschluss
  let finish = $state<{ minutes: number | null; intensity: Intensity; km: number | null; watts: number | null } | null>(null)
  let error = $state('')

  function set(next: Live) {
    l = next
    now = Date.now()
    writeLive($state.snapshot(l) as Live)
    onchange(l)
  }
  function toggle() {
    set(l.pausedAt ? resumeLive(l, Date.now()) : pauseLive(l, Date.now()))
  }
  function stop() {
    if (!l.pausedAt) set(pauseLive(l, Date.now()))
    cheer = null
    void keepAwake(false)
    finish = { minutes: liveMinutes(elapsed(l, Date.now())), intensity: (exercise && defaultIntensity(exercise)) || 'moderate', km: null, watts: null }
  }
  function back() {
    finish = null
    error = ''
    set(resumeLive(l, Date.now()))
    void keepAwake(true)
  }
  function discard() {
    if (!window.confirm(TB.confirmDiscard)) return
    writeLive(null)
    onchange(null)
    onclose()
  }

  async function save(ev: SubmitEvent) {
    ev.preventDefault()
    error = ''
    const f = finish!
    const act = exercise ? activity(exercise.levels[f.intensity]) : null
    if (!exercise || !act) return
    if (!f.minutes || !Number.isInteger(f.minutes) || f.minutes < 1 || f.minutes > 1440) return void (error = TB.errMinutes)
    const meters = kmToMeters(f.km)
    const watts = f.watts ?? 0
    if (meters === null || !Number.isInteger(watts) || watts < 0 || watts > 2000) return void (error = TB.errExtras)
    await saveEntry({
      date: localDate(new Date(l.started)),
      exercise: exercise.id,
      name: exercise.name.slice(0, 80),
      measure: exercise.measure,
      intensity: f.intensity,
      code: act.code,
      met: act.met,
      minutes: f.minutes,
      distance_m: meters,
      watts,
    })
    writeLive(null)
    onchange(null)
    onclose()
  }

  // Ringe: innen beginnt es (Radius 70), je Ring 14 nach außen
  const R0 = 70
  const STEP = 14
  const COLORS = ['var(--green)', 'var(--teal)', 'var(--sky)', 'var(--mauve)', 'var(--pink)', 'var(--yellow)']
  const circ = (i: number) => 2 * Math.PI * (R0 + i * STEP)
  const PARTICLES = Array.from({ length: 18 }, (_, i) => i)

  const visible = () => {
    if (document.visibilityState === 'visible') {
      lockLost()
      if (!finish && !l.pausedAt) void keepAwake(true)
    }
  }
  let tick: ReturnType<typeof setInterval>
  onMount(() => {
    if (!l.pausedAt) void keepAwake(true)
    tick = setInterval(() => (now = Date.now()), 250)
    document.addEventListener('visibilitychange', visible)
  })
  onDestroy(() => {
    clearInterval(tick)
    clearTimeout(hide)
    document.removeEventListener('visibilitychange', visible)
    void keepAwake(false)
  })
</script>

<Sheet title={TB.liveSheet(l.name)} {onclose}>
  {#if finish}
    <form class="stack" onsubmit={save} novalidate>
      <h3>{TB.finishTitle}</h3>
      <p class="small muted">{TB.finishHint}</p>
      <label class="field"><span>{TB.minutes}</span><input type="number" inputmode="numeric" min="1" max="1440" bind:value={finish.minutes} /></label>
      {#if levels.length}
        <fieldset class="group">
          <legend>{TB.intensityQuestion}</legend>
          <div class="chips">
            {#each levels as i (i)}
              <button type="button" class="chip" aria-pressed={finish.intensity === i} onclick={() => (finish!.intensity = i)}>{TB.intensity[i]}</button>
            {/each}
          </div>
        </fieldset>
      {/if}
      <div class="row">
        <label class="field grow"><span>{TB.distance}</span><input type="number" inputmode="decimal" min="0" max="1000" step="0.01" bind:value={finish.km} /></label>
        <label class="field grow"><span>{TB.watts}</span><input type="number" inputmode="numeric" min="0" max="2000" bind:value={finish.watts} /></label>
      </div>
      <p class="small muted">{TB.extrasHint}</p>
      {#if error}<p class="banner error" role="alert">{error}</p>{/if}
      <button class="btn big" type="submit">{TB.finishSave}</button>
      <div class="row">
        <button class="btn secondary grow" type="button" onclick={back}>{TB.resume}</button>
        <button class="btn secondary grow" type="button" onclick={discard}>{TB.discard}</button>
      </div>
    </form>
  {:else}
    <div class="stack center">
      <div class="dial" class:paused={!!l.pausedAt}>
        <svg viewBox="0 0 300 300" aria-hidden="true">
          {#each RINGS as _, i (i)}
            {#if i < shown}
              <g class="ring" class:full={fill[i] >= 1} style:--c={COLORS[i]}>
                <circle class="track" cx="150" cy="150" r={R0 + i * STEP} />
                <circle
                  class="bar"
                  cx="150"
                  cy="150"
                  r={R0 + i * STEP}
                  stroke-dasharray={circ(i)}
                  stroke-dashoffset={circ(i) * (1 - fill[i])}
                  transform="rotate(-90 150 150)"
                />
              </g>
            {/if}
          {/each}
        </svg>
        <p class="time" data-testid="live-time" aria-live="off" class:long={ms >= 3_600_000}>{clock(ms)}</p>
        {#if cheer}
          {#key cheer.key}
            <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
            <div class="loot {cheer.tier}" data-testid="cheer" onclick={() => (cheer = null)}>
              <div class="burst" aria-hidden="true"></div>
              <div class="sparks" aria-hidden="true">
                {#each PARTICLES as p (p)}<i style:--a="{p * 20}deg" style:--d="{(p % 3) * 40}ms"></i>{/each}
              </div>
              <div class="reward" role="status">
                <span class="tier">{TB.cheerTier[cheer.tier]}</span>
                <strong class="mins">{TB.cheerMinutes(cheer.n * 5)}</strong>
                <span class="text" data-testid="cheer-text">{cheer.text}</span>
                <button class="btn secondary" type="button" onclick={() => (cheer = null)}>{TB.cheerClose}</button>
              </div>
            </div>
          {/key}
        {/if}
      </div>
      <p class="small muted" data-testid="live-rings">{TB.liveRings(full, RINGS.length)} · {TB.liveNext(nextRing(ms))}</p>
      {#if l.pausedAt}<p class="small" role="status">{TB.paused}</p>{/if}
      <div class="row">
        <button class="btn big secondary grow" type="button" onclick={toggle}>{l.pausedAt ? TB.resume : TB.pause}</button>
        <button class="btn big grow" type="button" onclick={stop}>{TB.stop}</button>
      </div>
    </div>

  {/if}
</Sheet>

<style>
  h3 { margin: 0; font-size: var(--fs-lg); }
  p { margin: 0; }
  .group { border: 0; padding: 0; margin: 0; }
  .group legend { padding: 0; margin-bottom: 8px; font-weight: 600; }
  .row { display: flex; gap: 12px; align-items: flex-end; }

  .dial { position: relative; width: min(300px, 80vw); aspect-ratio: 1; margin: 0 auto; }
  .dial svg { width: 100%; height: 100%; overflow: visible; }
  .ring { animation: grow .6s cubic-bezier(.2, 1.4, .4, 1) both; transform-origin: 150px 150px; }
  .track { fill: none; stroke: var(--fill-strong); stroke-width: 10; }
  .bar { fill: none; stroke: var(--c); stroke-width: 10; stroke-linecap: round; transition: stroke-dashoffset .3s linear; }
  .ring.full .bar { filter: drop-shadow(0 0 6px var(--c)); }
  .time {
    position: absolute; inset: 0; display: grid; place-items: center;
    font-size: var(--fs-2xl); font-weight: 800; font-variant-numeric: tabular-nums; color: var(--fg);
  }
  .time.long { font-size: var(--fs-xl); }
  .paused .time { color: var(--fg-muted); animation: blink 1.2s steps(2) infinite; }

  /* Anfeuer-Moment wie eine Kiste, die aufgeht */
  .loot {
    position: absolute; inset: -12px; display: grid; place-items: center; z-index: 5;
    background: radial-gradient(circle, rgb(0 0 0 / .85) 45%, transparent 72%); --c: var(--green);
    animation: fade .25s ease-out both;
  }
  .loot.epic { --c: var(--mauve); }
  .loot.legendary { --c: var(--yellow); }
  .burst {
    position: absolute; width: 220px; height: 220px; border-radius: 50%;
    background: radial-gradient(circle, var(--c) 0%, transparent 65%);
    animation: burst 1.4s ease-out .45s both;
  }
  .sparks { position: absolute; width: 0; height: 0; }
  .sparks i {
    position: absolute; width: 8px; height: 8px; margin: -4px; border-radius: 2px; background: var(--c);
    animation: spark 1.1s ease-out calc(.5s + var(--d)) both;
  }
  .reward {
    position: relative; display: grid; gap: 8px; justify-items: center; text-align: center;
    width: min(260px, 86%); box-sizing: border-box; padding: 22px 20px 16px; border-radius: var(--radius-lg);
    background: var(--surface-solid); border: 2px solid var(--c);
    box-shadow: 0 0 32px color-mix(in srgb, var(--c) 55%, transparent);
    animation: shake .45s ease-in-out both, reveal .5s cubic-bezier(.2, 1.5, .4, 1) .45s both;
  }
  .tier { font-size: var(--fs-xs); font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--c); }
  .mins { font-size: var(--fs-xl); line-height: 1.1; }
  .text { font-size: var(--fs-lg); }

  @keyframes grow { from { transform: scale(.6); opacity: 0; } }
  @keyframes blink { 50% { opacity: .5; } }
  @keyframes fade { from { opacity: 0; } }
  @keyframes shake {
    0% { transform: scale(.5) rotate(0); }
    20% { transform: scale(.55) rotate(-8deg); }
    40% { transform: scale(.55) rotate(8deg); }
    60% { transform: scale(.58) rotate(-6deg); }
    80% { transform: scale(.6) rotate(6deg); }
    100% { transform: scale(.6) rotate(0); }
  }
  @keyframes reveal { from { transform: scale(.6); } to { transform: scale(1); } }
  @keyframes burst { 0% { transform: scale(.2); opacity: 1; } 100% { transform: scale(2.4); opacity: 0; } }
  @keyframes spark {
    0% { transform: rotate(var(--a)) translateX(0) scale(1); opacity: 1; }
    100% { transform: rotate(var(--a)) translateX(150px) scale(.3); opacity: 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    .ring, .loot, .reward, .burst, .sparks i, .paused .time { animation: none; }
    .burst, .sparks { display: none; }
  }
</style>
