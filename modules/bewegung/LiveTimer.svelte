<script lang="ts">
  // Live-Stoppuhr: läuft offen, so lange man will (Entscheidung 46). Ringe füllen sich bei 5, 10, 15,
  // 25, 40 und 60 min; ist einer voll, kommt der nächste dazu. Alle 5 min ein Anfeuer-Moment im Stil
  // eines Spielautomaten: Vorfreude kurz davor, Lichter, Glitzern, hochzählende Zahl, ein Balken,
  // der sich füllt, Münzen bei Etappen, rein optisch, ohne Zufall, Einsatz oder Gewinn.
  // Am Ende Minuten, Stufe und optional Strecke und Watt, dann ein Eintrag über die Warteschlange.
  import { onDestroy, onMount, untrack } from 'svelte'
  import { T } from '../../web/src/lib/texte'
  import { localDate } from '../../web/src/lib/dates'
  import { activity, defaultIntensity, intensitiesOf, type Intensity } from './katalog'
  import { allExercises } from './uebungen.svelte'
  import { saveEntry } from './training.svelte'
  import { kmToMeters } from './training'
  import { CHEER_MS, RINGS, cheerIndex, cheers, withBonus, clock, elapsed, liveMinutes, nextRing, pauseLive, resumeLive, ringFill, skipWarmup, tier, warmupLeft, WARMUP_MS, type Live, type Tier } from './stoppuhr'
  import { writeLive } from './live.svelte'
  import { einstellungen } from './einstellungen.svelte'
  import { beep, chime, keepAwake, lockLost } from './signal'
  import { TB } from './texte'

  let { live, onchange, onclose }: { live: Live; onchange: (l: Live | null) => void; onclose: () => void } = $props()

  let l = $state<Live>(untrack(() => live))
  let now = $state(Date.now())
  const ms = $derived(elapsed(l, now))
  // Warm-up: Countdown, die Ringe bauen sich nacheinander auf
  const warm = $derived(warmupLeft(l, now))
  const warmSec = $derived(Math.ceil(warm / 1000))
  const built = $derived(Math.min(RINGS.length, Math.floor(((WARMUP_MS - warm) / WARMUP_MS) * (RINGS.length + 1))))
  let lastSec = untrack(() => Math.ceil(warmupLeft(live, Date.now()) / 1000))
  $effect(() => {
    const sec = warmSec
    if (sec === lastSec) return
    lastSec = sec
    if (einstellungen.settings?.beep_off) return
    if (sec === 0) untrack(() => chime('rare'))
    else if (sec <= 3) beep()
  })
  function goNow() {
    set(skipWarmup(l, Date.now()))
  }
  function cancel() {
    writeLive(null)
    onchange(null)
    onclose()
  }
  const fill = $derived(ringFill(ms))
  // sichtbar: volle Ringe und der, der sich gerade füllt
  const shown = $derived(Math.max(1, fill.filter((f) => f > 0).length))
  const full = $derived(fill.filter((f) => f >= 1).length)

  // eigene Übungen kommen nach dem Neuladen eventuell erst später aus der Ablage
  const exercise = $derived(allExercises().find((e) => e.id === l.exercise) ?? null)
  const levels = $derived(exercise ? intensitiesOf(exercise) : [])

  // Anfeuer-Moment
  let seen = untrack(() => cheers(elapsed(live, Date.now())))
  let cheer = $state<{ n: number; text: string; tier: Tier; key: number; from: number; to: number; stage: number } | null>(null)
  // Zahl zählt hoch bis zu den erreichten Minuten
  let count = $state(0)
  let counter: ReturnType<typeof setInterval> | undefined
  let hide: ReturnType<typeof setTimeout> | undefined
  $effect(() => {
    const n = cheers(ms)
    if (n <= seen) return
    seen = n
    untrack(() => showCheer(n))
  })
  function showCheer(n: number) {
    // Balken: Anteil der Stunde, von den Minuten davor bis jetzt (füllt sich sichtbar)
    const min = n * 5
    const stage = RINGS.filter((m) => m <= min).length
    cheer = { n, text: TB.cheers[cheerIndex(n, TB.cheers.length, l.started / 1000)], tier: withBonus(tier(n), Math.random()), key: Date.now(), from: Math.min(1, (min - 5) / 60), to: Math.min(1, min / 60), stage }
    count = Math.max(0, min - 5)
    clearInterval(counter)
    counter = setInterval(() => {
      count = Math.min(min, count + 1)
      if (count >= min) clearInterval(counter)
    }, 120)
    if (!einstellungen.settings?.beep_off) chime(cheer.tier === 'bonus' ? 'epic' : cheer.tier)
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
  const BULBS = Array.from({ length: 9 }, (_, i) => i)
  const COINS = Array.from({ length: 16 }, (_, i) => i)
  const GLITTER = Array.from({ length: 14 }, (_, i) => i)

  const visible = () => {
    if (document.visibilityState === 'visible') {
      lockLost()
      if (!finish && !l.pausedAt) void keepAwake(true)
    }
  }
  let tick: ReturnType<typeof setInterval>
  // Vollbild anfragen; ohne Klick davor (z. B. nach dem Neuladen) lehnt der Browser ab, dann bleibt die Fläche
  async function fullscreen(on: boolean) {
    try {
      if (on && !document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })
      if (!on && document.fullscreenElement) await document.exitFullscreen()
    } catch {
      // Vollbild ist nur eine Hilfe
    }
  }
  onMount(() => {
    void fullscreen(true)
    if (!l.pausedAt) void keepAwake(true)
    tick = setInterval(() => (now = Date.now()), 250)
    document.addEventListener('visibilitychange', visible)
  })
  onDestroy(() => {
    clearInterval(tick)
    clearTimeout(hide)
    clearInterval(counter)
    document.removeEventListener('visibilitychange', visible)
    void keepAwake(false)
    void fullscreen(false)
  })
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onclose()} />

<!-- Vollbild beim Tracken: eigene Fläche statt Sheet, dazu die Fullscreen API, wo der Browser sie erlaubt -->
<div class="full" role="dialog" aria-modal="true" aria-label={TB.liveSheet(l.name)}>
  <header>
    <h2>{TB.liveSheet(l.name)}</h2>
    <button class="btn icon secondary" type="button" onclick={onclose} aria-label={T.sheetClose}>✕</button>
  </header>
  <div class="body">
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
  {:else if warm > 0}
    <div class="stack center" data-testid="warmup">
      <div class="dial">
        <svg viewBox="0 0 300 300" aria-hidden="true">
          {#each RINGS as _, i (i)}
            {#if i < built}
              <g class="ring" style:--c={COLORS[i]}>
                <circle class="track build" cx="150" cy="150" r={R0 + i * STEP} />
              </g>
            {/if}
          {/each}
        </svg>
        {#key warmSec}<p class="time warm" data-testid="warmup-count">{warmSec}</p>{/key}
      </div>
      <h3>{TB.warmupTitle}</h3>
      <p class="small muted">{TB.warmupHint}</p>
      <div class="row">
        <button class="btn big secondary grow" type="button" onclick={cancel}>{TB.warmupCancel}</button>
        <button class="btn big grow" type="button" onclick={goNow}>{TB.warmupSkip}</button>
      </div>
    </div>
  {:else}
    <div class="stack center">
      <div class="dial" class:paused={!!l.pausedAt} class:near={!l.pausedAt && ms % CHEER_MS > CHEER_MS - 30_000}>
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
                <div class="bulbs" aria-hidden="true">{#each BULBS as b (b)}<i></i>{/each}</div>
                <span class="tier">{TB.cheerTier[cheer.tier]}</span>
                <span class="sr-only">{TB.cheerMinutes(cheer.n * 5)}</span>
                <strong class="count" aria-hidden="true">{count}<small>{TB.minUnit}</small></strong>
                <div class="meter" aria-hidden="true"><i style:--from={cheer.from} style:--to={cheer.to}></i></div>
                <span class="small muted" aria-hidden="true">{TB.cheerMeter(cheer.stage, RINGS.length)}</span>
                <span class="text" data-testid="cheer-text">{cheer.text}</span>
                <button class="btn secondary" type="button" onclick={() => (cheer = null)}>{TB.cheerClose}</button>
                <div class="bulbs" aria-hidden="true">{#each BULBS as b (b)}<i></i>{/each}</div>
              </div>
              <div class="glitter" aria-hidden="true">{#each GLITTER as g (g)}<i style:--x="{(g * 53) % 100}%" style:--y="{(g * 29) % 100}%" style:--d="{(g % 7) * 180}ms"></i>{/each}</div>
              {#if cheer.tier !== 'rare'}
                <div class="coins" aria-hidden="true">{#each COINS as c (c)}<i style:--x="{(c * 37) % 100}%" style:--d="{(c % 5) * 120}ms"></i>{/each}</div>
              {/if}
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
  </div>
</div>

<style>
  h3 { margin: 0; font-size: var(--fs-lg); }
  p { margin: 0; }
  .group { border: 0; padding: 0; margin: 0; }
  .group legend { padding: 0; margin-bottom: 8px; font-weight: 600; }
  .row { display: flex; gap: 12px; align-items: flex-end; }

  .full {
    position: fixed; inset: 0; z-index: 30; display: flex; flex-direction: column; overflow: auto; background: var(--bg);
    padding: calc(16px + env(safe-area-inset-top)) 18px calc(20px + env(safe-area-inset-bottom));
  }
  .full header { display: flex; align-items: center; gap: 10px; width: 100%; max-width: 640px; margin: 0 auto 8px; }
  .full header h2 { flex: 1; margin: 0; }
  .body { flex: 1; display: flex; flex-direction: column; justify-content: center; width: 100%; max-width: 640px; margin: 0 auto; }
  .body > .stack { flex: 1; display: flex; flex-direction: column; justify-content: space-between; }
  .dial { position: relative; width: min(440px, 88vw, 56dvh); aspect-ratio: 1; margin: auto; }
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
  .time.warm { font-size: var(--fs-hero); color: var(--green); animation: pop .9s ease-out both; }
  .track.build { stroke: color-mix(in srgb, var(--c) 35%, var(--fill-strong)); }
  .paused .time { color: var(--fg-muted); animation: blink 1.2s steps(2) infinite; }

  /* Anfeuer-Moment wie eine Kiste, die aufgeht */
  .loot {
    position: absolute; inset: -12px; display: grid; place-items: center; z-index: 5;
    background: radial-gradient(circle, rgb(0 0 0 / .85) 45%, transparent 72%); --c: var(--green);
    animation: fade .25s ease-out both;
  }
  .loot.bonus { --c: var(--pink); }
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
    width: min(270px, 90%); box-sizing: border-box; padding: 12px 16px; border-radius: var(--radius-lg);
    background: var(--surface-solid); border: 3px solid var(--c);
    box-shadow: 0 0 32px color-mix(in srgb, var(--c) 55%, transparent), inset 0 0 18px color-mix(in srgb, var(--c) 25%, transparent);
    animation: shake .45s ease-in-out both, reveal .5s cubic-bezier(.2, 1.5, .4, 1) .45s both;
  }
  .tier { font-size: var(--fs-sm); font-weight: 900; letter-spacing: .1em; text-transform: uppercase; color: var(--c); animation: flash .5s steps(2) 1.6s 4; }
  .text { font-size: var(--fs-base); animation: fade .4s ease-out 1.7s both; }
  .bulbs { display: flex; justify-content: space-between; width: 100%; }
  .bulbs i { width: 8px; height: 8px; border-radius: 50%; background: var(--c); box-shadow: 0 0 6px var(--c); animation: bulb .6s steps(2) infinite; }
  .bulbs i:nth-child(odd) { animation-delay: .3s; }
  .count { font-size: var(--fs-hero); line-height: 1; font-weight: 900; font-variant-numeric: tabular-nums; background: linear-gradient(100deg, var(--fg) 30%, var(--c) 50%, var(--fg) 70%) 0 0 / 250% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: shimmer 1.6s linear .6s infinite; }
  .count small { font-size: var(--fs-base); margin-left: 4px; }
  .meter { width: 100%; height: 10px; border-radius: var(--radius-bar); background: var(--fill-strong); overflow: hidden; }
  .meter i { display: block; height: 100%; width: calc(var(--to) * 100%); border-radius: inherit; background: linear-gradient(90deg, var(--c), var(--yellow)); box-shadow: 0 0 10px var(--c); animation: meter 1.2s cubic-bezier(.3, 1.3, .5, 1) .8s both; }
  .glitter { position: absolute; inset: 0; pointer-events: none; }
  .glitter i { position: absolute; left: var(--x); top: var(--y); width: 10px; height: 10px; background: var(--fg); clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%); animation: twinkle 1.4s ease-in-out calc(.6s + var(--d)) infinite both; }
  .near .bar { animation: near .8s ease-in-out infinite; }
  .coins { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
  .coins i {
    position: absolute; top: -20px; left: var(--x); width: 14px; height: 14px; border-radius: 50%;
    background: var(--yellow); box-shadow: inset -2px -2px 0 rgb(0 0 0 / .25); animation: coin 1.6s ease-in calc(1.6s + var(--d)) both;
  }
  @keyframes pop { 0% { transform: scale(1.6); opacity: 0; } 25% { transform: scale(1); opacity: 1; } 100% { transform: scale(.9); opacity: .6; } }
  @keyframes shimmer { from { background-position: 100% 0; } to { background-position: -150% 0; } }
  @keyframes meter { from { width: calc(var(--from) * 100%); } }
  @keyframes twinkle { 0%, 100% { transform: scale(0) rotate(0); opacity: 0; } 50% { transform: scale(1.2) rotate(45deg); opacity: 1; } }
  @keyframes near { 50% { filter: drop-shadow(0 0 12px var(--c)) brightness(1.4); } }
  @keyframes bulb { 50% { opacity: .25; } }
  @keyframes flash { 50% { opacity: .2; } }
  @keyframes coin { 0% { transform: translateY(0) rotate(0); opacity: 1; } 100% { transform: translateY(360px) rotate(540deg); opacity: 0; } }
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
    .time.warm, .ring, .loot, .reward, .burst, .sparks i, .paused .time, .tier, .text, .bulbs i, .count, .meter i, .glitter i, .near .bar, .coins i { animation: none; }
    .burst, .sparks, .coins, .glitter { display: none; }
    .count { color: var(--fg); background: none; }
  }
</style>
