<script lang="ts">
  // Streaks der genutzten Module unter „Heute“ (Plan, „Streaks und Motivation“; Entscheidung 37).
  // Gerechnet aus Kennzahlen; Urlaubstage sind neutral. Eine gerissene Streak zeigt einen ruhigen Satz.
  import { active } from '../lib/modules.svelte'
  import { streakDefs } from '../lib/registry'
  import { readCoreMetric, type MetricPoint } from '../lib/metrics.svelte'
  import { dayStreak, weekStreak, type StreakResult } from '../lib/streaks'
  import { vacations, loadVacations, allVacationDays, afterSync as vacationsAfterSync } from '../lib/vacations.svelte'
  import { syncState } from '../lib/sync.svelte'
  import { localDate } from '../lib/dates'
  import { T } from '../lib/texte'

  const defs = $derived(streakDefs(active().mods))
  let points = $state<Record<string, MetricPoint[]>>({})

  async function load(refresh: boolean) {
    const keys = new Set(defs.flatMap((d) => (d.streak.period === 'week' ? [d.streak.key, d.streak.goalKey] : [d.streak.key])))
    const out: Record<string, MetricPoint[]> = {}
    for (const k of keys) out[k] = await readCoreMetric(k, { refresh })
    points = out
  }

  $effect(() => {
    void defs
    void load(false).then(() => load(true))
    void loadVacations()
  })
  $effect(() => {
    if (!syncState.syncing) {
      void load(false)
      void vacationsAfterSync()
    }
  })

  const today = localDate()
  const onVacation = $derived(vacations.list.some((v) => v.from <= today && today <= v.to))

  type Row = { module: string; id: string; accent: string; label: string; result: StreakResult; week: boolean; noGoal: boolean; joker: boolean }
  const rows = $derived.by((): Row[] => {
    const vac = (void vacations.list, allVacationDays())
    return defs.map(({ module, accent, streak }) => {
      const id = streak.id ? `${module}-${streak.id}` : module
      const days = new Set((points[streak.key] ?? []).map((p) => p.date))
      if (streak.period === 'day') return { module, id, accent, label: streak.label, result: dayStreak(days, vac, today), week: false, noGoal: false, joker: false }
      const goals = points[streak.goalKey] ?? []
      const r = weekStreak(days, goals, vac, today, streak.joker)
      const lastDone = [...r.weeks].reverse().find((w) => w.state !== 'open' && w.state !== 'neutral')
      return { module, id, accent, label: streak.label, result: r, week: true, noGoal: goals.length === 0, joker: lastDone?.state === 'joker' }
    })
  })
  const amount = (n: number, week: boolean) => (week ? T.streakWeeks(n) : T.streakDays(n))
</script>

{#if rows.length}
  <section class="card stack" aria-label={T.streaksTitle}>
    <h2>{T.streaksTitle}</h2>
    {#if onVacation}<p class="small muted" data-testid="streak-vacation">{T.streakVacation}</p>{/if}
    <ul class="list">
      {#each rows as r (r.id)}
        <li class="row line" data-testid={`streak-${r.id}`} style={`--accent: var(--${r.accent})`}>
          <span class="grow">
            <span class="title">{r.label}</span>
            {#if r.noGoal}
              <span class="small muted">{T.streakNoGoal}</span>
            {:else if r.result.current === 0 && r.result.broken}
              <span class="small muted">{r.week ? T.streakRestartWeek : T.streakRestart}</span>
            {:else if r.result.best > r.result.current}
              <span class="small muted">{T.streakBest(amount(r.result.best, r.week))}</span>
            {/if}
            {#if r.joker}<span class="small muted">{T.streakJoker}</span>{/if}
          </span>
          <span class="count" data-testid={`streak-${r.id}-current`}>{amount(r.result.current, r.week)}</span>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  .line { padding: 8px 0; border-bottom: 1px solid var(--line); min-height: 56px; }
  .line:last-child { border-bottom: 0; }
  .title { display: block; }
  .small { display: block; }
  .count { font-weight: 700; color: var(--accent); font-variant-numeric: tabular-nums; }
  ul { margin: 0; padding: 0; list-style: none; }
  h2, p { margin: 0; }
</style>
