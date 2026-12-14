// Reine Logik der Warteschlange (Vorlage: NutriFree). Eine neue Änderung wird mit
// vorhandenen zusammengefasst, damit beim Abgleich wenige, widerspruchsfreie Anfragen entstehen.

export type Op = {
  seq?: number
  op: 'create' | 'update' | 'delete'
  collection: string
  id: string
  body?: Record<string, unknown>
}

export function enqueue(ops: Op[], op: Op): Op[] {
  const same = (o: Op) => o.collection === op.collection && o.id === op.id
  const pendingCreate = ops.find((o) => same(o) && o.op === 'create')

  if (op.op === 'update') {
    if (pendingCreate) return ops.map((o) => (o === pendingCreate ? { ...o, body: { ...o.body, ...op.body } } : o))
    const pendingUpdate = ops.find((o) => same(o) && o.op === 'update')
    if (pendingUpdate) return ops.map((o) => (o === pendingUpdate ? { ...o, body: { ...o.body, ...op.body } } : o))
    return [...ops, op]
  }

  if (op.op === 'delete') {
    const rest = ops.filter((o) => !same(o))
    // nie beim Server angekommen: nichts zu löschen
    return pendingCreate ? rest : [...rest, op]
  }

  return [...ops, op]
}

export function hasPending(ops: Op[], collection: string, id: string): boolean {
  return ops.some((o) => o.collection === collection && o.id === id)
}
