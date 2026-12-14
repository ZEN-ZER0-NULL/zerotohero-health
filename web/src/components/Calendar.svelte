<script lang="ts">
  // Kalender des Kerns: Monat mit Markierungen aus den Kennzahlen der genutzten Module, Urlaub,
  // Tagesdetails und Wochenbericht der Woche des gewählten Tages. Ohne Netz: Stand auf dem Gerät.
  import { active } from '../lib/modules.svelte'
  import { metricLabel, streakDefs } from '../lib/registry'
  import { coreMetrics, loadCoreMetrics } from '../lib/coremetrics.svelte'
  import { vacations, loadVacations, allVacationDays, afterSync as vacationsAfterSync } from '../lib/vacations.svelte'
  import { syncState } from '../lib/sync.svelte'
  import { localDate, parseDate, shortDate, weekStart } from '../lib/dates'
  import { monthGrid } from '../lib/report'
  import { openModule } from '../lib/nav.svelte'
  import { T } from '../lib/texte'
  import WeekReport from './WeekReport.svelte'

  const today = localDate()
  let year = $state(parseDate(today).getFullYear())
  let month = $state(parseDate(today).getMonth() + 1)
  let selected = $state(today)

  $effect(() => {
    void loadCoreMetrics(false).then(() => loadCoreMetrics(true))
    void loadVacations()
  })
  $effect(() => {
    if (!syncState.syncing) {
      void loadCoreMetrics(false)
      void vacationsAfterSync()
    }
  })

  const mods = $derived(active().mods)
  // Markierung je Modul: Tage mit Wert der Streak-Kennzahl, sonst der ersten gelieferten Kennzahl
  const markers = $derived(
    mods
      .map((m) => {
        const key = streakDefs([m])[0]?.streak.key ?? m.provides[0]?.key
        const label = metricLabel(mods, key)?.label ?? m.name
        return key ? { module: m.id, name: m.name, accent: m.accent, label, days: new Set((coreMetrics.points[key] ?? []).map((p) => p.date)) } : null
      })
      .filter((x) => x !== null),
  )
  const weightDays = $derived(new Set((coreMetrics.points['core.gewicht_kg'] ?? []).map((p) => p.date)))
  const vac = $derived((void vacations.list, allVacationDays()))
  const grid = $derived(monthGrid(year, month))

  const dayValues = $derived(
    Object.entries(coreMetrics.points)
      .map(([key, pts]) => ({ key, point: pts.find((p) => p.date === selected) }))
      .filter((x) => x.point)
      .map(({ key, point }) => {
        const def = metricLabel(mods, key)
        return { key, label: def?.label ?? key, text: `${point!.value.toLocaleString('de-DE', { maximumFractionDigits: 1 })} ${def?.unit ?? ''}`.trim() }
      }),
  )

  function shift(by: number) {
    const m = month - 1 + by
    year += Math.floor(m / 12)
    month = ((m % 12) + 12) % 12 + 1
  }
</script>

<h1>{T.calendarTitle}</h1>

<section class="card stack" aria-label={T.calendarTitle}>
  <div class="row">
    <button class="btn icon secondary" type="button" aria-label={T.monthPrev} onclick={() => shift(-1)}>‹</button>
    <h2 class="grow center" data-testid="calendar-month">{T.months[month - 1]} {year}</h2>
    <button class="btn icon secondary" type="button" aria-label={T.monthNext} onclick={() => shift(1)}>›</button>
  </div>
  <table class="month">
    <thead><tr>{#each T.weekdays as w (w)}<th scope="col">{w}</th>{/each}</tr></thead>
    <tbody>
      {#each grid as week, wi (wi)}
        <tr>
          {#each week as d, di (di)}
            <td>
              {#if d}
                <button
                  type="button"
                  class="day"
                  class:today={d === today}
                  class:vacation={vac.has(d)}
                  aria-pressed={selected === d}
                  aria-label={shortDate(d)}
                  data-testid={`day-${d}`}
                  onclick={() => (selected = d)}
                >
                  <span class="num">{parseDate(d).getDate()}</span>
                  <span class="dots" aria-hidden="true">
                    {#each markers as m (m.module)}{#if m.days.has(d)}<i style={`background: var(--${m.accent})`}></i>{/if}{/each}
                    {#if weightDays.has(d)}<i class="w"></i>{/if}
                  </span>
                </button>
              {/if}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
  <ul class="legend small muted">
    {#each markers as m (m.module)}<li><i style={`background: var(--${m.accent})`}></i>{m.label}</li>{/each}
    <li><i class="w"></i>{T.legendWeight}</li>
    <li><i class="v"></i>{T.legendVacation}</li>
  </ul>
</section>

<section class="card stack" aria-label={T.dayTitle(shortDate(selected))} data-testid="calendar-day">
  <h2>{T.dayTitle(shortDate(selected))}</h2>
  {#if vac.has(selected)}<p class="small muted">{T.dayVacation}</p>{/if}
  {#if dayValues.length}
    <dl>
      {#each dayValues as v (v.key)}<div class="row between"><dt>{v.label}</dt><dd>{v.text}</dd></div>{/each}
    </dl>
  {:else}
    <p class="muted">{T.dayEmpty}</p>
  {/if}
  {#each mods.filter((m) => m.menu) as m (m.id)}
    <button class="btn secondary" type="button" onclick={() => openModule(m.id, selected)}>{T.openModule(m.name)}</button>
  {/each}
</section>

<section class="card stack" aria-label={T.reportTitle}>
  <h2>{T.reportTitle}</h2>
  <WeekReport start={weekStart(selected)} />
</section>

<style>
  .month { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th { font-size: .8rem; color: var(--subtext0); font-weight: 500; padding-bottom: 4px; }
  td { padding: 2px; }
  .day { width: 100%; min-height: 44px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; border: 0; border-radius: 10px; background: none; color: var(--text); font: inherit; cursor: pointer; }
  .day[aria-pressed='true'] { background: var(--surface0); }
  .day.today .num { color: var(--mauve); font-weight: 700; }
  .day.vacation { background: color-mix(in srgb, var(--sky) 14%, transparent); }
  .dots { display: flex; gap: 2px; min-height: 6px; }
  i { display: inline-block; width: 6px; height: 6px; border-radius: 50%; }
  i.w { background: var(--subtext0); }
  i.v { background: color-mix(in srgb, var(--sky) 60%, transparent); }
  .legend { display: flex; flex-wrap: wrap; gap: 6px 14px; list-style: none; margin: 0; padding: 0; }
  .legend li { display: flex; gap: 6px; align-items: center; }
  .between { justify-content: space-between; }
  dl { margin: 0; }
  dd { margin: 0; font-variant-numeric: tabular-nums; }
  h1, h2, p { margin: 0; }
</style>
