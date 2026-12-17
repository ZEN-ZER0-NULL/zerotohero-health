<script lang="ts">
  // Fasten-Timer (optional). Läuft über Mitternacht weiter, Zeiten in Ortszeit (Regel 12).
  import { onMount } from 'svelte'
  import { TE } from './texte'
  import { clock, DEFAULT_FAST_HOURS, duration, FAST_PLANS, fastStatus } from './wasser'
  import { drinks, removeFast, runningFast, startFast, stopFast } from './wasser.svelte'
  import { saveSettings, ziel } from './ziel.svelte'
  import { getProfile } from '../../web/src/lib/profile.svelte'
  import { shortDate } from '../../web/src/lib/dates'

  let now = $state(Date.now())
  onMount(() => {
    const t = setInterval(() => (now = Date.now()), 30_000)
    return () => clearInterval(t)
  })

  const hours = $derived(ziel.settings?.fast_hours || DEFAULT_FAST_HOURS)
  const current = $derived(runningFast())
  const status = $derived(current ? fastStatus(current, now) : null)
  const past = $derived(drinks.fasts.filter((f) => f.end).slice(0, 5))
  const caution = $derived.by(() => {
    const s = getProfile('ernaehrung')?.safety || {}
    return !!(s.pregnant || s.breastfeeding || s.eating_disorder || s.diabetes)
  })

  async function start() {
    now = Date.now()
    await startFast(hours, now)
  }
  async function stop() {
    now = Date.now()
    if (current) await stopFast(current, now)
  }
</script>

<section class="card stack" aria-label={TE.fastTitle}>
  <h2>{TE.fastTitle}</h2>
  <p class="small muted">{TE.fastIntro}</p>
  {#if caution}<p class="banner warn" role="note">{TE.fastNoDiet}</p>{/if}
  {#if current && status}
    <p class="big" data-testid="fast-status">{TE.fastRunning(duration(status.elapsedMs), current.goal_hours)}</p>
    <div class="track" role="progressbar" aria-label={TE.fastTitle} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(status.progress * 100)}>
      <div class="fill" style:width="{status.progress * 100}%"></div>
    </div>
    <p class="small">{status.reached ? TE.fastReached : TE.fastGoalAt(clock(status.goalAt, now))}</p>
    <button class="btn big secondary" type="button" onclick={stop}>{TE.fastStop}</button>
  {:else}
    <fieldset class="group">
      <legend>{TE.fastPlan}</legend>
      <div class="chips">
        {#each FAST_PLANS as h (h)}
          <button type="button" class="chip" aria-pressed={hours === h} onclick={() => saveSettings({ fast_hours: h })}>{TE.fastPlanOption(h)}</button>
        {/each}
      </div>
    </fieldset>
    <button class="btn big" type="button" onclick={start}>{TE.fastStart}</button>
  {/if}
  {#if past.length}
    <h3>{TE.fastLast}</h3>
    <ul class="list">
      {#each past as f (f.id)}
        <li class="row">
          <span class="grow">{TE.fastEntry(shortDate(f.date), duration(f.end - f.start))}</span>
          <button class="btn icon secondary" type="button" aria-label={TE.fastDelete(shortDate(f.date))} onclick={() => removeFast(f)}>✕</button>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .big { font-size: 1.4rem; font-variant-numeric: tabular-nums; margin: 0; }
  .track { height: 10px; border-radius: var(--radius-bar); background: var(--fill); overflow: hidden; }
  .fill { height: 100%; border-radius: var(--radius-bar); background: var(--c-ernaehrung); }
  .group { border: 0; padding: 0; margin: 0; }
  .group legend { padding: 0; margin-bottom: 8px; font-weight: 600; }
  h3 { margin: 0; font-size: 1rem; }
  p { margin: 0; }
  .list li { padding: 6px 0; }
</style>
