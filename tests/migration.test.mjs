// Migrationstest (Etappe 5, Version 1.0): Eine Instanz mit Daten aus Etappe 4 startet mit dem
// aktuellen Stand. Der alte Stand kommt aus Git (Merge von PR 30, Etappe 4 fertig) und läuft mit
// seinen eigenen Migrationen und Hooks; danach übernimmt der aktuelle Stand dasselbe Datenverzeichnis.
import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { startPocketBase, client } from "./helpers.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
/** main nach Etappe 4 (Merge von PR 30) */
const ETAPPE_4 = "a062688"

let old
before(() => {
  old = mkdtempSync(join(tmpdir(), "zth-etappe4-"))
  const tar = execFileSync("git", ["-C", root, "archive", "--format=tar", ETAPPE_4, "backend", "modules"])
  execFileSync("tar", ["-x", "-C", old], { input: tar })
})
after(() => rmSync(old, { recursive: true, force: true }))

test("Daten aus Etappe 4 bleiben beim Update erhalten, neue Funktionen laufen", async () => {
  // --- alter Stand: Konto, Profil, Gewicht, Essen, Wochenziel, Training --------------------------
  let pb = await startPocketBase({ from: old, catalog: null, env: { ZTH_OPEN_SIGNUP: "true" } })
  const port = Number(pb.url.split(":").pop())
  const dir = pb.dir
  const a = client(pb.url)
  const ua = (await a.signup("alt@example.test")).user
  const post = async (c, body) => {
    const r = await a.req("POST", `/api/collections/${c}/records`, body)
    assert.equal(r.status, 200, `${c}: ${JSON.stringify(r.json)}`)
    return r.json
  }
  await post("core_profiles", { id: ua.id, user: ua.id, birth_year: 1990, sex: "male", height_cm: 180, activity: 2, goal: "maintain", modules: ["ernaehrung", "bewegung"], safety: { "ernaehrung.pregnant": false }, onboarded: true, changed: 1 })
  await post("core_weights", { user: ua.id, date: "2026-12-07", weight_kg: 81.5, changed: 1 })
  await post("ernaehrung_entries", { user: ua.id, name: "Brot", date: "2026-12-07", meal: "breakfast", amount: 50, unit: "g", kcal: 120, changed: 1 })
  await post("bewegung_settings", { id: ua.id, user: ua.id, weekly_goal: 3, beep_off: false, changed: 1 })
  await post("bewegung_entries", { user: ua.id, date: "2026-12-07", exercise: "ergometer", name: "Fahrradergometer", measure: "duration", intensity: "moderate", code: "01220", met: 6, minutes: 30, kcal: 200, changed: 1 })
  const before = (await a.req("GET", "/api/core/export")).json.tables
  await pb.stop({ keep: true })

  // --- aktueller Stand auf denselben Daten --------------------------------------------------------
  pb = await startPocketBase({ dir, port, env: { ZTH_OPEN_SIGNUP: "true", ZTH_PUSH_CRON: "off" } })
  try {
    const n = client(pb.url)
    const login = await n.req("POST", "/api/collections/users/auth-with-password", { identity: "alt@example.test", password: "passwort-12345" })
    assert.equal(login.status, 200)
    n.setToken(login.json.token)
    const after = (await n.req("GET", "/api/core/export")).json.tables

    // Alle alten Zeilen sind unverändert da (neue Felder dürfen dazukommen; Kennzahlen bekommen
    // das Wochenziel dazu)
    for (const [table, rows] of Object.entries(before)) {
      if (table === "core_metrics") assert.equal(after[table]?.length, rows.length + 1, table)
      else assert.equal(after[table]?.length, rows.length, table)
      for (const row of rows) {
        const now = after[table].find((r) => r.id === row.id)
        assert.ok(now, `${table}/${row.id} fehlt`)
        for (const [k, v] of Object.entries(row)) if (k !== "updated") assert.deepEqual(now[k], v, `${table}.${k}`)
      }
    }
    const metrics = (key) => after.core_metrics.filter((m) => m.key === key).map((m) => [m.date, m.value])
    assert.deepEqual(metrics("ernaehrung.kcal"), [["2026-12-07", 120]])
    assert.deepEqual(metrics("bewegung.minuten"), [["2026-12-07", 30]])
    assert.deepEqual(metrics("core.gewicht_kg"), [["2026-12-07", 81.5]])

    // Neu in Etappe 5: Wochenziel als Kennzahl nachgetragen, Haftungshinweis noch offen
    const goal = after.core_metrics.filter((m) => m.key === "bewegung.wochenziel")
    assert.equal(goal.length, 1)
    assert.equal(goal[0].value, 3)
    assert.ok(!after.core_profiles[0].disclaimer_at)

    // Neue Tabellen und Routen funktionieren
    assert.equal((await n.req("POST", "/api/collections/core_vacations/records", { user: ua.id, from: "2026-12-20", to: "2026-12-27", changed: 1 })).status, 200)
    assert.equal((await n.req("POST", "/api/collections/core_reminders/records", { id: ua.id, user: ua.id, items: { "ernaehrung.tracken": { on: true } }, tz: "Europe/Berlin", changed: 1 })).status, 200)
    assert.equal((await n.req("GET", "/api/core/push/key")).status, 200)
    assert.deepEqual((await n.req("GET", "/api/core/operator")).json, { name: "", contact: "" })
    assert.equal((await n.req("PATCH", `/api/collections/core_profiles/records/${ua.id}`, { disclaimer_at: Date.now(), changed: 2 })).status, 200)
  } finally {
    await pb.stop()
  }
})
