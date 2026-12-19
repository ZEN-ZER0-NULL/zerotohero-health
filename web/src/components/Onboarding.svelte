<script lang="ts">
  // Einrichtung nach der ersten Anmeldung: Grunddaten, Gewicht, Aktivität, Ziel, Modulwahl,
  // Schritte der gewählten Module, Hinweis zum Installieren. Läuft auch offline (Warteschlange).
  import { onMount } from 'svelte'
  import { profile, saveProfile } from '../lib/profile.svelte'
  import { draftFrom, readDraft, type ProfileField } from '../lib/profile'
  import { offered, findComponent } from '../lib/modules.svelte'
  import { onboardingSteps, safetyKey, type OnboardingBody } from '../lib/registry'
  import { weights, loadWeights, saveWeight } from '../lib/weights.svelte'
  import { parseWeight } from '../lib/weights'
  import { T } from '../lib/texte'
  import ProfileFields from './ProfileFields.svelte'
  import SafetyQuestions from './SafetyQuestions.svelte'

  let { ondone }: { ondone?: () => void } = $props()

  let draft = $state(draftFrom(profile.current))
  let chosen = $state<string[]>([...(profile.current?.modules ?? [])])
  let safety = $state<Record<string, boolean>>({ ...(profile.current?.safety ?? {}) })
  let weightInput = $state('')
  let errors = $state<Record<string, string>>({})
  let index = $state(0)
  let busy = $state(false)
  // Prüf- und Speicherfunktion der Komponente im aktuellen Modul-Schritt
  let stepCheck: (() => boolean | Promise<boolean>) | null = null

  onMount(async () => {
    await loadWeights()
    const last = weights.list.at(-1)
    if (last && !weightInput) weightInput = String(last.weight_kg).replace('.', ',')
  })

  const mods = $derived(offered())
  const moduleSteps = $derived(onboardingSteps(mods.filter((m) => chosen.includes(m.id))))
  type Step = { kind: 'disclaimer' | 'basics' | 'body' | 'goal' | 'modules' | 'install' } | { kind: 'module'; n: number }
  // Haftungshinweis einmal vor dem ersten Eintrag (bei erneuter Einrichtung nicht noch einmal)
  const confirmed = !!profile.current?.disclaimer_at
  let disclaimerAt = profile.current?.disclaimer_at ?? 0
  const steps = $derived<Step[]>([
    ...(confirmed ? [] : [{ kind: 'disclaimer' as const }]),
    { kind: 'basics' },
    { kind: 'body' },
    { kind: 'goal' },
    { kind: 'modules' },
    ...moduleSteps.map((_, n) => ({ kind: 'module' as const, n })),
    { kind: 'install' },
  ])
  const step = $derived(steps[Math.min(index, steps.length - 1)])

  /** Angaben bisher, für Vorschauen in Modul-Schritten (z. B. Zieldatum) */
  function bodyFor(module: string): OnboardingBody {
    const { value } = readDraft(draft)
    const prefix = safetyKey(module, '')
    const own: Record<string, boolean> = {}
    for (const [k, v] of Object.entries(safety)) if (k.startsWith(prefix)) own[k.slice(prefix.length)] = v === true
    return {
      weightKg: parseWeight(weightInput),
      targetKg: value.target_weight_kg || null,
      sex: value.sex || null,
      heightCm: value.height_cm || null,
      birthYear: value.birth_year || null,
      activity: value.activity || null,
      safety: own,
    }
  }
  const last = $derived(index >= steps.length - 1)

  const FIELDS: Record<string, ProfileField[]> = {
    basics: ['birth_year', 'sex', 'height_cm'],
    body: ['activity'],
    goal: ['goal', 'target_weight_kg'],
  }

  async function valid(): Promise<boolean> {
    errors = {}
    if (step.kind in FIELDS) errors = readDraft(draft, FIELDS[step.kind]).errors
    if (step.kind === 'body' && parseWeight(weightInput) === null) errors = { ...errors, weight: T.weightInvalid }
    if (step.kind === 'module') {
      const { module, step: s } = moduleSteps[step.n]
      if ((s.safety ?? []).some((q) => typeof safety[`${module}.${q.id}`] !== 'boolean')) errors = { safety: T.errSafety }
      else if (stepCheck && !(await stepCheck())) errors = { component: 'x' }
    }
    return Object.keys(errors).length === 0
  }

  async function next(e: SubmitEvent) {
    e.preventDefault()
    if (!(await valid())) return
    if (step.kind === 'disclaimer') disclaimerAt = Date.now()
    if (!last) {
      stepCheck = null
      index++
      window.scrollTo(0, 0)
      return
    }
    busy = true
    try {
      const { value } = readDraft(draft)
      const kg = parseWeight(weightInput)
      if (kg !== null) await saveWeight(kg)
      await saveProfile({ ...value, modules: chosen, safety, onboarded: true, disclaimer_at: disclaimerAt })
      ondone?.()
    } finally {
      busy = false
    }
  }

  function toggle(id: string) {
    chosen = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]
  }
</script>

<main class="setup">
  <p class="small muted">{T.setup} · {T.setupStep(index + 1, steps.length)}</p>
  <form class="card stack" onsubmit={next} novalidate>
    {#if step.kind === 'disclaimer'}
      <h1>{T.disclaimerTitle}</h1>
      {#each T.disclaimer as line (line)}<p>{line}</p>{/each}
    {:else if step.kind === 'basics'}
      <h1>{T.basics}</h1>
      <p class="muted">{T.setupIntro}</p>
      <ProfileFields bind:draft {errors} part="basics" />
    {:else if step.kind === 'body'}
      <h1>{T.weight}</h1>
      <label class="field">
        <span>{T.weightNow}</span>
        <input type="text" inputmode="decimal" maxlength="5" bind:value={weightInput} aria-invalid={!!errors.weight} />
        {#if errors.weight}<small class="err">{errors.weight}</small>{/if}
      </label>
      <ProfileFields bind:draft {errors} part="activity" />
    {:else if step.kind === 'goal'}
      <h1>{T.goalLabel}</h1>
      <ProfileFields bind:draft {errors} part="goal" />
    {:else if step.kind === 'modules'}
      <h1>{T.chooseModules}</h1>
      {#if mods.length === 0}
        <p class="muted">{T.noModulesOffered}</p>
      {:else}
        <p class="small muted">{T.chooseModulesHint}</p>
        <ul class="list">
          {#each mods as m (m.id)}
            <li class="row item">
              <span class="dot" style:background="var(--{m.accent})"></span>
              <span class="grow title">{m.name}</span>
              <button type="button" class="chip" aria-pressed={chosen.includes(m.id)} aria-label="{m.name}: {chosen.includes(m.id) ? T.moduleOn : T.moduleOff}" onclick={() => toggle(m.id)}>
                {chosen.includes(m.id) ? T.moduleOn : T.moduleOff}
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    {:else if step.kind === 'module'}
      {@const ms = moduleSteps[step.n]}
      <h1>{ms.step.title}</h1>
      {#if ms.step.text}<p class="muted">{ms.step.text}</p>{/if}
      {#if ms.step.safety?.length}
        <SafetyQuestions module={ms.module} questions={ms.step.safety} bind:answers={safety} />
      {/if}
      {#if ms.step.component}
        {@const Step = findComponent(ms.module, ms.step.component)}
        {#key ms.module + ms.step.id}
          {#if Step}<Step onvalidate={(fn: () => boolean | Promise<boolean>) => (stepCheck = fn)} goal={draft.goal} body={bodyFor(ms.module)} />{/if}
        {/key}
      {/if}
      {#if errors.safety}<p class="banner error" role="alert">{T.errSafety}</p>{/if}
    {:else}
      <h1>{T.install}</h1>
      <p>{T.installText}</p>
      <p class="small">{T.installIos}</p>
      <p class="small">{T.installAndroid}</p>
    {/if}

    <div class="row nav">
      {#if index > 0}
        <button type="button" class="btn secondary" onclick={() => ((stepCheck = null), (index = Math.max(0, index - 1)))}>{T.back}</button>
      {/if}
      <button type="submit" class="btn grow" disabled={busy}>{last ? T.finish : step.kind === 'disclaimer' ? T.disclaimerOk : T.next}</button>
    </div>
  </form>
</main>

<style>
  .setup { padding-top: calc(24px + env(safe-area-inset-top)); }
  .setup h1 { font-size: 1.4rem; margin: 0; }
  .err { color: var(--red); display: block; margin-top: 4px; }
  .dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
  .nav { margin-top: 20px; }
</style>
