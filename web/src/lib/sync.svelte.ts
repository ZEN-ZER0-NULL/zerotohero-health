// Abgleich in der App: verbindet die Warteschlange mit PocketBase und der lokalen Datenbank.
import { pb } from './pb'
import * as localdb from './localdb'
import { SyncEngine, type Remote, type SyncState } from './sync'
import type { LocalRecord } from './localdb'

const remote: Remote = {
  create: (c, body) => pb.collection(c).create<LocalRecord>(body, { requestKey: null }),
  update: (c, id, body) => pb.collection(c).update<LocalRecord>(id, body, { requestKey: null }),
  remove: async (c, id) => {
    await pb.collection(c).delete(id, { requestKey: null })
  },
  get: (c, id) => pb.collection(c).getOne<LocalRecord>(id, { requestKey: null }),
  list: (c, filter) => pb.collection(c).getFullList<LocalRecord>({ filter, requestKey: null }),
}

export const syncState = $state<SyncState>({
  pending: 0,
  syncing: false,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  rejected: 0,
})

export const engine = new SyncEngine(remote, localdb, (s) => Object.assign(syncState, s))
engine.state.online = syncState.online

/** Beim Start und wenn das Netz zurückkommt: Warteschlange abarbeiten. */
export function startSync(): void {
  window.addEventListener('online', () => {
    engine.state.online = syncState.online = true
    void engine.sync()
  })
  window.addEventListener('offline', () => (engine.state.online = syncState.online = false))
  void localdb.outbox().then((ops) => (syncState.pending = ops.length))
  if (pb.authStore.token) void engine.sync()
}
