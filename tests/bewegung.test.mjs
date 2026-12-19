// Modul Bewegung (Etappe 4) gegen eine echte PocketBase.
import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { startPocketBase, client } from "./helpers.mjs"

let pb
before(async () => {
  pb = await startPocketBase({ env: { ZTH_OPEN_SIGNUP: "true" } })
})
after(async () => {
  await pb?.stop()
})

const S = "/api/collections/bewegung_settings/records"
const X = "/api/collections/bewegung_exercises/records"
const E = "/api/collections/bewegung_entries/records"
const M = "/api/collections/core_metrics/records"
const R = "/api/collections/bewegung_routines/records"
const item = (over = {}) => ({ exercise: "kniebeugen", name: "Kniebeugen", code: "02022", intensity: "moderate", measure: "reps", sets: 3, reps: 12, rest: 30, ...over })

test("Einstellungen: eine pro Person, ID = Person, nur für die eigene Person", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("bew-a@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("bew-b@example.test")).user

  assert.notEqual((await a.req("POST", S, { id: "abcdefghijklmno", user: ua.id, weekly_goal: 3 })).status, 200)
  assert.notEqual((await a.req("POST", S, { id: ub.id, user: ub.id, weekly_goal: 3 })).status, 200)
  assert.equal((await a.req("POST", S, { id: ua.id, user: ua.id, weekly_goal: 8, changed: 1 })).status, 400)
  const ok = await a.req("POST", S, { id: ua.id, user: ua.id, weekly_goal: 3, changed: 1 })
  assert.equal(ok.status, 200)
  assert.equal(ok.json.beep_off, false)
  assert.notEqual((await a.req("POST", S, { id: ua.id, user: ua.id, weekly_goal: 3 })).status, 200)
  assert.equal((await a.req("PATCH", `${S}/${ua.id}`, { weekly_goal: 0, changed: 2 })).status, 400)
  assert.equal((await a.req("PATCH", `${S}/${ua.id}`, { weekly_goal: 4, beep_off: true, changed: 2 })).status, 200)
  assert.notEqual((await a.req("PATCH", `${S}/${ua.id}`, { user: ub.id, changed: 3 })).status, 200)
  assert.equal((await b.req("GET", `${S}/${ua.id}`)).status, 404)
  assert.equal((await b.req("PATCH", `${S}/${ua.id}`, { weekly_goal: 1 })).status, 404)
  assert.equal((await b.req("DELETE", `${S}/${ua.id}`)).status, 404)
  assert.equal((await b.req("GET", S)).json.items.length, 0)
})

test("Wochenziel als Kennzahl bewegung.wochenziel am Tag der Änderung", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("bew-goal@example.test")).user
  const goals = async () =>
    (await a.req("GET", `${M}?filter=${encodeURIComponent('key="bewegung.wochenziel"')}&sort=date`)).json.items.map((m) => [m.date, m.value])
  assert.equal((await a.req("POST", S, { id: ua.id, user: ua.id, weekly_goal: 3, goal_date: "2026-12-14", changed: 1 })).status, 200)
  assert.deepEqual(await goals(), [["2026-12-14", 3]])
  assert.equal((await a.req("PATCH", `${S}/${ua.id}`, { weekly_goal: 4, goal_date: "2026-12-14", changed: 2 })).status, 200)
  assert.deepEqual(await goals(), [["2026-12-14", 4]])
  assert.equal((await a.req("PATCH", `${S}/${ua.id}`, { weekly_goal: 2, goal_date: "2026-12-21", changed: 3 })).status, 200)
  assert.deepEqual(await goals(), [["2026-12-14", 4], ["2026-12-21", 2]])
  assert.equal((await a.req("PATCH", `${S}/${ua.id}`, { goal_date: "21.12.2026", changed: 4 })).status, 400)
})

test("Eigene Übungen: nur für die eigene Person, Stufen mit Compendium-Code", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("bew-ex-a@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("bew-ex-b@example.test")).user
  const ex = (over = {}) => ({ user: ua.id, name: "Treppenläufe", measure: "duration", levels: { moderate: "17131" }, changed: 1, ...over })

  const ok = await a.req("POST", X, ex())
  assert.equal(ok.status, 200)
  assert.notEqual((await a.req("POST", X, ex({ user: ub.id }))).status, 200)
  assert.equal((await a.req("POST", X, ex({ levels: {} }))).status, 400)
  assert.equal((await a.req("POST", X, ex({ levels: { hard: "17131" } }))).status, 400)
  assert.equal((await a.req("POST", X, ex({ levels: { light: "1713" } }))).status, 400)
  assert.equal((await a.req("POST", X, ex({ levels: ["17131"] }))).status, 400)
  assert.equal((await a.req("POST", X, ex({ measure: "laps" }))).status, 400)
  assert.equal((await a.req("PATCH", `${X}/${ok.json.id}`, { levels: { light: "abc" }, changed: 2 })).status, 400)
  assert.equal((await a.req("PATCH", `${X}/${ok.json.id}`, { levels: { light: "17133", moderate: "17131" }, changed: 2 })).status, 200)
  assert.equal((await b.req("GET", X)).json.items.length, 0)
  assert.equal((await b.req("GET", `${X}/${ok.json.id}`)).status, 404)
  assert.equal((await b.req("PATCH", `${X}/${ok.json.id}`, { name: "x" })).status, 404)
  assert.equal((await b.req("DELETE", `${X}/${ok.json.id}`)).status, 404)
  assert.equal((await a.req("DELETE", `${X}/${ok.json.id}`)).status, 204)
})

const entry = (user, over = {}) => ({
  user, date: "2026-12-14", exercise: "ergometer", name: "Fahrradergometer", measure: "duration", intensity: "moderate",
  code: "01220", met: 6, minutes: 30, kcal: 200, changed: 1, ...over,
})

test("Trainings: nur für die eigene Person, gültige Werte", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("bew-en-a@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("bew-en-b@example.test")).user

  const ok = await a.req("POST", E, entry(ua.id))
  assert.equal(ok.status, 200, JSON.stringify(ok.json))
  assert.notEqual((await a.req("POST", E, entry(ub.id))).status, 200)
  assert.equal((await a.req("POST", E, entry(ua.id, { date: "14.12.2026" }))).status, 400)
  assert.equal((await a.req("POST", E, entry(ua.id, { code: "1220" }))).status, 400)
  assert.equal((await a.req("POST", E, entry(ua.id, { met: 30 }))).status, 400)
  assert.equal((await a.req("POST", E, entry(ua.id, { minutes: 0 }))).status, 400)
  assert.equal((await a.req("POST", E, entry(ua.id, { minutes: 1.5 }))).status, 400)
  assert.equal((await a.req("POST", E, entry(ua.id, { intensity: "max" }))).status, 400)
  // Strecke und Watt aus der Live-Stoppuhr: optional, ganze Zahlen, begrenzt
  const live = await a.req("POST", E, entry(ua.id, { distance_m: 5200, watts: 120 }))
  assert.equal(live.status, 200, JSON.stringify(live.json))
  assert.equal(live.json.distance_m, 5200)
  assert.equal(live.json.watts, 120)
  assert.equal((await a.req("POST", E, entry(ua.id, { distance_m: 1000001 }))).status, 400)
  assert.equal((await a.req("POST", E, entry(ua.id, { distance_m: 10.5 }))).status, 400)
  assert.equal((await a.req("POST", E, entry(ua.id, { watts: 2001 }))).status, 400)
  assert.equal((await a.req("POST", E, entry(ua.id, { watts: -1 }))).status, 400)
  assert.equal((await b.req("GET", E)).json.items.length, 0)
  assert.equal((await b.req("GET", `${E}/${ok.json.id}`)).status, 404)
  assert.equal((await b.req("PATCH", `${E}/${ok.json.id}`, { minutes: 5 })).status, 404)
  assert.equal((await b.req("DELETE", `${E}/${ok.json.id}`)).status, 404)
  assert.equal((await b.req("GET", M)).json.items.length, 0)
})

test("Kennzahlen bewegung.minuten und bewegung.verbrauch_kcal pro Tag, bei jeder Änderung neu", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("bew-metric@example.test")).user
  const day = async (d) =>
    Object.fromEntries(
      (await a.req("GET", `${M}?filter=${encodeURIComponent(`date="${d}"`)}`)).json.items.map((m) => [m.key, [m.value, m.unit, m.source_module]]),
    )

  const one = (await a.req("POST", E, entry(ua.id))).json
  const two = (await a.req("POST", E, entry(ua.id, { minutes: 15, kcal: 50.4 }))).json
  assert.deepEqual(await day("2026-12-14"), { "bewegung.minuten": [45, "min", "bewegung"], "bewegung.verbrauch_kcal": [250, "kcal", "bewegung"] })

  // Tag ändern: beide Tage neu berechnet
  assert.equal((await a.req("PATCH", `${E}/${two.id}`, { date: "2026-12-15", changed: 2 })).status, 200)
  assert.deepEqual(await day("2026-12-14"), { "bewegung.minuten": [30, "min", "bewegung"], "bewegung.verbrauch_kcal": [200, "kcal", "bewegung"] })
  assert.deepEqual(await day("2026-12-15"), { "bewegung.minuten": [15, "min", "bewegung"], "bewegung.verbrauch_kcal": [50, "kcal", "bewegung"] })

  // ohne Gewicht kein Verbrauch: nur Minuten
  assert.equal((await a.req("PATCH", `${E}/${one.id}`, { kcal: 0, changed: 2 })).status, 200)
  assert.deepEqual(await day("2026-12-14"), { "bewegung.minuten": [30, "min", "bewegung"] })

  // löschen: Kennzahlen weg
  assert.equal((await a.req("DELETE", `${E}/${one.id}`)).status, 204)
  assert.deepEqual(await day("2026-12-14"), {})
  assert.equal((await a.req("DELETE", `${E}/${two.id}`)).status, 204)
  assert.deepEqual(await day("2026-12-15"), {})
})

test("Abläufe: nur für die eigene Person, Übungen geprüft", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("bew-r-a@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("bew-r-b@example.test")).user
  const r = (over = {}) => ({ user: ua.id, name: "Morgens", items: [item(), item({ exercise: "unterarmstuetz", name: "Unterarmstütz", code: "02024", measure: "hold", sets: 1, reps: undefined, seconds: 45, rest: 0 })], changed: 1, ...over })

  const ok = await a.req("POST", R, r())
  assert.equal(ok.status, 200, JSON.stringify(ok.json))
  assert.notEqual((await a.req("POST", R, r({ user: ub.id }))).status, 200)
  for (const bad of [[], {}, [item({ sets: 0 })], [item({ reps: 0 })], [item({ measure: "hold" })], [item({ code: "abc" })], [item({ intensity: "max" })], [item({ rest: 601 })], [item({ name: "" })]]) {
    assert.equal((await a.req("POST", R, r({ items: bad }))).status, 400, JSON.stringify(bad))
  }
  assert.equal((await a.req("PATCH", `${R}/${ok.json.id}`, { items: [], changed: 2 })).status, 400)
  assert.equal((await a.req("PATCH", `${R}/${ok.json.id}`, { items: [item({ sets: 5 })], changed: 2 })).status, 200)
  assert.equal((await b.req("GET", R)).json.items.length, 0)
  assert.equal((await b.req("GET", `${R}/${ok.json.id}`)).status, 404)
  assert.equal((await b.req("PATCH", `${R}/${ok.json.id}`, { name: "x" })).status, 404)
  assert.equal((await b.req("DELETE", `${R}/${ok.json.id}`)).status, 404)
  assert.equal((await a.req("DELETE", `${R}/${ok.json.id}`)).status, 204)
})

test("Modul abgeschaltet: keine neuen Einstellungen, Übungen, Trainings und Abläufe", async () => {
  const su = client(pb.url)
  await su.superuser()
  const a = client(pb.url)
  const ua = (await a.signup("bew-off@example.test")).user
  const off = await su.req("POST", "/api/collections/core_modules/records", { module: "bewegung", enabled: false })
  assert.equal((await a.req("POST", S, { id: ua.id, user: ua.id, weekly_goal: 3, changed: 1 })).status, 403)
  assert.equal((await a.req("POST", X, { user: ua.id, name: "x", measure: "reps", levels: { light: "02024" }, changed: 1 })).status, 403)
  assert.equal((await a.req("POST", E, entry(ua.id))).status, 403)
  assert.equal((await a.req("POST", R, { user: ua.id, name: "x", items: [item()], changed: 1 })).status, 403)
  await su.req("DELETE", `/api/collections/core_modules/records/${off.json.id}`)
  assert.equal((await a.req("POST", S, { id: ua.id, user: ua.id, weekly_goal: 3, changed: 1 })).status, 200)
})

test("Alle Tabellen des Moduls: user mit cascadeDelete, changed, im Export und beim Löschen erfasst", async () => {
  const su = client(pb.url)
  await su.superuser()
  const cols = (await su.req("GET", `/api/collections?perPage=200&filter=${encodeURIComponent('name~"bewegung_%"')}`)).json.items
  const names = cols.map((c) => c.name).sort()
  // neue Tabelle: hier eintragen und unten einen Datensatz anlegen
  assert.deepEqual(names, ["bewegung_entries", "bewegung_exercises", "bewegung_routines", "bewegung_settings"])
  for (const c of cols) {
    const user = c.fields.find((f) => f.name === "user")
    assert.ok(user?.cascadeDelete, `${c.name}: user mit cascadeDelete`)
    assert.ok(c.fields.some((f) => f.name === "changed" && f.type === "number"), `${c.name}: changed`)
    for (const rule of ["listRule", "viewRule", "updateRule", "deleteRule"]) assert.match(c[rule] ?? "", /@request\.auth\.id/, `${c.name}: ${rule}`)
  }

  const a = client(pb.url)
  const ua = (await a.signup("bew-alle@example.test")).user
  const created = [
    await a.req("POST", S, { id: ua.id, user: ua.id, weekly_goal: 2, changed: 1 }),
    await a.req("POST", X, { user: ua.id, name: "Eigene", measure: "reps", levels: { light: "02024" }, changed: 1 }),
    await a.req("POST", E, entry(ua.id)),
    await a.req("POST", R, { user: ua.id, name: "Ablauf", items: [item()], changed: 1 }),
  ]
  for (const r of created) assert.equal(r.status, 200, JSON.stringify(r.json))

  const exp = (await a.req("GET", "/api/core/export")).json
  const tables = exp.tables || exp
  for (const n of names) assert.equal(tables[n]?.length, 1, `Export: ${n}`)

  assert.equal((await a.req("DELETE", `/api/collections/users/records/${ua.id}`)).status, 204)
  for (const n of names) {
    const left = (await su.req("GET", `/api/collections/${n}/records?filter=${encodeURIComponent(`user="${ua.id}"`)}`)).json.items.length
    assert.equal(left, 0, `nach dem Löschen: ${n}`)
  }
})
