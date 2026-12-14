import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { SyncEngine, type Remote } from '../../src/lib/sync'
import * as localdb from '../../src/lib/localdb'
import type { LocalRecord } from '../../src/lib/localdb'
import { enqueue } from '../../src/lib/queue'
import { newId, ID_PATTERN } from '../../src/lib/ids'

/** Server-Ersatz mit den Regeln des echten Servers: eindeutige IDs, 409 bei älterem Stand. */
class FakeServer implements Remote {
  data = new Map<string, LocalRecord>()
  online = true
  calls: string[] = []
  /** Antwort nach erfolgreicher Neuanlage verlieren (Netz bricht danach ab) */
  loseNextCreateResponse = false

  private check() {
    if (!this.online) throw { status: 0 }
  }
  private k = (c: string, id: string) => `${c}/${id}`

  async create(c: string, body: Record<string, unknown>) {
    this.check()
    this.calls.push(`create ${body.id}`)
    const id = body.id as string
    if (this.data.has(this.k(c, id))) throw { status: 400, response: { data: { id: { code: 'validation_not_unique' } } } }
    const rec = { ...body } as LocalRecord
    this.data.set(this.k(c, id), rec)
    if (this.loseNextCreateResponse) {
      this.loseNextCreateResponse = false
      throw { status: 0 }
    }
    return rec
  }
  async update(c: string, id: string, body: Record<string, unknown>) {
    this.check()
    this.calls.push(`update ${id}`)
    const old = this.data.get(this.k(c, id))
    if (!old) throw { status: 404 }
    if ((body.changed as number) < old.changed) throw { status: 409 }
    const rec = { ...old, ...body } as LocalRecord
    this.data.set(this.k(c, id), rec)
    return rec
  }
  async remove(c: string, id: string) {
    this.check()
    this.calls.push(`delete ${id}`)
    if (!this.data.delete(this.k(c, id))) throw { status: 404 }
  }
  async get(c: string, id: string) {
    this.check()
    const r = this.data.get(this.k(c, id))
    if (!r) throw { status: 404 }
    return r
  }
  async list(c: string) {
    this.check()
    return [...this.data.entries()].filter(([k]) => k.startsWith(c + '/')).map(([, v]) => v)
  }
}

let server: FakeServer
let clock: number
let engine: SyncEngine

beforeEach(async () => {
  await localdb.clearAll()
  server = new FakeServer()
  clock = 1000
  engine = new SyncEngine(server, localdb, () => {}, () => ++clock)
})

describe('Geräte-IDs', () => {
  it('15 Zeichen a-z0-9, eindeutig', () => {
    const ids = new Set(Array.from({ length: 2000 }, newId))
    expect(ids.size).toBe(2000)
    for (const id of ids) expect(id).toMatch(ID_PATTERN)
  })
})

describe('Warteschlange', () => {
  it('fasst Änderungen an einer ungesendeten Neuanlage zusammen', () => {
    let ops = enqueue([], { op: 'create', collection: 'c', id: 'a', body: { v: 1 } })
    ops = enqueue(ops, { op: 'update', collection: 'c', id: 'a', body: { v: 2 } })
    expect(ops).toEqual([{ op: 'create', collection: 'c', id: 'a', body: { v: 2 } }])
    expect(enqueue(ops, { op: 'delete', collection: 'c', id: 'a' })).toEqual([])
  })
})

describe('Abgleich', () => {
  it('offline angelegt: sofort lokal, später auf dem Server, in der richtigen Reihenfolge', async () => {
    server.online = false
    const a = await engine.create('core_weights', { date: '2026-12-14', weight_kg: 90 })
    const b = await engine.create('core_weights', { date: '2026-12-15', weight_kg: 89.5 })
    await engine.update('core_weights', a.id, { weight_kg: 90.2 })
    await engine.sync()
    expect(engine.state.online).toBe(false)
    expect(engine.state.pending).toBe(2)
    expect((await engine.list('core_weights')).length).toBe(2)

    server.online = true
    await engine.sync()
    expect(engine.state.pending).toBe(0)
    expect(server.calls).toEqual([`create ${a.id}`, `create ${b.id}`])
    expect((await server.get('core_weights', a.id)).weight_kg).toBe(90.2)
  })

  it('erneut gesendete Neuanlage entsteht nicht doppelt', async () => {
    server.loseNextCreateResponse = true
    const a = await engine.create('core_weights', { date: '2026-12-14', weight_kg: 90 })
    await engine.sync()
    expect(engine.state.pending).toBe(1) // Antwort verloren: bleibt in der Schlange
    await engine.update('core_weights', a.id, { weight_kg: 91 })
    await engine.sync()
    expect(engine.state.pending).toBe(0)
    expect(server.data.size).toBe(1)
    expect((await server.get('core_weights', a.id)).weight_kg).toBe(91)
  })

  it('Konflikt: die letzte Änderung gewinnt, auch gegen ein später sendendes Gerät', async () => {
    const a = await engine.create('core_weights', { date: '2026-12-14', weight_kg: 90 })
    await engine.sync()
    // Gerät 1 ändert offline früher ...
    server.online = false
    await engine.update('core_weights', a.id, { weight_kg: 88 })
    // ... Gerät 2 ändert später und ist online
    const later = clock + 100
    server.data.set(`core_weights/${a.id}`, { ...(server.data.get(`core_weights/${a.id}`) as LocalRecord), weight_kg: 89, changed: later })
    server.online = true
    await engine.sync()
    expect(engine.state.pending).toBe(0)
    expect((await server.get('core_weights', a.id)).weight_kg).toBe(89)
    // Gerät 1 übernimmt den neueren Stand
    expect((await localdb.getRecord('core_weights', a.id))?.weight_kg).toBe(89)
  })

  it('Löschen einer nie gesendeten Neuanlage erzeugt keine Anfrage', async () => {
    server.online = false
    const a = await engine.create('core_weights', { date: '2026-12-14', weight_kg: 90 })
    await engine.remove('core_weights', a.id)
    server.online = true
    await engine.sync()
    expect(server.calls).toEqual([])
    expect(engine.state.pending).toBe(0)
  })

  it('abgelehnte Änderung wird verworfen und gemeldet, die Schlange läuft weiter', async () => {
    server.create = async () => {
      throw { status: 400, response: { data: { weight_kg: { code: 'validation_max_less_equal' } } } }
    }
    const a = await engine.create('core_weights', { date: '2026-12-14', weight_kg: 900 })
    await engine.sync()
    expect(engine.state.pending).toBe(0)
    expect(engine.state.rejected).toBe(1)
    expect(await localdb.getRecord('core_weights', a.id)).toBeUndefined()
  })

  it('Holen vom Server lässt Datensätze mit wartenden Änderungen in Ruhe', async () => {
    server.data.set('core_weights/aaaaaaaaaaaaaaa', { id: 'aaaaaaaaaaaaaaa', changed: 1, weight_kg: 80 })
    server.data.set('core_weights/bbbbbbbbbbbbbbb', { id: 'bbbbbbbbbbbbbbb', changed: 1, weight_kg: 81 })
    await engine.pull('core_weights')
    server.online = false
    await engine.update('core_weights', 'aaaaaaaaaaaaaaa', { weight_kg: 79 })
    server.online = true
    await engine.pull('core_weights', undefined, () => true)
    expect((await localdb.getRecord('core_weights', 'aaaaaaaaaaaaaaa'))?.weight_kg).toBe(79)
    // beim Server gelöschter Datensatz ohne wartende Änderung verschwindet lokal
    server.data.delete('core_weights/bbbbbbbbbbbbbbb')
    await engine.pull('core_weights', undefined, () => true)
    expect(await localdb.getRecord('core_weights', 'bbbbbbbbbbbbbbb')).toBeUndefined()
  })

  it('Holen vom Server: was während der Anfrage angelegt und schon abgeglichen wurde, bleibt', async () => {
    // Die Liste vom Server ist älter als die Neuanlage, die inzwischen abgeglichen ist.
    let release!: () => void
    const list = server.list.bind(server)
    const before = await list('core_weights')
    server.list = async () => {
      await new Promise<void>((r) => (release = r))
      return before
    }
    const pulling = engine.pull('core_weights', undefined, () => true)
    const a = await engine.create('core_weights', { date: '2026-12-14', weight_kg: 77 })
    await engine.sync()
    expect(engine.state.pending).toBe(0)
    release()
    await pulling
    expect((await localdb.getRecord('core_weights', a.id))?.weight_kg).toBe(77)
    // der nächste Abgleich ohne Wettlauf räumt weiter auf
    server.list = list
    server.data.delete(`core_weights/${a.id}`)
    await engine.pull('core_weights', undefined, () => true)
    expect(await localdb.getRecord('core_weights', a.id)).toBeUndefined()
  })

  it('Abmelden: lokale Daten und Warteschlange sind weg', async () => {
    server.online = false
    await engine.create('core_weights', { date: '2026-12-14', weight_kg: 90 })
    await engine.clear()
    expect(await localdb.listRecords('core_weights')).toEqual([])
    expect(await localdb.outbox()).toEqual([])
    expect(engine.state.pending).toBe(0)
  })
})
