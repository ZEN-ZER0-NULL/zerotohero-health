// Gemeinsamer Teil der Import-Skripte: Einträge im Katalog ernaehrung_foods anlegen oder
// aktualisieren (gleiche Quelle und source_ref). Anmeldung als PocketBase-Superuser.

export async function importFoods(foods, { url, email, password, source, log = console.log, logError = console.error }) {
  url = url.replace(/\/+$/, "")
  async function api(method, path, token, body) {
    const res = await fetch(url + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    const json = await res.json().catch(() => null)
    return { status: res.status, json }
  }

  const auth = await api("POST", "/api/collections/_superusers/auth-with-password", null, { identity: email, password })
  if (auth.status !== 200) throw new Error(`Anmeldung als Superuser fehlgeschlagen: ${auth.status} ${auth.json?.message || ""}`)
  const token = auth.json.token

  const stats = { created: 0, updated: 0, failed: 0 }
  async function upsert(data) {
    const filter = encodeURIComponent(`source = "${source}" && source_ref = "${data.source_ref.replace(/["\\]/g, "")}" && user = ""`)
    const found = await api("GET", `/api/collections/ernaehrung_foods/records?perPage=1&skipTotal=1&filter=${filter}`, token)
    const existing = found.json?.items?.[0]
    const r = existing
      ? await api("PATCH", `/api/collections/ernaehrung_foods/records/${existing.id}`, token, data)
      : await api("POST", "/api/collections/ernaehrung_foods/records", token, data)
    if (r.status !== 200) {
      stats.failed++
      if (stats.failed <= 5) logError("Fehler bei", data.source_ref, r.status, JSON.stringify(r.json?.data || r.json?.message))
    } else if (existing) stats.updated++
    else stats.created++
  }

  const queue = [...foods]
  const total = queue.length
  let done = 0
  // einige Anfragen parallel, um den Server nicht zu überlasten
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (queue.length) {
        await upsert(queue.shift())
        if (++done % 1000 === 0) log(`${done} von ${total} …`)
      }
    }),
  )
  return stats
}
