<script lang="ts">
  // Rahmen des Kerns für Sicherheitsfragen der Module: Ja/Nein, Hinweis bei „Ja“.
  import type { SafetyQuestion } from '../lib/registry'
  import { safetyKey } from '../lib/registry'
  import { T } from '../lib/texte'

  let { module, questions, answers = $bindable() }: { module: string; questions: SafetyQuestion[]; answers: Record<string, boolean> } = $props()
</script>

<div class="stack">
  {#each questions as q (q.id)}
    {@const key = safetyKey(module, q.id)}
    <fieldset class="stack q">
      <legend>{q.question}</legend>
      <div class="chips">
        <button type="button" class="chip" aria-pressed={answers[key] === true} onclick={() => (answers = { ...answers, [key]: true })}>{T.yes}</button>
        <button type="button" class="chip" aria-pressed={answers[key] === false} onclick={() => (answers = { ...answers, [key]: false })}>{T.no}</button>
      </div>
      {#if answers[key] === true}<p class="banner warn" role="note">{q.hint}</p>{/if}
    </fieldset>
  {/each}
</div>

<style>
  .q { border: 0; padding: 0; margin: 0; }
  .q legend { padding: 0; margin-bottom: 8px; }
  .q .banner { margin: 0; }
</style>
