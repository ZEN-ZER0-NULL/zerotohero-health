// Abgleich zwischen Gerät und Server (Regel 5, Entscheidung 17).
// - Jede Änderung landet zuerst lokal und in der Warteschlange.
// - IDs erzeugt das Gerät; kam eine Neuanlage schon an, wird sie als Änderung nachgesendet.
// - Jeder Datensatz trägt `changed` (Zeitpunkt der Änderung auf dem Gerät). Der Server lehnt
//   ältere Stände ab (409); dann gilt der Stand des Servers: Die letzte Änderung gewinnt.
// Reine Logik ohne Svelte; Server und Speicher werden übergeben, damit sie testbar bleibt.
import { enqueue, hasPending, type Op } from './queue'
import type { LocalRecord } from './localdb'
import { newId } from './ids'

export type ApiError = { status?: number; isAbort?: boolean; response?: { data?: Record<string, { code?: string }> } }

export interface Remote {
  create(collection: string, body: Record<string, unknown>): Promise<LocalRecord>
  update(collection: string, id: string, body: Record<string, unknown>): Promise<LocalRecord>
  remove(collection: string, id: string): Promise<void>
  get(collection: string, id: string): Promise<LocalRecord>
  list(collection: string, filter?: string): Promise<LocalRecord[]>
}

export interface Local {
  getRecord(collection: string, id: string): Promise<LocalRecord | undefined>
  listRecords(collection: string): Promise<LocalRecord[]>
  putRecord(collection: string, r: LocalRecord): Promise<void>
  deleteRecord(collection: string, id: string): Promise<void>
  outbox(): Promise<Op[]>
  setOutbox(ops: Op[]): Promise<void>
  removeOp(seq: number): Promise<void>
  clearAll(): Promise<void>
}

export type SyncState = { pending: number; syncing: boolean; online: boolean; rejected: number }

const offline = (err: unknown) => {
  const e = err as ApiError | null
  return !e || e.status === 0 || e.isAbort === true
}

export class SyncEngine {
  state: SyncState = { pending: 0, syncing: false, online: true, rejected: 0 }
  private lock: Promise<unknown> = Promise.resolve()
  private running: Promise<void> | null = null
  private again = false
  /** Lokale Änderungen, solange ein Holen läuft: Schlüssel → laufende Nummer (gegen Wettläufe in pull) */
  private touched = new Map<string, number>()
  private seq = 0
  private pulls = 0

  private touch(collection: string, id: string) {
    if (this.pulls > 0) this.touched.set(`${collection}/${id}`, ++this.seq)
  }

  constructor(
    private remote: Remote,
    private local: Local,
    private onChange: (s: SyncState) => void = () => {},
    private now: () => number = () => Date.now(),
  ) {}

  private set(patch: Partial<SyncState>) {
    this.state = { ...this.state, ...patch }
    this.onChange(this.state)
  }

  private locked<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.lock.then(fn, fn)
    this.lock = next.catch(() => undefined)
    return next
  }

  private async queue(op: Op) {
    await this.locked(async () => {
      const ops = enqueue(await this.local.outbox(), op)
      await this.local.setOutbox(ops)
      this.set({ pending: ops.length })
    })
  }

  /** Neuen Datensatz anlegen. Gibt ihn sofort zurück; der Abgleich folgt. */
  async create(collection: string, data: Record<string, unknown>): Promise<LocalRecord> {
    const rec: LocalRecord = { ...data, id: (data.id as string) || newId(), changed: this.now() }
    await this.local.putRecord(collection, rec)
    this.touch(collection, rec.id)
    await this.queue({ op: 'create', collection, id: rec.id, body: { ...rec } })
    void this.sync()
    return rec
  }

  async update(collection: string, id: string, patch: Record<string, unknown>): Promise<LocalRecord> {
    const before = (await this.local.getRecord(collection, id)) ?? { id, changed: 0 }
    const rec: LocalRecord = { ...before, ...patch, id, changed: this.now() }
    await this.local.putRecord(collection, rec)
    this.touch(collection, id)
    await this.queue({ op: 'update', collection, id, body: { ...patch, changed: rec.changed } })
    void this.sync()
    return rec
  }

  async remove(collection: string, id: string): Promise<void> {
    await this.local.deleteRecord(collection, id)
    this.touch(collection, id)
    await this.queue({ op: 'delete', collection, id })
    void this.sync()
  }

  async list(collection: string): Promise<LocalRecord[]> {
    return this.local.listRecords(collection)
  }

  /**
   * Stand vom Server holen und lokal übernehmen. Datensätze mit wartenden Änderungen bleiben.
   * prune: lokale Datensätze, die dazu passen und beim Server fehlen, werden entfernt.
   */
  async pull(collection: string, filter?: string, prune?: (r: LocalRecord) => boolean): Promise<void> {
    // Was während der Anfrage lokal geändert wird, kennt die Antwort des Servers noch nicht.
    // Solche Datensätze bleiben, auch wenn ihre Änderung inzwischen abgeglichen ist.
    this.pulls++
    const start = this.seq
    const changedSince = (id: string) => (this.touched.get(`${collection}/${id}`) ?? 0) > start
    try {
      let remote: LocalRecord[]
      try {
        remote = await this.remote.list(collection, filter)
        this.set({ online: true })
      } catch (err) {
        if (offline(err)) return this.set({ online: false })
        throw err
      }
      await this.locked(async () => {
        const ops = await this.local.outbox()
        const keep = (id: string) => hasPending(ops, collection, id) || changedSince(id)
        const seen = new Set<string>()
        for (const r of remote) {
          seen.add(r.id)
          if (!keep(r.id)) await this.local.putRecord(collection, r)
        }
        if (prune) {
          for (const r of await this.local.listRecords(collection)) {
            if (!seen.has(r.id) && prune(r) && !keep(r.id)) await this.local.deleteRecord(collection, r.id)
          }
        }
      })
    } finally {
      if (--this.pulls === 0) this.touched.clear()
    }
  }

  /** Abgleich starten. Läuft schon einer, folgt direkt danach ein weiterer. */
  sync(): Promise<void> {
    if (this.running) {
      this.again = true
      return this.running
    }
    this.running = (async () => {
      do {
        this.again = false
        await this.run()
      } while (this.again && this.state.online)
    })().finally(() => (this.running = null))
    return this.running
  }

  private async run(): Promise<void> {
    this.set({ syncing: true })
    try {
      for (;;) {
        const ops = await this.locked(() => this.local.outbox())
        this.set({ pending: ops.length })
        const op = ops[0]
        if (!op) break
        const sent = JSON.stringify(op.body ?? null)
        const result = await this.send(op)
        if (result === 'offline') return this.set({ online: false })
        this.set({ online: true })
        await this.locked(async () => {
          const current = (await this.local.outbox()).find((o) => o.seq === op.seq)
          if (!current) return
          // kam während des Sendens etwas dazu, bleibt die Änderung in der Schlange
          if (result === 'dropped' || JSON.stringify(current.body ?? null) === sent) await this.local.removeOp(op.seq!)
          else if (current.op === 'create')
            await this.local.setOutbox((await this.local.outbox()).map((o) => (o.seq === op.seq ? { ...o, op: 'update' as const } : o)))
        })
      }
    } finally {
      this.set({ syncing: false, pending: (await this.local.outbox()).length })
    }
  }

  private async send(op: Op): Promise<'ok' | 'offline' | 'dropped'> {
    try {
      if (op.op === 'create') await this.store(op.collection, await this.remote.create(op.collection, { ...op.body, id: op.id }))
      else if (op.op === 'update') await this.store(op.collection, await this.remote.update(op.collection, op.id, op.body ?? {}))
      else await this.remote.remove(op.collection, op.id)
      return 'ok'
    } catch (err) {
      if (offline(err)) return 'offline'
      const e = err as ApiError
      // Neuanlage kam vielleicht schon an, nur die Antwort ging verloren. Gibt es die ID
      // beim Server, als Änderung nachsenden; sonst ist es ein echter Widerspruch (unten).
      const notUnique = Object.values(e.response?.data ?? {}).some((f) => f?.code === 'validation_not_unique')
      if (op.op === 'create' && notUnique) {
        try {
          await this.remote.get(op.collection, op.id)
          return this.send({ ...op, op: 'update' })
        } catch (err2) {
          if (offline(err2)) return 'offline'
        }
      }
      if (op.op === 'delete' && e.status === 404) return 'ok'
      // Server hat einen neueren Stand: Die letzte Änderung gewinnt, also den Stand des Servers holen
      if (e.status === 409) {
        try {
          await this.store(op.collection, await this.remote.get(op.collection, op.id))
        } catch (err2) {
          if (offline(err2)) return 'offline'
        }
        return 'dropped'
      }
      // Server lehnt die Änderung ab: verwerfen, damit die Schlange nicht hängen bleibt
      this.set({ rejected: this.state.rejected + 1 })
      if (op.op === 'create') await this.local.deleteRecord(op.collection, op.id)
      return 'dropped'
    }
  }

  private async store(collection: string, rec: LocalRecord) {
    await this.locked(async () => {
      if (!hasPending((await this.local.outbox()).slice(1), collection, rec.id)) await this.local.putRecord(collection, rec)
    })
  }

  /** Alle lokalen Daten löschen (beim Abmelden). */
  async clear(): Promise<void> {
    await this.locked(() => this.local.clearAll())
    this.set({ pending: 0, rejected: 0 })
  }
}
