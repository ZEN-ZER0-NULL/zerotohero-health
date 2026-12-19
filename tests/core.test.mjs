// Backend-Tests des Kerns gegen eine echte PocketBase (PB_BIN).
import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { startPocketBase, client, userViaSuperuser } from "./helpers.mjs"

let pb
before(async () => {
  pb = await startPocketBase({ env: { ZTH_OPEN_SIGNUP: "true" } })
})
after(async () => {
  await pb?.stop()
})

const metric = (user, over = {}) => ({
  user,
  date: "2026-12-14",
  key: "bewegung.verbrauch_kcal",
  value: 250,
  unit: "kcal",
  source_module: "bewegung",
  ...over,
})

// Startseite und Manifest prüfen die Browser-Tests (web/tests/e2e) und der Docker-Job der CI.
test("Health-Check", async () => {
  assert.equal((await fetch(pb.url + "/api/health")).status, 200)
})

test("Konto anlegen, anmelden; neue Konten haben die Rolle user", async () => {
  const c = client(pb.url)
  const r = await c.signup("anna@example.test")
  assert.equal(r.status, 200)
  assert.equal(r.user.role, "user")
  const me = await c.req("GET", `/api/collections/users/records/${r.user.id}`)
  assert.equal(me.status, 200)
})

test("Bei der Registrierung lässt sich keine Admin-Rolle setzen", async () => {
  const c = client(pb.url)
  const r = await c.req("POST", "/api/collections/users/records", {
    email: "mallory@example.test",
    password: "passwort-12345",
    passwordConfirm: "passwort-12345",
    role: "admin",
  })
  assert.notEqual(r.status, 200)
})

test("Nur ein Admin ändert Rollen; niemand macht sich selbst zum Admin", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("berta@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("carl@example.test")).user

  // sich selbst befördern: verboten
  assert.notEqual((await a.req("PATCH", `/api/collections/users/records/${ua.id}`, { role: "admin" })).status, 200)
  // fremde Rolle ändern ohne Admin: verboten
  assert.notEqual((await a.req("PATCH", `/api/collections/users/records/${ub.id}`, { role: "admin" })).status, 200)
  // fremde Konten sind unsichtbar
  assert.equal((await a.req("GET", `/api/collections/users/records/${ub.id}`)).status, 404)
  // eigene Daten ohne Rolle ändern: erlaubt
  assert.equal((await a.req("PATCH", `/api/collections/users/records/${ua.id}`, { name: "Berta" })).status, 200)

  // Betreiber macht A zum Admin, dann darf A Rollen ändern
  const su = client(pb.url)
  await su.superuser()
  assert.equal((await su.req("PATCH", `/api/collections/users/records/${ua.id}`, { role: "admin" })).status, 200)
  const r = await a.req("PATCH", `/api/collections/users/records/${ub.id}`, { role: "admin" })
  assert.equal(r.status, 200)
  assert.equal(r.json.role, "admin")
  const list = await a.req("GET", "/api/collections/users/records?perPage=200")
  assert.ok(list.json.items.length >= 2)
})

test("Kennzahlen: B sieht und ändert keine Kennzahlen von A", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("dora@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("emil@example.test")).user

  const created = await a.req("POST", "/api/collections/core_metrics/records", metric(ua.id))
  assert.equal(created.status, 200)
  const id = created.json.id

  assert.equal((await b.req("GET", `/api/collections/core_metrics/records/${id}`)).status, 404)
  assert.equal((await b.req("GET", "/api/collections/core_metrics/records")).json.items.length, 0)
  assert.equal((await b.req("PATCH", `/api/collections/core_metrics/records/${id}`, { value: 1 })).status, 404)
  assert.equal((await b.req("DELETE", `/api/collections/core_metrics/records/${id}`)).status, 404)
  // B kann keine Kennzahl für A anlegen und A seine Kennzahl nicht an B übertragen
  assert.notEqual((await b.req("POST", "/api/collections/core_metrics/records", metric(ua.id, { date: "2026-12-13" }))).status, 200)
  assert.notEqual((await a.req("PATCH", `/api/collections/core_metrics/records/${id}`, { user: ub.id })).status, 200)
  // ohne Konto: nichts
  assert.equal((await client(pb.url).req("GET", "/api/collections/core_metrics/records")).status, 200)
  assert.equal((await client(pb.url).req("GET", "/api/collections/core_metrics/records")).json.items.length, 0)

  assert.equal((await a.req("GET", `/api/collections/core_metrics/records/${id}`)).json.value, 250)
})

test("Kennzahlen: Schlüssel muss zum Quellmodul passen, Datum JJJJ-MM-TT", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("frida@example.test")).user
  const post = (over) => a.req("POST", "/api/collections/core_metrics/records", metric(ua.id, over))

  assert.equal((await post({ source_module: "ernaehrung" })).status, 400)
  assert.equal((await post({ key: "verbrauch_kcal" })).status, 400)
  assert.equal((await post({ date: "14.12.2026" })).status, 400)
  assert.equal((await post({})).status, 200)
  // ein Wert pro Nutzer, Tag und Kennzahl
  assert.equal((await post({ value: 300 })).status, 400)
  // auch beim Ändern geprüft
  const id = (await post({ date: "2026-12-15" })).json.id
  assert.equal((await a.req("PATCH", `/api/collections/core_metrics/records/${id}`, { source_module: "ernaehrung" })).status, 400)
})

test("Konto löschen entfernt die Kennzahlen", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("gustav@example.test")).user
  await a.req("POST", "/api/collections/core_metrics/records", metric(ua.id))
  assert.equal((await a.req("DELETE", `/api/collections/users/records/${ua.id}`)).status, 204)
  const su = client(pb.url)
  await su.superuser()
  const left = await su.req("GET", `/api/collections/core_metrics/records?filter=${encodeURIComponent(`user="${ua.id}"`)}`)
  assert.equal(left.json.items.length, 0)
})

test("ZTH_OPEN_SIGNUP=false sperrt die freie Registrierung; Standard ist gesperrt", async () => {
  for (const env of [{ ZTH_OPEN_SIGNUP: "false" }, {}]) {
    const closed = await startPocketBase({ env })
    try {
      const r = await client(closed.url).signup("hanna@example.test")
      assert.equal(r.status, 403)
      // der Betreiber kann weiterhin Konten anlegen
      const { user } = await userViaSuperuser(closed.url, "ida@example.test")
      assert.equal(user.role, "user")
    } finally {
      await closed.stop()
    }
  }
})

test("Kennzahlen: nur Schlüssel, die ein Modul angemeldet hat", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("jonas@example.test")).user
  const post = (over) => a.req("POST", "/api/collections/core_metrics/records", metric(ua.id, over))
  assert.equal((await post({ key: "bewegung.unbekannt" })).status, 400)
  assert.equal((await post({ key: "schlaf.dauer_min", source_module: "schlaf" })).status, 400)
  assert.equal((await post({ key: "bewegung.minuten", value: 30, unit: "min" })).status, 200)
})

test("Module: nur Admins schalten sie für die Instanz an und aus", async () => {
  const user = client(pb.url)
  const uu = (await user.signup("karl@example.test")).user
  const admin = client(pb.url)
  const ua = (await admin.signup("lena@example.test")).user
  const su = client(pb.url)
  await su.superuser()
  await su.req("PATCH", `/api/collections/users/records/${ua.id}`, { role: "admin" })

  // Nutzer darf nicht schalten, aber den Stand lesen
  assert.notEqual((await user.req("POST", "/api/collections/core_modules/records", { module: "bewegung", enabled: false })).status, 200)
  const created = await admin.req("POST", "/api/collections/core_modules/records", { module: "bewegung", enabled: false })
  assert.equal(created.status, 200)
  const list = await user.req("GET", "/api/collections/core_modules/records")
  assert.deepEqual(list.json.items.map((m) => [m.module, m.enabled]), [["bewegung", false]])
  assert.notEqual((await user.req("PATCH", `/api/collections/core_modules/records/${created.json.id}`, { enabled: true })).status, 200)
  assert.notEqual((await user.req("DELETE", `/api/collections/core_modules/records/${created.json.id}`)).status, 204)
  // ohne Konto: nichts sichtbar
  assert.equal((await client(pb.url).req("GET", "/api/collections/core_modules/records")).json.items.length, 0)

  // abgeschaltetes Modul schreibt keine Kennzahlen
  const day = { user: uu.id, date: "2026-12-20", key: "bewegung.verbrauch_kcal", value: 100, unit: "kcal", source_module: "bewegung" }
  const blocked = await user.req("POST", "/api/collections/core_metrics/records", day)
  assert.equal(blocked.status, 400)
  assert.ok(blocked.json.data.source_module)
  // andere Module sind nicht betroffen
  const other = { ...day, key: "ernaehrung.kcal", source_module: "ernaehrung" }
  assert.equal((await user.req("POST", "/api/collections/core_metrics/records", other)).status, 200)

  // wieder an
  assert.equal((await admin.req("PATCH", `/api/collections/core_modules/records/${created.json.id}`, { enabled: true })).status, 200)
  assert.equal((await user.req("POST", "/api/collections/core_metrics/records", day)).status, 200)
  // Modul-ID eines Eintrags lässt sich nicht umbenennen
  assert.notEqual((await admin.req("PATCH", `/api/collections/core_modules/records/${created.json.id}`, { module: "ernaehrung" })).status, 200)
})

test("Abgleich: ein älterer Stand überschreibt keinen neueren (409)", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("mia@example.test")).user
  const id = "abcdefghij12345"
  const body = { ...metric(ua.id, { date: "2026-12-21" }), id, changed: 2000 }
  assert.equal((await a.req("POST", "/api/collections/core_metrics/records", body)).status, 200)
  // gleiche ID erneut senden: kein zweiter Eintrag
  const again = await a.req("POST", "/api/collections/core_metrics/records", body)
  assert.equal(again.status, 400)
  const list = await a.req("GET", `/api/collections/core_metrics/records?filter=${encodeURIComponent('date="2026-12-21"')}`)
  assert.equal(list.json.items.length, 1)
  // älterer Stand (anderes Gerät, früher geändert): abgelehnt
  const older = await a.req("PATCH", `/api/collections/core_metrics/records/${id}`, { value: 1, changed: 1000 })
  assert.equal(older.status, 409)
  // neuerer Stand: angenommen
  const newer = await a.req("PATCH", `/api/collections/core_metrics/records/${id}`, { value: 3, changed: 3000 })
  assert.equal(newer.status, 200)
  assert.equal(newer.json.value, 3)
  // ohne `changed` (z. B. Admin-Bereich): angenommen
  assert.equal((await a.req("PATCH", `/api/collections/core_metrics/records/${id}`, { value: 4 })).status, 200)
})

test("Gewicht: nur die eigene Person, ein Wert pro Tag, Grenzen geprüft", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("nora@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("otto@example.test")).user
  const w = (user, over = {}) => ({ user, date: "2026-12-14", weight_kg: 92.4, changed: 1, ...over })

  const created = await a.req("POST", "/api/collections/core_weights/records", w(ua.id))
  assert.equal(created.status, 200)
  const id = created.json.id
  assert.equal((await b.req("GET", `/api/collections/core_weights/records/${id}`)).status, 404)
  assert.equal((await b.req("GET", "/api/collections/core_weights/records")).json.items.length, 0)
  assert.equal((await b.req("PATCH", `/api/collections/core_weights/records/${id}`, { weight_kg: 50 })).status, 404)
  assert.equal((await b.req("DELETE", `/api/collections/core_weights/records/${id}`)).status, 404)
  assert.notEqual((await b.req("POST", "/api/collections/core_weights/records", w(ua.id, { date: "2026-12-15" }))).status, 200)
  assert.notEqual((await a.req("PATCH", `/api/collections/core_weights/records/${id}`, { user: ub.id })).status, 200)

  assert.equal((await a.req("POST", "/api/collections/core_weights/records", w(ua.id))).status, 400) // gleicher Tag
  assert.equal((await a.req("POST", "/api/collections/core_weights/records", w(ua.id, { date: "2026-12-16", weight_kg: 10 }))).status, 400)
  assert.equal((await a.req("POST", "/api/collections/core_weights/records", w(ua.id, { date: "2026-12-16", weight_kg: 900 }))).status, 400)
  assert.equal((await a.req("POST", "/api/collections/core_weights/records", w(ua.id, { date: "16.12.2026" }))).status, 400)
})

test("Gewicht: jede Änderung landet als Kennzahl core.gewicht_kg", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("paul@example.test")).user
  const metricsOf = async (date) =>
    (await a.req("GET", `/api/collections/core_metrics/records?filter=${encodeURIComponent(`date="${date}" && key="core.gewicht_kg"`)}`)).json.items

  const r = await a.req("POST", "/api/collections/core_weights/records", { user: ua.id, date: "2026-12-14", weight_kg: 92.4, changed: 1 })
  let m = await metricsOf("2026-12-14")
  assert.equal(m.length, 1)
  assert.equal(m[0].value, 92.4)
  assert.equal(m[0].source_module, "core")
  assert.equal(m[0].unit, "kg")

  await a.req("PATCH", `/api/collections/core_weights/records/${r.json.id}`, { weight_kg: 91.8, changed: 2 })
  assert.equal((await metricsOf("2026-12-14"))[0].value, 91.8)

  // Datum geändert: Kennzahl wandert mit
  await a.req("PATCH", `/api/collections/core_weights/records/${r.json.id}`, { date: "2026-12-13", changed: 3 })
  assert.equal((await metricsOf("2026-12-14")).length, 0)
  assert.equal((await metricsOf("2026-12-13"))[0].value, 91.8)

  assert.equal((await a.req("DELETE", `/api/collections/core_weights/records/${r.json.id}`)).status, 204)
  assert.equal((await metricsOf("2026-12-13")).length, 0)
})

async function makeAdmin(url, id) {
  const su = client(url)
  await su.superuser()
  const r = await su.req("PATCH", `/api/collections/users/records/${id}`, { role: "admin" })
  assert.equal(r.status, 200)
}

test("ZTH_OPEN_SIGNUP gilt nur beim allerersten Start, danach zählt der Schalter in der App", async () => {
  const first = await startPocketBase({ env: { ZTH_OPEN_SIGNUP: "true" } })
  assert.deepEqual(await (await fetch(first.url + "/api/core/signup")).json(), { open: true })
  await first.stop({ keep: true })
  // Neustart mit geänderter Umgebungsvariable: bleibt offen
  const again = await startPocketBase({ env: { ZTH_OPEN_SIGNUP: "false" }, dir: first.dir })
  try {
    assert.deepEqual(await (await fetch(again.url + "/api/core/signup")).json(), { open: true })
    const a = client(again.url)
    const ua = (await a.signup("quentin@example.test")).user
    assert.ok(ua)

    // nur ein Admin schaltet um
    const list = await a.req("GET", "/api/collections/core_settings/records")
    assert.equal(list.json.items.length, 0)
    await makeAdmin(again.url, ua.id)
    await a.req("POST", "/api/collections/users/auth-refresh")
    const setting = (await a.req("GET", "/api/collections/core_settings/records")).json.items[0]
    assert.equal(setting.key, "open_signup")
    assert.equal((await a.req("PATCH", `/api/collections/core_settings/records/${setting.id}`, { value: false })).status, 200)
    assert.notEqual((await a.req("PATCH", `/api/collections/core_settings/records/${setting.id}`, { key: "anders" })).status, 200)
    assert.deepEqual(await (await fetch(again.url + "/api/core/signup")).json(), { open: false })
    assert.equal((await client(again.url).signup("rosa@example.test")).status, 403)
  } finally {
    await again.stop()
  }
})

test("Einladungen: einmalig, mit Ablauf, widerrufbar, nur für Admins", async () => {
  const inst = await startPocketBase({ env: { ZTH_OPEN_SIGNUP: "false" } })
  try {
    const { c: admin, user: ua } = await userViaSuperuser(inst.url, "sara@example.test")
    const { c: user } = await userViaSuperuser(inst.url, "tom@example.test")
    await makeAdmin(inst.url, ua.id)
    await admin.req("POST", "/api/collections/users/auth-refresh")

    assert.notEqual((await user.req("POST", "/api/collections/core_invites/records", {})).status, 200)
    const inv = await admin.req("POST", "/api/collections/core_invites/records", { code: "selbstgewaehlt", note: "Familie" })
    assert.equal(inv.status, 200)
    const code = inv.json.code
    assert.notEqual(code, "selbstgewaehlt")
    assert.ok(code.length >= 32)
    const days = (new Date(inv.json.expires) - Date.now()) / 86_400_000
    assert.ok(days > 6.9 && days < 7.1)
    assert.equal(inv.json.created_by, ua.id)
    assert.equal((await user.req("GET", "/api/collections/core_invites/records")).json.items.length, 0)

    const signup = (email, invite) =>
      client(inst.url).req("POST", "/api/collections/users/records", { email, password: "passwort-12345", passwordConfirm: "passwort-12345", invite })
    assert.deepEqual(await (await fetch(`${inst.url}/api/core/invite/${code}`)).json(), { valid: true })
    assert.equal((await signup("uwe@example.test", "falsch")).status, 403)
    const ok = await signup("uwe@example.test", code)
    assert.equal(ok.status, 200)
    assert.equal(ok.json.role, "user")
    // benutzt
    assert.equal((await signup("vera@example.test", code)).status, 403)
    assert.deepEqual(await (await fetch(`${inst.url}/api/core/invite/${code}`)).json(), { valid: false })
    const used = await admin.req("GET", `/api/collections/core_invites/records/${inv.json.id}`)
    assert.equal(used.json.used_by, ok.json.id)

    // widerrufen
    const inv2 = (await admin.req("POST", "/api/collections/core_invites/records", {})).json
    assert.equal((await admin.req("PATCH", `/api/collections/core_invites/records/${inv2.id}`, { revoked: true })).status, 200)
    assert.equal((await signup("vera@example.test", inv2.code)).status, 403)
    // Code lässt sich nicht nachträglich ändern
    assert.notEqual((await admin.req("PATCH", `/api/collections/core_invites/records/${inv2.id}`, { code: "x" })).status, 200)

    // abgelaufen (Ablauf setzt hier der Betreiber zurück)
    const inv3 = (await admin.req("POST", "/api/collections/core_invites/records", {})).json
    const su = client(inst.url)
    await su.superuser()
    await su.req("PATCH", `/api/collections/core_invites/records/${inv3.id}`, { expires: "2020-01-01 00:00:00.000Z" })
    assert.equal((await signup("vera@example.test", inv3.code)).status, 403)
  } finally {
    await inst.stop()
  }
})

test("Rollen: Admin ändert sie in der App, der letzte Admin behält seine", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("wim@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("xena@example.test")).user
  // vorherige Tests können Admins angelegt haben: alle außer A zurückstufen
  const su = client(pb.url)
  await su.superuser()
  const admins = (await su.req("GET", `/api/collections/users/records?perPage=500&filter=${encodeURIComponent('role="admin"')}`)).json.items
  for (const u of admins) await su.req("PATCH", `/api/collections/users/records/${u.id}`, { role: "user" })
  await makeAdmin(pb.url, ua.id)

  // Kontenliste mit E-Mail nur für Admins
  assert.equal((await b.req("GET", "/api/core/accounts")).status, 403)
  assert.equal((await client(pb.url).req("GET", "/api/core/accounts")).status, 401)
  await a.req("POST", "/api/collections/users/auth-refresh")
  const accounts = await a.req("GET", "/api/core/accounts")
  assert.equal(accounts.status, 200)
  assert.ok(accounts.json.some((x) => x.email === "xena@example.test" && x.role === "user"))
  assert.deepEqual(Object.keys(accounts.json[0]).sort(), ["created", "email", "id", "role"])

  const self = await a.req("PATCH", `/api/collections/users/records/${ua.id}`, { role: "user" })
  assert.equal(self.status, 400)
  assert.ok(self.json.data.role)
  // zweiten Admin ernennen, dann darf A abgeben
  assert.equal((await a.req("PATCH", `/api/collections/users/records/${ub.id}`, { role: "admin" })).status, 200)
  assert.equal((await a.req("PATCH", `/api/collections/users/records/${ua.id}`, { role: "user" })).status, 200)
  // B ist jetzt einziger Admin: Konto löschen geht erst nach Übergabe
  await b.req("POST", "/api/collections/users/auth-refresh")
  assert.equal((await b.req("DELETE", `/api/collections/users/records/${ub.id}`)).status, 400)
  // Admins ändern bei anderen nur die Rolle
  const c = client(pb.url)
  const uc = (await c.signup("yuri@example.test")).user
  await b.req("POST", "/api/collections/users/auth-refresh")
  assert.notEqual((await b.req("PATCH", `/api/collections/users/records/${uc.id}`, { email: "neu@example.test" })).status, 200)
  assert.notEqual((await b.req("PATCH", `/api/collections/users/records/${uc.id}`, { password: "uebernommen-123", passwordConfirm: "uebernommen-123" })).status, 200)
  assert.equal((await b.req("PATCH", `/api/collections/users/records/${uc.id}`, { role: "admin" })).status, 200)
})

test("Profil: nur für die eigene Person, ID ist die Person, Grenzen geprüft", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("zora@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("arne@example.test")).user
  const P = "/api/collections/core_profiles/records"
  const good = { id: ua.id, user: ua.id, birth_year: 1990, sex: "male", height_cm: 175, activity: 2, goal: "lose", target_weight_kg: 80, modules: ["testmodul"], safety: { "testmodul.frage": false }, onboarded: true, changed: 1 }

  // ID muss die Person sein
  assert.equal((await a.req("POST", P, { ...good, id: "abcdefghijklmno" })).status, 400)
  // B legt kein Profil für A an, auch nicht unter A's ID
  assert.notEqual((await b.req("POST", P, { ...good })).status, 200)
  assert.equal((await b.req("POST", P, { ...good, user: ub.id })).status, 400)

  const created = await a.req("POST", P, good)
  assert.equal(created.status, 200)
  assert.deepEqual(created.json.modules, ["testmodul"])

  // B sieht und ändert es nicht
  assert.equal((await b.req("GET", `${P}/${ua.id}`)).status, 404)
  assert.equal((await b.req("GET", P)).json.items.length, 0)
  assert.equal((await b.req("PATCH", `${P}/${ua.id}`, { height_cm: 180 })).status, 404)
  assert.equal((await b.req("DELETE", `${P}/${ua.id}`)).status, 404)

  // Grenzen
  const bad = [
    { birth_year: 1899 },
    { birth_year: new Date().getFullYear() + 1 },
    { birth_year: new Date().getFullYear() - 15 },
    { birth_year: 1990.5 },
    { sex: "anders" },
    { sex: "unspecified" },
    { height_cm: 99 },
    { height_cm: 251 },
    { activity: -1 },
    { activity: 2.5 },
    { activity: 6 },
    { goal: "schnell" },
    { target_weight_kg: 19 },
    { modules: "testmodul" },
    { modules: ["Böse Id"] },
    { safety: { frage: true } },
    { safety: { "testmodul.frage": "ja" } },
  ]
  for (const patch of bad) {
    const r = await a.req("PATCH", `${P}/${ua.id}`, { ...patch, changed: 2 })
    assert.equal(r.status, 400, JSON.stringify(patch))
  }
  assert.notEqual((await a.req("PATCH", `${P}/${ua.id}`, { user: ub.id, changed: 2 })).status, 200)
  assert.equal((await a.req("PATCH", `${P}/${ua.id}`, { birth_year: new Date().getFullYear() - 16, changed: 2 })).status, 200)
  const ok = await a.req("PATCH", `${P}/${ua.id}`, { height_cm: 176.5, modules: [], safety: {}, changed: 3 })
  assert.equal(ok.status, 200)
  assert.equal(ok.json.height_cm, 176.5)

  // Konto löschen nimmt das Profil mit
  assert.equal((await a.req("DELETE", `/api/collections/users/records/${ua.id}`)).status, 204)
  const su = client(pb.url)
  await su.superuser()
  assert.equal((await su.req("GET", `${P}/${ua.id}`)).status, 404)
})

test("Export: alle eigenen Zeilen aus Tabellen mit Feld user, auch von Modulen; keine Kataloge, keine Fremddaten, keine Hashes", async () => {
  const su = client(pb.url)
  await su.superuser()
  const users = (await su.req("GET", "/api/collections/users")).json
  // Modul-Tabelle wie in Etappe 3: eigene Zeilen und Katalog-Zeilen (leeres user)
  const col = await su.req("POST", "/api/collections", {
    name: "testmodul_entries",
    type: "base",
    listRule: 'user = "" || user = @request.auth.id',
    fields: [
      { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "title", type: "text" },
      { name: "created", type: "autodate", onCreate: true },
    ],
  })
  assert.equal(col.status, 200, JSON.stringify(col.json))

  const a = client(pb.url)
  const ua = (await a.signup("export-a@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("export-b@example.test")).user
  const E = "/api/collections/testmodul_entries/records"
  for (const [user, title] of [[ua.id, "A1"], [ua.id, "A2"], [ub.id, "B1"], ["", "Katalog"]]) {
    const r = await su.req("POST", E, { user, title })
    assert.equal(r.status, 200, JSON.stringify(r.json))
  }
  await a.req("POST", "/api/collections/core_weights/records", { user: ua.id, date: "2026-12-01", weight_kg: 70, changed: 1 })
  await b.req("POST", "/api/collections/core_weights/records", { user: ub.id, date: "2026-12-01", weight_kg: 90, changed: 1 })

  assert.equal((await client(pb.url).req("GET", "/api/core/export")).status, 401)
  const ex = await a.req("GET", "/api/core/export")
  assert.equal(ex.status, 200)
  assert.equal(ex.json.account.email, "export-a@example.test")
  assert.deepEqual(ex.json.tables.testmodul_entries.map((r) => r.title).sort(), ["A1", "A2"])
  assert.deepEqual(ex.json.tables.core_weights.map((r) => r.weight_kg), [70])
  assert.ok("core_metrics" in ex.json.tables)
  assert.ok("core_profiles" in ex.json.tables)
  const text = JSON.stringify(ex.json)
  assert.ok(!text.includes(ub.id), "keine Daten von B")
  assert.ok(!text.includes("Katalog"), "keine Katalog-Zeilen")
  for (const secret of ["password", "tokenKey", "passwordHash"]) assert.ok(!text.includes(secret), secret)

  // Konto löschen: eigene Zeilen weg, B und Katalog bleiben
  assert.equal((await b.req("DELETE", `/api/collections/users/records/${ua.id}`)).status, 404)
  assert.equal((await a.req("DELETE", `/api/collections/users/records/${ua.id}`)).status, 204)
  const left = (await su.req("GET", `${E}?perPage=500`)).json.items.map((r) => r.title).sort()
  assert.deepEqual(left, ["B1", "Katalog"])
  const weights = (await su.req("GET", `/api/collections/core_weights/records?perPage=500&filter=${encodeURIComponent(`user="${ua.id}"`)}`)).json.items
  assert.equal(weights.length, 0)
  const metrics = (await su.req("GET", `/api/collections/core_metrics/records?perPage=500&filter=${encodeURIComponent(`user="${ua.id}"`)}`)).json.items
  assert.equal(metrics.length, 0)
  assert.equal((await b.req("GET", "/api/collections/core_weights/records")).json.items.length, 1)

  assert.equal((await su.req("DELETE", "/api/collections/testmodul_entries")).status, 204)
})

test("Zurücksetzen: löscht alle eigenen Zeilen, Konto und Anmeldung bleiben; B und Katalog unberührt", async () => {
  const su = client(pb.url)
  await su.superuser()
  const users = (await su.req("GET", "/api/collections/users")).json
  const col = await su.req("POST", "/api/collections", {
    name: "testmodul_resets",
    type: "base",
    fields: [
      { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "title", type: "text" },
      { name: "created", type: "autodate", onCreate: true },
    ],
  })
  assert.equal(col.status, 200, JSON.stringify(col.json))

  const a = client(pb.url)
  const ua = (await a.signup("reset-a@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("reset-b@example.test")).user
  const E = "/api/collections/testmodul_resets/records"
  for (const [user, title] of [[ua.id, "A1"], [ua.id, "A2"], [ub.id, "B1"], ["", "Katalog"]]) {
    assert.equal((await su.req("POST", E, { user, title })).status, 200)
  }
  const profile = { id: ua.id, user: ua.id, birth_year: 1990, sex: "male", height_cm: 175, activity: 2, goal: "maintain", modules: [], safety: {}, onboarded: true, changed: 1 }
  assert.equal((await a.req("POST", "/api/collections/core_profiles/records", profile)).status, 200)
  assert.equal((await a.req("POST", "/api/collections/core_weights/records", { user: ua.id, date: "2026-12-01", weight_kg: 70, changed: 1 })).status, 200)
  assert.equal((await b.req("POST", "/api/collections/core_weights/records", { user: ub.id, date: "2026-12-01", weight_kg: 90, changed: 1 })).status, 200)

  // nur angemeldet, nur per POST
  assert.equal((await client(pb.url).req("POST", "/api/core/reset")).status, 401)
  assert.notEqual((await a.req("GET", "/api/core/reset")).status, 200)

  const r = await a.req("POST", "/api/core/reset")
  assert.equal(r.status, 200, JSON.stringify(r.json))
  assert.equal(r.json.deleted.testmodul_resets, 2)
  assert.equal(r.json.deleted.core_weights, 1)
  assert.equal(r.json.deleted.core_profiles, 1)

  // A: keine Zeilen mehr in irgendeiner Tabelle mit Feld user
  const exr = await a.req("GET", "/api/core/export")
  assert.equal(exr.status, 200, JSON.stringify(exr.json))
  const ex = exr.json
  for (const [name, rows] of Object.entries(ex.tables)) assert.equal(rows.length, 0, name)
  // Konto und Sitzung bleiben, ebenso E-Mail
  assert.equal(ex.account.email, "reset-a@example.test")
  assert.equal((await a.req("GET", `/api/collections/users/records/${ua.id}`)).status, 200)
  // B und Katalog bleiben
  const left = (await su.req("GET", `${E}?perPage=500`)).json.items.map((x) => x.title).sort()
  assert.deepEqual(left, ["B1", "Katalog"])
  assert.equal((await b.req("GET", "/api/collections/core_weights/records")).json.items.length, 1)
  // Neu anfangen geht: Profil wieder anlegen
  assert.equal((await a.req("POST", "/api/collections/core_profiles/records", { ...profile, changed: 2 })).status, 200)

  assert.equal((await su.req("DELETE", "/api/collections/testmodul_resets")).status, 204)
})

test("Jede Tabelle mit Feld user hat dort cascadeDelete", async () => {
  const su = client(pb.url)
  await su.superuser()
  const users = (await su.req("GET", "/api/collections/users")).json
  const all = (await su.req("GET", "/api/collections?perPage=500")).json.items
  const withUser = all.filter((c) => c.fields.some((f) => f.name === "user" && f.type === "relation" && f.collectionId === users.id))
  for (const name of ["core_metrics", "core_weights", "core_profiles"]) {
    assert.ok(withUser.some((c) => c.name === name), name)
  }
  for (const c of withUser) {
    const f = c.fields.find((x) => x.name === "user")
    assert.equal(f.cascadeDelete, true, `${c.name}.user braucht cascadeDelete`)
  }
})

test("Datensicherung: nächtlich 03:00 UTC, 7 bleiben; Stand nur für Admins", async () => {
  const su = client(pb.url)
  await su.superuser()
  const settings = (await su.req("GET", "/api/settings")).json
  assert.equal(settings.backups.cron, "0 3 * * *")
  assert.equal(settings.backups.cronMaxKeep, 7)

  const { c: admin, user: ua } = await userViaSuperuser(pb.url, "backup-admin@example.test")
  const { c: user } = await userViaSuperuser(pb.url, "backup-user@example.test")
  await su.req("PATCH", `/api/collections/users/records/${ua.id}`, { role: "admin" })
  await admin.req("POST", "/api/collections/users/auth-refresh")
  assert.equal((await user.req("GET", "/api/core/backups")).status, 403)
  assert.equal((await client(pb.url).req("GET", "/api/core/backups")).status, 401)

  assert.equal((await su.req("POST", "/api/backups", { name: "zth_test_backup.zip" })).status, 204)
  const st = await admin.req("GET", "/api/core/backups")
  assert.equal(st.status, 200)
  assert.equal(st.json.cron, "0 3 * * *")
  assert.equal(st.json.s3, false)
  assert.ok(st.json.count >= 1)
  assert.equal(st.json.last.name, "zth_test_backup.zip")
  assert.ok(Math.abs(Date.parse(st.json.last.time) - Date.now()) < 60_000)
  assert.equal((await su.req("DELETE", "/api/backups/zth_test_backup.zip")).status, 204)
})

test("Datensicherung: S3 über ZTH_BACKUP_S3_*; Zugangsdaten gehen nicht an die App", async () => {
  const env = {
    ZTH_BACKUP_S3_BUCKET: "zth-backups",
    ZTH_BACKUP_S3_REGION: "eu-central-1",
    ZTH_BACKUP_S3_ENDPOINT: "https://s3.example.test",
    ZTH_BACKUP_S3_ACCESS_KEY: "AKIA-TEST",
    ZTH_BACKUP_S3_SECRET: "geheim-123",
    ZTH_BACKUP_S3_FORCE_PATH_STYLE: "true",
  }
  const inst = await startPocketBase({ env })
  try {
    const su = client(inst.url)
    await su.superuser()
    const s3 = (await su.req("GET", "/api/settings")).json.backups.s3
    assert.equal(s3.enabled, true)
    assert.equal(s3.bucket, "zth-backups")
    assert.equal(s3.region, "eu-central-1")
    assert.equal(s3.endpoint, "https://s3.example.test")
    assert.equal(s3.accessKey, "AKIA-TEST")
    assert.equal(s3.forcePathStyle, true)
  } finally {
    await inst.stop()
  }
})

test("Urlaub: nur für die eigene Person, Ende nicht vor Beginn, höchstens ein Jahr", async () => {
  const V = "/api/collections/core_vacations/records"
  const a = client(pb.url)
  const ua = (await a.signup("urlaub-a@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("urlaub-b@example.test")).user
  const v = (over = {}) => ({ user: ua.id, from: "2026-12-20", to: "2026-12-27", changed: 1, ...over })

  const ok = await a.req("POST", V, v())
  assert.equal(ok.status, 200, JSON.stringify(ok.json))
  assert.equal((await a.req("POST", V, v({ from: "2026-12-20", to: "2026-12-20" }))).status, 200)
  assert.equal((await a.req("POST", V, v({ to: "2026-12-19" }))).status, 400)
  assert.equal((await a.req("POST", V, v({ to: "2027-12-21" }))).status, 400)
  assert.equal((await a.req("POST", V, v({ from: "20.12.2026" }))).status, 400)
  assert.notEqual((await a.req("POST", V, v({ user: ub.id }))).status, 200)
  assert.equal((await a.req("PATCH", `${V}/${ok.json.id}`, { to: "2026-12-01", changed: 2 })).status, 400)
  assert.equal((await a.req("PATCH", `${V}/${ok.json.id}`, { to: "2026-12-30", changed: 2 })).status, 200)
  assert.equal((await b.req("GET", V)).json.items.length, 0)
  assert.equal((await b.req("GET", `${V}/${ok.json.id}`)).status, 404)
  assert.equal((await b.req("PATCH", `${V}/${ok.json.id}`, { to: "2026-12-31" })).status, 404)
  assert.equal((await b.req("DELETE", `${V}/${ok.json.id}`)).status, 404)
  assert.equal((await a.req("DELETE", `${V}/${ok.json.id}`)).status, 204)
})

test("Erinnerungen: Versand läuft jede Minute als Cron-Job", async () => {
  const su = client(pb.url)
  await su.superuser()
  const r = await su.req("GET", "/api/crons")
  assert.equal(r.status, 200)
  assert.deepEqual(r.json.find((j) => j.id === "zth_push"), { id: "zth_push", expression: "* * * * *" })
})

test("Datenschutz: Betreiber trägt ein Admin ein, lesen dürfen alle Angemeldeten", async () => {
  const { c: admin } = await userViaSuperuser(pb.url, "betreiber-admin@example.test", { role: "admin" })
  const u = client(pb.url)
  await u.signup("betreiber-user@example.test")
  assert.deepEqual((await u.req("GET", "/api/core/operator")).json, { name: "", contact: "" })
  assert.equal((await client(pb.url).req("GET", "/api/core/operator")).status, 401)

  const s = (await admin.req("GET", "/api/collections/core_settings/records?filter=" + encodeURIComponent("key = 'operator'"))).json.items[0]
  const S = `/api/collections/core_settings/records/${s.id}`
  assert.equal((await admin.req("PATCH", S, { value: { name: "x".repeat(201), contact: "" } })).status, 400)
  assert.equal((await admin.req("PATCH", S, { value: { name: "A", evil: "B" } })).status, 400)
  assert.equal((await admin.req("PATCH", S, { value: ["A"] })).status, 400)
  assert.equal((await u.req("PATCH", S, { value: { name: "Ich", contact: "" } })).status, 404)
  const ok = await admin.req("PATCH", S, { value: { name: "Familie Muster", contact: "betrieb@example.test" } })
  assert.equal(ok.status, 200, JSON.stringify(ok.json))
  assert.deepEqual((await u.req("GET", "/api/core/operator")).json, { name: "Familie Muster", contact: "betrieb@example.test" })
})

test("Haftungshinweis: Bestätigung im Profil", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("hinweis@example.test")).user
  const P = "/api/collections/core_profiles/records"
  const r = await a.req("POST", P, { id: ua.id, user: ua.id, disclaimer_at: 1797000000000, changed: 1 })
  assert.equal(r.status, 200, JSON.stringify(r.json))
  assert.equal(r.json.disclaimer_at, 1797000000000)
  assert.equal((await a.req("PATCH", `${P}/${ua.id}`, { disclaimer_at: -1, changed: 2 })).status, 400)
})
