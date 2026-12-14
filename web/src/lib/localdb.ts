// Lokale Datenbank im Browser (IndexedDB): Datensätze aller Sammlungen und die
// Warteschlange der Änderungen, die noch zum Server müssen (Regel 5, Entscheidung 17).
import type { Op } from './queue'

export type LocalRecord = { id: string; changed: number; [key: string]: unknown }

const DB_NAME = 'zth'
const VERSION = 1
let dbPromise: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      const records = db.createObjectStore('records', { keyPath: ['collection', 'id'] })
      records.createIndex('collection', 'collection')
      db.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v))

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function finished(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

async function store(name: 'records' | 'outbox', mode: IDBTransactionMode = 'readonly') {
  return (await open()).transaction(name, mode).objectStore(name)
}

export async function getRecord(collection: string, id: string): Promise<LocalRecord | undefined> {
  const r = await done((await store('records')).get([collection, id]))
  return r ? strip(r) : undefined
}

export async function listRecords(collection: string): Promise<LocalRecord[]> {
  const all = (await done((await store('records')).index('collection').getAll(collection))) as LocalRecord[]
  return all.map(strip)
}

export async function putRecord(collection: string, record: LocalRecord): Promise<void> {
  await done((await store('records', 'readwrite')).put({ ...plain(record), collection }))
}

export async function deleteRecord(collection: string, id: string): Promise<void> {
  await done((await store('records', 'readwrite')).delete([collection, id]))
}

export async function outbox(): Promise<Op[]> {
  return done((await store('outbox')).getAll()) as Promise<Op[]>
}

export async function setOutbox(ops: Op[]): Promise<void> {
  const tx = (await open()).transaction('outbox', 'readwrite')
  const s = tx.objectStore('outbox')
  s.clear()
  for (const op of ops) {
    const { seq, ...rest } = plain(op)
    s.put(seq === undefined ? rest : { ...rest, seq })
  }
  await finished(tx)
}

export async function removeOp(seq: number): Promise<void> {
  await done((await store('outbox', 'readwrite')).delete(seq))
}

/** Beim Abmelden: alle lokalen Daten der Person löschen. */
export async function clearAll(): Promise<void> {
  const tx = (await open()).transaction(['records', 'outbox'], 'readwrite')
  tx.objectStore('records').clear()
  tx.objectStore('outbox').clear()
  await finished(tx)
}

function strip(r: LocalRecord & { collection?: string }): LocalRecord {
  const { collection: _, ...rest } = r
  return rest as LocalRecord
}
