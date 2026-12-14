<script lang="ts">
  import { onMount } from 'svelte'
  import { pb } from '../lib/pb'
  import { backupIsOld, formatBackupTime, type BackupStatus } from '../lib/backups'
  import { errorMessage } from '../lib/errors'
  import { T } from '../lib/texte'

  let status = $state<BackupStatus | null>(null)
  let error = $state('')

  onMount(async () => {
    try {
      status = await pb.send<BackupStatus>('/api/core/backups', { method: 'GET' })
    } catch (err) {
      error = errorMessage(err)
    }
  })
</script>

<section class="card stack" aria-label={T.backups}>
  <h2>{T.backups}</h2>
  <p class="small muted">{T.backupSchedule}</p>
  {#if status}
    {#if status.last}
      <p data-testid="backup-last">{T.backupLast(formatBackupTime(status.last.time))}</p>
      <p class="small muted">{T.backupCount(status.count)}</p>
      {#if backupIsOld(status)}<p class="banner error" role="alert">{T.backupOld}</p>{/if}
    {:else}
      <p data-testid="backup-last">{T.backupNone}</p>
    {/if}
    <p class="small">{status.s3 ? T.backupS3On : T.backupS3Off}</p>
  {/if}
  <p class="banner warn" role="note">{T.backupOffsite}</p>
  {#if error}<p class="banner error" role="alert">{error}</p>{/if}
</section>
