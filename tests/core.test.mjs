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

test("Health-Check, Startseite und Manifest", async () => {
  assert.equal((await fetch(pb.url + "/api/health")).status, 200)
  const home = await fetch(pb.url + "/")
  assert.equal(home.status, 200)
  assert.match(await home.text(), /<div id="app">/)
  const manifest = await (await fetch(pb.url + "/manifest.webmanifest")).json()
  assert.equal(manifest.name, "Zero to Hero Health")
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
