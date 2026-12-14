// Erinnerungen per Web Push (Etappe 5, Entscheidung 39): Abos, Einstellungen, Versand mit künstlicher Zeit.
// Ein Push-Dienst zum Testen läuft hier lokal; die Signatur prüft Node selbst nach.
import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { createPublicKey, verify } from "node:crypto"
import { startPocketBase, client } from "./helpers.mjs"

let pb
let fake
let fakeUrl
const received = []

before(async () => {
  fake = createServer((req, res) => {
    let body = ""
    req.on("data", (d) => (body += d))
    req.on("end", () => {
      received.push({ path: req.url, headers: req.headers, body })
      res.statusCode = req.url.startsWith("/gone/") ? 410 : 201
      res.end()
    })
  })
  await new Promise((r) => fake.listen(0, "127.0.0.1", r))
  fakeUrl = `http://127.0.0.1:${fake.address().port}`
  pb = await startPocketBase({ env: { ZTH_OPEN_SIGNUP: "true", ZTH_PUSH_HOSTS: fakeUrl, ZTH_PUSH_CONTACT: "mailto:betrieb@example.test", ZTH_PUSH_CRON: "off" } })
})
after(async () => {
  await pb?.stop()
  fake?.close()
})

const P = "/api/collections/core_push/records"
const R = "/api/collections/core_reminders/records"

async function superuser() {
  const su = client(pb.url)
  await su.superuser()
  return su
}

async function run(now) {
  const r = await (await superuser()).req("POST", "/api/core/push/run", { now })
  assert.equal(r.status, 200, JSON.stringify(r.json))
  return r.json
}

const b64u = (s) => Buffer.from(s, "base64url")

/** VAPID-Kopf prüfen: ES256-Signatur passt zum öffentlichen Schlüssel der Instanz */
function checkVapid(header, pub, aud) {
  const m = /^vapid t=([^,]+), k=(.+)$/.exec(header)
  assert.ok(m, header)
  assert.equal(m[2], pub)
  const [h, p, s] = m[1].split(".")
  assert.deepEqual(JSON.parse(b64u(h)), { typ: "JWT", alg: "ES256" })
  const claims = JSON.parse(b64u(p))
  assert.equal(claims.aud, aud)
  assert.equal(claims.sub, "mailto:betrieb@example.test")
  assert.ok(claims.exp > Date.now() / 1000 && claims.exp <= Date.now() / 1000 + 24 * 3600)
  const raw = b64u(pub)
  assert.equal(raw.length, 65)
  const key = createPublicKey({ key: { kty: "EC", crv: "P-256", x: raw.subarray(1, 33).toString("base64url"), y: raw.subarray(33).toString("base64url") }, format: "jwk" })
  assert.ok(verify("sha256", Buffer.from(h + "." + p), { key, dsaEncoding: "ieee-p1363" }, b64u(s)), "Signatur ungültig")
}

test("VAPID-Schlüssel: beim Start erzeugt, bleibt gleich, privater Teil nicht lesbar", async () => {
  const a = client(pb.url)
  await a.signup("push-key@example.test")
  const k1 = await a.req("GET", "/api/core/push/key")
  assert.equal(k1.status, 200)
  assert.equal(b64u(k1.json.key).length, 65)
  assert.equal((await a.req("GET", "/api/core/push/key")).json.key, k1.json.key)
  assert.equal((await client(pb.url).req("GET", "/api/core/push/key")).status, 401)
  for (const t of ["core_secrets", "core_push_sent"]) {
    const r = await a.req("GET", `/api/collections/${t}/records`)
    assert.ok(r.status === 403 || (r.status === 200 && r.json.items.length === 0), `${t}: ${r.status}`)
  }
  // nur der Betreiber darf einen Durchlauf von Hand starten
  assert.notEqual((await a.req("POST", "/api/core/push/run", {})).status, 200)
})

test("Abos: nur die eigene Person, nur bekannte Push-Dienste, Texte setzt der Server", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("push-a@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("push-b@example.test")).user

  for (const endpoint of ["https://evil.example/push", "http://fcm.googleapis.com/x", "https://fcm.googleapis.com.evil.example/x", "http://127.0.0.1:8090/api/health", "ftp://x"]) {
    assert.equal((await a.req("POST", P, { user: ua.id, endpoint })).status, 400, endpoint)
  }
  assert.equal((await a.req("POST", P, { user: ua.id, endpoint: "https://fcm.googleapis.com/fcm/send/abc" })).status, 200)
  assert.equal((await a.req("POST", P, { user: ua.id, endpoint: "https://web.push.apple.com/QGx" })).status, 200)
  const own = await a.req("POST", P, { user: ua.id, endpoint: `${fakeUrl}/ok/a`, pending: [{ title: "x", body: "y" }] })
  assert.equal(own.status, 200, JSON.stringify(own.json))
  assert.deepEqual(own.json.pending, [])
  assert.notEqual((await a.req("POST", P, { user: ub.id, endpoint: `${fakeUrl}/ok/x` })).status, 200)
  assert.notEqual((await a.req("PATCH", `${P}/${own.json.id}`, { pending: [{ title: "x" }] })).status, 200)
  assert.equal((await b.req("GET", P)).json.items.length, 0)
  assert.equal((await b.req("GET", `${P}/${own.json.id}`)).status, 404)
  assert.equal((await b.req("DELETE", `${P}/${own.json.id}`)).status, 404)
  assert.equal((await a.req("GET", P)).json.items.length, 3)

  // dasselbe Gerät, andere Person: das Abo geht über
  const moved = await b.req("POST", P, { user: ub.id, endpoint: `${fakeUrl}/ok/a` })
  assert.equal(moved.status, 200)
  assert.equal((await a.req("GET", P)).json.items.length, 2)
  assert.equal((await a.req("DELETE", `${P}/${(await a.req("GET", P)).json.items[0].id}`)).status, 204)

  // Konto löschen entfernt die Abos
  assert.equal((await b.req("DELETE", `/api/collections/users/records/${ub.id}`)).status, 204)
  const su = await superuser()
  assert.equal((await su.req("GET", `${P}?filter=${encodeURIComponent(`user = "${ub.id}"`)}`)).json.items.length, 0)
})

test("Einstellungen der Erinnerungen: eigene Person, nur angemeldete Erinnerungen", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("rem-a@example.test")).user
  const b = client(pb.url)
  await b.signup("rem-b@example.test")
  const good = { id: ua.id, user: ua.id, items: { "ernaehrung.tracken": { on: true, time: "19:30" } }, tz: "Europe/Berlin", changed: 1 }

  assert.equal((await a.req("POST", R, { ...good, id: "abcdefghijklmno" })).status, 400)
  assert.equal((await a.req("POST", R, { ...good, items: { "fremd.x": { on: true } } })).status, 400)
  assert.equal((await a.req("POST", R, { ...good, items: { "ernaehrung.tracken": { on: true, time: "25:00" } } })).status, 400)
  assert.equal((await a.req("POST", R, { ...good, items: { "ernaehrung.tracken": { on: "ja" } } })).status, 400)
  assert.equal((await a.req("POST", R, { ...good, tz: "Europe/Berlin; DROP" })).status, 400)
  const ok = await a.req("POST", R, good)
  assert.equal(ok.status, 200, JSON.stringify(ok.json))
  assert.equal((await a.req("PATCH", `${R}/${ua.id}`, { items: { "x.y": { on: true } }, changed: 2 })).status, 400)
  assert.equal((await a.req("PATCH", `${R}/${ua.id}`, { items: { "ernaehrung.tracken": { on: false } }, changed: 2 })).status, 200)
  assert.equal((await b.req("GET", R)).json.items.length, 0)
  assert.equal((await b.req("GET", `${R}/${ua.id}`)).status, 404)
  assert.equal((await b.req("PATCH", `${R}/${ua.id}`, { tz: "UTC" })).status, 404)
  assert.equal((await b.req("DELETE", `${R}/${ua.id}`)).status, 404)
})

test("Versand mit künstlicher Zeit: Ortszeit, einmal pro Tag, nicht bei Eintrag oder Urlaub", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("send-a@example.test")).user
  const pub = (await a.req("GET", "/api/core/push/key")).json.key
  assert.equal((await a.req("POST", "/api/collections/core_profiles/records", { id: ua.id, user: ua.id, modules: ["ernaehrung", "bewegung"], changed: 1 })).status, 200)
  const items = { "ernaehrung.tracken": { on: true, time: "19:00" }, "bewegung.training": { on: false } }
  assert.equal((await a.req("POST", R, { id: ua.id, user: ua.id, items, tz: "Europe/Berlin", changed: 1 })).status, 200)
  const endpoint = `${fakeUrl}/ok/send-a`
  assert.equal((await a.req("POST", P, { user: ua.id, endpoint })).status, 200)
  const mine = () => received.filter((r) => r.path === "/ok/send-a")

  // 18:59 in Berlin (UTC+1 im Dezember): noch nicht
  assert.equal((await run("2026-12-14 17:59:00.000Z")).reminders, 0)
  // 19:00 in Berlin: genau eine Erinnerung
  const r1 = await run("2026-12-14 18:00:00.000Z")
  assert.equal(r1.reminders, 1)
  assert.equal(r1.pushes, 1)
  assert.equal(mine().length, 1)
  const req = mine()[0]
  assert.equal(req.body, "")
  assert.equal(req.headers.ttl, "3600")
  checkVapid(req.headers.authorization, pub, fakeUrl)

  // höchstens einmal pro Tag
  assert.equal((await run("2026-12-14 18:20:00.000Z")).reminders, 0)
  assert.equal(mine().length, 1)

  // Der Service Worker holt den Text ab, danach ist das Fach leer
  const inbox = await client(pb.url).req("POST", "/api/core/push/inbox", { endpoint })
  assert.deepEqual(inbox.json.messages, [{ title: "Kalorien tracken", body: "Heute ist noch nichts getrackt.", module: "ernaehrung" }])
  assert.deepEqual((await client(pb.url).req("POST", "/api/core/push/inbox", { endpoint })).json.messages, [])
  assert.deepEqual((await client(pb.url).req("POST", "/api/core/push/inbox", { endpoint: `${fakeUrl}/ok/unbekannt` })).json.messages, [])

  // Nach mehr als einer Stunde nicht mehr nachholen (Einschalten am Abend schickt nicht sofort)
  assert.equal((await run("2026-12-15 19:30:00.000Z")).reminders, 0)

  // schon getrackt: keine Erinnerung
  const su = await superuser()
  const m = await su.req("POST", "/api/collections/core_metrics/records", { user: ua.id, date: "2026-12-16", key: "ernaehrung.kcal", value: 500, unit: "kcal", source_module: "ernaehrung" })
  assert.equal(m.status, 200, JSON.stringify(m.json))
  assert.equal((await run("2026-12-16 18:00:00.000Z")).reminders, 0)

  // Urlaub: keine Erinnerung
  assert.equal((await a.req("POST", "/api/collections/core_vacations/records", { user: ua.id, from: "2026-12-17", to: "2026-12-18", changed: 1 })).status, 200)
  assert.equal((await run("2026-12-17 18:00:00.000Z")).reminders, 0)

  // Modul abgewählt: keine Erinnerung
  assert.equal((await a.req("PATCH", `/api/collections/core_profiles/records/${ua.id}`, { modules: ["bewegung"], changed: 2 })).status, 200)
  assert.equal((await run("2026-12-19 18:00:00.000Z")).reminders, 0)
  assert.equal((await a.req("PATCH", `/api/collections/core_profiles/records/${ua.id}`, { modules: ["ernaehrung", "bewegung"], changed: 3 })).status, 200)

  // Ortszeit: in New York ist um 00:00 UTC noch 19:00 des Vortags
  assert.equal((await a.req("PATCH", `${R}/${ua.id}`, { tz: "America/New_York", changed: 2 })).status, 200)
  assert.equal((await run("2026-12-21 00:00:00.000Z")).reminders, 1)
  const sent = await su.req("GET", `/api/collections/core_push_sent/records?filter=${encodeURIComponent(`user = "${ua.id}"`)}&sort=date`)
  assert.deepEqual(sent.json.items.map((s) => `${s.reminder} ${s.date}`), ["ernaehrung.tracken 2026-12-14", "ernaehrung.tracken 2026-12-20"])
})

test("Abgelaufene Abos räumt der Server weg", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("gone-a@example.test")).user
  assert.equal((await a.req("POST", R, { id: ua.id, user: ua.id, items: { "bewegung.training": { on: true, time: "18:00" } }, tz: "UTC", changed: 1 })).status, 200)
  assert.equal((await a.req("POST", P, { user: ua.id, endpoint: `${fakeUrl}/gone/a` })).status, 200)
  assert.equal((await a.req("POST", P, { user: ua.id, endpoint: `${fakeUrl}/ok/gone-a` })).status, 200)
  const r = await run("2027-01-04 18:10:00.000Z")
  assert.equal(r.reminders, 1)
  assert.equal(r.removed, 1)
  const left = (await a.req("GET", P)).json.items.map((s) => s.endpoint)
  assert.deepEqual(left, [`${fakeUrl}/ok/gone-a`])
})
