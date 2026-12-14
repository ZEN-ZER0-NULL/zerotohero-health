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

test("Modul abgeschaltet: keine neuen Einstellungen", async () => {
  const su = client(pb.url)
  await su.superuser()
  const a = client(pb.url)
  const ua = (await a.signup("bew-off@example.test")).user
  const off = await su.req("POST", "/api/collections/core_modules/records", { module: "bewegung", enabled: false })
  assert.equal((await a.req("POST", S, { id: ua.id, user: ua.id, weekly_goal: 3, changed: 1 })).status, 403)
  assert.equal((await a.req("POST", X, { user: ua.id, name: "x", measure: "reps", levels: { light: "02024" }, changed: 1 })).status, 403)
  await su.req("DELETE", `/api/collections/core_modules/records/${off.json.id}`)
  assert.equal((await a.req("POST", S, { id: ua.id, user: ua.id, weekly_goal: 3, changed: 1 })).status, 200)
})

test("Alle Tabellen des Moduls: user mit cascadeDelete, changed, im Export und beim Löschen erfasst", async () => {
  const su = client(pb.url)
  await su.superuser()
  const cols = (await su.req("GET", `/api/collections?perPage=200&filter=${encodeURIComponent('name~"bewegung_%"')}`)).json.items
  const names = cols.map((c) => c.name).sort()
  // neue Tabelle: hier eintragen und unten einen Datensatz anlegen
  assert.deepEqual(names, ["bewegung_exercises", "bewegung_settings"])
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
