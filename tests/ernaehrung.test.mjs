// Backend-Tests des Moduls Ernährung gegen eine echte PocketBase (PB_BIN).
// Open Food Facts wird durch einen lokalen Testserver ersetzt (ZTH_OFF_URL).
import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { execFile } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"
import { startPocketBase, client, SUPERUSER } from "./helpers.mjs"
import { mapFdcFood } from "../modules/ernaehrung/scripts/usda-map.mjs"

const PRODUCT = {
  status: 1,
  product: {
    product_name_de: "Haferdrink",
    brands: "Testmarke, Andere",
    quantity: "1 l",
    nutriments: { "energy-kcal_100g": 46, proteins_100g: 1, fat_100g: 1.5, carbohydrates_100g: 6.7, sugars_100g: 3.3, fiber_100g: 0.8, salt_100g: 0.1 },
    allergens_tags: ["en:gluten"],
    ingredients_analysis_tags: ["en:vegan", "en:vegetarian"],
    nutriscore_grade: "b",
  },
}

let off, offUrl, pb
const calls = []
before(async () => {
  off = createServer((req, res) => {
    calls.push({ url: req.url, ua: req.headers["user-agent"] })
    const code = (req.url.match(/product\/(\d+)\.json/) || [])[1]
    res.setHeader("Content-Type", "application/json")
    if (req.url.startsWith("/cgi/search.pl")) {
      const terms = new URL(req.url, "http://x").searchParams.get("search_terms")
      if (terms !== "hafer drink") return res.end(JSON.stringify({ count: 0, products: [] }))
      return res.end(
        JSON.stringify({
          count: 4,
          products: [
            { code: "4000000000011", ...PRODUCT.product, product_name_de: "Haferdrink Barista" },
            { code: "4000000000012", product_name: "Ohne Werte", nutriments: {} },
            { code: "abc", ...PRODUCT.product },
            { code: "4000000000001", ...PRODUCT.product, product_name_de: "Neuer Name aus der Suche" },
          ],
        }),
      )
    }
    if (code === "4000000000001") return res.end(JSON.stringify(PRODUCT))
    if (code === "4000000000002") return res.end(JSON.stringify({ status: 1, product: { product_name: "Ohne Werte", nutriments: {} } }))
    res.statusCode = 404
    res.end(JSON.stringify({ status: 0 }))
  })
  await new Promise((r) => off.listen(0, "127.0.0.1", r))
  offUrl = `http://127.0.0.1:${off.address().port}`
  pb = await startPocketBase({ env: { ZTH_OPEN_SIGNUP: "true", ZTH_OFF_URL: offUrl, ZTH_OFF_USER_AGENT: "ZTH-Test/1.0" } })
})
after(async () => {
  await pb?.stop()
  off?.close()
})

const F = "/api/collections/ernaehrung_foods/records"
const own = (user, over = {}) => ({ user, name: "Mein Müsli", source: "custom", unit: "g", kcal: 380, protein: 10, fat: 8, carbs: 60, changed: 1, ...over })

test("Katalog für alle lesbar, eigene Lebensmittel nur für die eigene Person", async () => {
  const su = client(pb.url)
  await su.superuser()
  assert.equal((await su.req("POST", F, { user: "", name: "Apfel, roh", source: "usda", source_ref: "1", unit: "g", kcal: 52 })).status, 200)

  const a = client(pb.url)
  const ua = (await a.signup("food-a@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("food-b@example.test")).user

  const mine = await a.req("POST", F, own(ua.id))
  assert.equal(mine.status, 200)
  // Katalog-Einträge legt nur der Server an
  assert.notEqual((await a.req("POST", F, own("", { source: "usda" }))).status, 200)
  assert.notEqual((await a.req("POST", F, own(ua.id, { source: "off" }))).status, 200)
  assert.notEqual((await a.req("POST", F, own(ub.id))).status, 200)

  const listA = (await a.req("GET", `${F}?perPage=200`)).json.items.map((f) => f.name).sort()
  const listB = (await b.req("GET", `${F}?perPage=200`)).json.items.map((f) => f.name)
  assert.ok(listA.includes("Apfel, roh") && listA.includes("Mein Müsli"))
  assert.ok(listB.includes("Apfel, roh"))
  assert.ok(!listB.includes("Mein Müsli"))
  assert.equal((await b.req("GET", `${F}/${mine.json.id}`)).status, 404)
  assert.equal((await b.req("PATCH", `${F}/${mine.json.id}`, { name: "x" })).status, 404)
  assert.equal((await b.req("DELETE", `${F}/${mine.json.id}`)).status, 404)

  // Katalog ist für Nutzer schreibgeschützt
  const apple = (await a.req("GET", `${F}?filter=${encodeURIComponent('name="Apfel, roh"')}`)).json.items[0]
  assert.notEqual((await a.req("PATCH", `${F}/${apple.id}`, { kcal: 1 })).status, 200)
  assert.notEqual((await a.req("DELETE", `${F}/${apple.id}`)).status, 204)
  // eigene Fassung des Katalog-Eintrags
  const copy = await a.req("POST", F, own(ua.id, { name: "Apfel, roh", kcal: 50, based_on: apple.id }))
  assert.equal(copy.status, 200)
  // Grenzen
  assert.equal((await a.req("POST", F, own(ua.id, { kcal: 1001 }))).status, 400)
  assert.equal((await a.req("POST", F, own(ua.id, { barcode: "12ab" }))).status, 400)

  // Export enthält eigene Lebensmittel, nicht den Katalog
  const ex = (await a.req("GET", "/api/core/export")).json
  assert.deepEqual(ex.tables.ernaehrung_foods.map((f) => f.name).sort(), ["Apfel, roh", "Mein Müsli"])
  assert.ok(ex.tables.ernaehrung_foods.every((f) => f.user === ua.id))
})

test("Barcode: über den eigenen Server zu Open Food Facts, Ergebnis landet im Katalog", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("scan-a@example.test")).user
  assert.equal((await client(pb.url).req("GET", "/api/ernaehrung/barcode/4000000000001")).status, 401)
  assert.equal((await a.req("GET", "/api/ernaehrung/barcode/12ab")).status, 400)

  calls.length = 0
  const r = await a.req("GET", "/api/ernaehrung/barcode/4000000000001")
  assert.equal(r.status, 200)
  assert.equal(r.json.name, "Haferdrink")
  assert.equal(r.json.brand, "Testmarke")
  assert.equal(r.json.unit, "ml")
  assert.equal(r.json.kcal, 46)
  assert.equal(r.json.user, "")
  assert.equal(r.json.source, "off")
  assert.equal(r.json.veg, "vegan")
  assert.deepEqual(r.json.allergens, ["gluten"])
  assert.equal(r.json.nutriscore, "b")
  assert.equal(calls.length, 1)
  assert.equal(calls[0].ua, "ZTH-Test/1.0")

  // zweiter Abruf kommt aus dem Katalog
  const b = client(pb.url)
  await b.signup("scan-b@example.test")
  assert.equal((await b.req("GET", "/api/ernaehrung/barcode/4000000000001")).json.id, r.json.id)
  assert.equal(calls.length, 1)

  // eigenes Lebensmittel mit demselben Barcode hat Vorrang
  const mine = await a.req("POST", F, own(ua.id, { name: "Mein Haferdrink", barcode: "4000000000001" }))
  assert.equal(mine.status, 200)
  assert.equal((await a.req("GET", "/api/ernaehrung/barcode/4000000000001")).json.name, "Mein Haferdrink")
  assert.equal((await b.req("GET", "/api/ernaehrung/barcode/4000000000001")).json.name, "Haferdrink")

  assert.equal((await a.req("GET", "/api/ernaehrung/barcode/4000000000009")).status, 404)
  assert.equal((await a.req("GET", "/api/ernaehrung/barcode/4000000000002")).status, 404)
})

test("Textsuche bei Open Food Facts: über den eigenen Server, Treffer im Katalog, Limit je Minute", async () => {
  const a = client(pb.url)
  await a.signup("offsearch-a@example.test")
  const S = "/api/ernaehrung/off-search"
  assert.equal((await client(pb.url).req("GET", `${S}?q=hafer`)).status, 401)
  assert.equal((await a.req("GET", `${S}?q=h`)).status, 400)

  // Katalog-Eintrag mit demselben Barcode besteht schon und bleibt unverändert
  const known = await a.req("GET", "/api/ernaehrung/barcode/4000000000001")
  assert.equal(known.status, 200)

  calls.length = 0
  const r = await a.req("GET", `${S}?q=${encodeURIComponent("  hafer   drink ")}`)
  assert.equal(r.status, 200)
  assert.deepEqual(r.json.items.map((f) => f.name), ["Haferdrink Barista", "Haferdrink"])
  assert.equal(r.json.items[1].id, known.json.id)
  assert.ok(r.json.items.every((f) => f.user === "" && f.source === "off"))
  assert.equal(calls.length, 1)
  assert.equal(calls[0].ua, "ZTH-Test/1.0")
  assert.match(calls[0].url, /search_simple=1/)

  // Treffer sind danach in der normalen Katalogsuche
  const list = await a.req("GET", `${F}?filter=${encodeURIComponent('name ~ "Barista"')}`)
  assert.deepEqual(list.json.items.map((f) => f.barcode), ["4000000000011"])

  // ohne Treffer: leere Liste
  assert.deepEqual((await a.req("GET", `${S}?q=nichts`)).json.items, [])

  // höchstens 8 Suchen je Minute für die ganze Instanz (Open Food Facts erlaubt 10)
  const statuses = []
  for (let i = 0; i < 8; i++) statuses.push((await a.req("GET", `${S}?q=nichts`)).status)
  assert.ok(statuses.includes(429))
  assert.equal(calls.length, 8)
})

test("Barcode: Modul abgeschaltet heißt keine Anfrage an Open Food Facts", async () => {
  const su = client(pb.url)
  await su.superuser()
  const on = await su.req("POST", "/api/collections/core_modules/records", { module: "ernaehrung", enabled: false })
  assert.equal(on.status, 200)
  const a = client(pb.url)
  await a.signup("scan-off@example.test")
  calls.length = 0
  assert.equal((await a.req("GET", "/api/ernaehrung/barcode/4000000000003")).status, 403)
  assert.equal(calls.length, 0)
  await su.req("DELETE", `/api/collections/core_modules/records/${on.json.id}`)
})

test("USDA: Umrechnung (Salz aus Natrium, kJ ignoriert, ohne Energie übersprungen)", () => {
  const food = mapFdcFood({
    fdcId: 123,
    description: "Apples, raw",
    foodNutrients: [
      { nutrient: { number: "208", unitName: "kJ" }, amount: 218 },
      { nutrient: { number: "208", unitName: "kcal" }, amount: 52.4 },
      { nutrient: { number: "203" }, amount: 0.26 },
      { nutrient: { number: "307" }, amount: 1 },
    ],
  })
  assert.equal(food.kcal, 52)
  assert.equal(food.protein, 0.26)
  assert.equal(food.salt, 0) // 1 mg Natrium × 2,5 = 0,0025 g
  assert.equal(food.source, "usda")
  assert.equal(food.source_ref, "123")
  assert.equal(food.user, "")
  assert.equal(mapFdcFood({ fdcId: 1, description: "Ohne Energie", foodNutrients: [] }), null)
})

test("USDA: Import-Skript legt Katalog-Einträge an und aktualisiert sie beim zweiten Lauf", async () => {
  const dir = mkdtempSync(join(tmpdir(), "zth-usda-"))
  const file = join(dir, "fdc.json")
  const data = (kcal) => ({
    FoundationFoods: [
      { fdcId: 900001, description: "Lentils, dry", foodNutrients: [{ nutrient: { number: "208", unitName: "kcal" }, amount: kcal }, { nutrient: { number: "203" }, amount: 24.6 }] },
      { fdcId: 900002, description: "No energy", foodNutrients: [] },
    ],
  })
  const script = new URL("../modules/ernaehrung/scripts/import-usda.mjs", import.meta.url).pathname
  const env = { ...process.env, ZTH_URL: pb.url, ZTH_SUPERUSER_EMAIL: SUPERUSER.email, ZTH_SUPERUSER_PASSWORD: SUPERUSER.password }
  writeFileSync(file, JSON.stringify(data(352)))
  const first = await promisify(execFile)("node", [script, file], { env })
  assert.match(first.stdout, /1 neu, 0 aktualisiert, 1 ohne Energieangabe/)
  writeFileSync(file, JSON.stringify(data(353)))
  const second = await promisify(execFile)("node", [script, file], { env })
  assert.match(second.stdout, /0 neu, 1 aktualisiert/)

  const u = client(pb.url)
  await u.signup("usda-reader@example.test")
  const items = (await u.req("GET", `${F}?filter=${encodeURIComponent('source_ref="900001"')}`)).json.items
  assert.equal(items.length, 1)
  assert.equal(items[0].kcal, 353)
  assert.equal(items[0].user, "")
})

test("BLS: Datei lesen und umwandeln (Kopfzeile wie BLS 4.0, Werte erfunden)", async () => {
  const { readRows, colIndex } = await import("../modules/ernaehrung/scripts/xlsx.mjs")
  const { blsColumns, mapBlsRow, blsNumber } = await import("../modules/ernaehrung/scripts/bls-map.mjs")
  assert.equal(colIndex("A1"), 0)
  assert.equal(colIndex("AA12"), 26)
  assert.equal(blsNumber("<LOD"), 0)
  assert.equal(blsNumber("-"), 0)
  assert.equal(blsNumber("x"), null)
  const rows = readRows(new URL("./fixtures/bls-test.xlsx", import.meta.url).pathname)
  const cols = blsColumns(rows.next().value)
  const out = [...rows].map((r) => mapBlsRow(r, cols))
  assert.deepEqual(out[0], {
    user: "", name: "Testbrot & Körner <hell>", brand: "", barcode: "", source: "bls", source_ref: "Z000001", unit: "g",
    kcal: 250, changed: out[0].changed, protein: 8.5, fat: 0, carbs: 45.25, sugar: 0, fiber: 6, salt: 1,
  })
  assert.equal(out[1].name, "Testkäse")
  assert.equal(out[1].fiber, 0)
  assert.equal(out[2], null)
  assert.throws(() => blsColumns(["BLS Code", "Lebensmittelbezeichnung"]), /Spalten fehlen/)
})

test("BLS: Import-Skript legt Katalog-Einträge an, zweiter Lauf aktualisiert", async () => {
  const script = new URL("../modules/ernaehrung/scripts/import-bls.mjs", import.meta.url).pathname
  const file = new URL("./fixtures/bls-test.xlsx", import.meta.url).pathname
  const env = { ...process.env, ZTH_URL: pb.url, ZTH_SUPERUSER_EMAIL: SUPERUSER.email, ZTH_SUPERUSER_PASSWORD: SUPERUSER.password }
  const first = await promisify(execFile)("node", [script, file], { env })
  assert.match(first.stdout, /2 neu, 0 aktualisiert, 1 ohne Code, Name oder Energie/)
  const second = await promisify(execFile)("node", [script, file], { env })
  assert.match(second.stdout, /0 neu, 2 aktualisiert/)
  const u = client(pb.url)
  await u.signup("bls-reader@example.test")
  const items = (await u.req("GET", `${F}?filter=${encodeURIComponent('source="bls"')}&sort=source_ref`)).json.items
  assert.deepEqual(items.map((f) => [f.source_ref, f.name, f.kcal, f.user]), [["Z000001", "Testbrot & Körner <hell>", 250, ""], ["Z000002", "Testkäse", 380, ""]])
  // falscher Zugang: Abbruch mit Meldung
  await assert.rejects(promisify(execFile)("node", [script, file], { env: { ...env, ZTH_SUPERUSER_PASSWORD: "falsch" } }), /Superuser/)
})

const E = "/api/collections/ernaehrung_entries/records"
const FAV = "/api/collections/ernaehrung_favorites/records"
const M = "/api/collections/core_metrics/records"
const entry = (user, over = {}) => ({ user, name: "Brot", date: "2026-12-14", meal: "breakfast", amount: 50, unit: "g", kcal: 120, changed: 1, ...over })
const kcalOf = async (c, date) => {
  const items = (await c.req("GET", `${M}?filter=${encodeURIComponent(`key="ernaehrung.kcal" && date="${date}"`)}`)).json.items
  return items.length ? items[0].value : null
}

test("Einträge und Favoriten nur für die eigene Person", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("entry-a@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("entry-b@example.test")).user

  const e1 = await a.req("POST", E, entry(ua.id))
  assert.equal(e1.status, 200)
  assert.notEqual((await a.req("POST", E, entry(ub.id))).status, 200)
  assert.equal((await b.req("GET", E)).json.items.length, 0)
  assert.equal((await b.req("GET", `${E}/${e1.json.id}`)).status, 404)
  assert.equal((await b.req("PATCH", `${E}/${e1.json.id}`, { kcal: 1 })).status, 404)
  assert.equal((await b.req("DELETE", `${E}/${e1.json.id}`)).status, 404)
  assert.notEqual((await a.req("PATCH", `${E}/${e1.json.id}`, { user: ub.id })).status, 200)
  // lokaler Kalendertag als Text, keine Zeitangabe
  assert.equal((await a.req("POST", E, entry(ua.id, { date: "2026-12-14T10:00:00Z" }))).status, 400)
  assert.equal((await a.req("POST", E, entry(ua.id, { meal: "brunch" }))).status, 400)

  const apple = (await a.req("GET", `${F}?filter=${encodeURIComponent('name="Apfel, roh"')}`)).json.items[0]
  const fav = await a.req("POST", FAV, { user: ua.id, food: apple.id, changed: 1 })
  assert.equal(fav.status, 200)
  assert.notEqual((await b.req("POST", FAV, { user: ua.id, food: apple.id, changed: 1 })).status, 200)
  assert.equal((await b.req("GET", FAV)).json.items.length, 0)
  assert.equal((await b.req("DELETE", `${FAV}/${fav.json.id}`)).status, 404)

  // Export enthält die eigenen Einträge und Favoriten
  const exp = (await a.req("GET", "/api/core/export")).json
  const tables = exp.tables || exp
  assert.equal(tables.ernaehrung_entries.length, 1)
  assert.equal(tables.ernaehrung_favorites.length, 1)
})

test("Kennzahl ernaehrung.kcal folgt jeder Änderung der Einträge eines Tages", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("metric-a@example.test")).user
  const b = client(pb.url)
  await b.signup("metric-b@example.test")

  const e1 = (await a.req("POST", E, entry(ua.id, { kcal: 120.4 }))).json
  assert.equal(await kcalOf(a, "2026-12-14"), 120)
  const e2 = (await a.req("POST", E, entry(ua.id, { name: "Schnelleintrag", amount: 0, unit: "", kcal: 300, meal: "lunch" }))).json
  assert.equal(await kcalOf(a, "2026-12-14"), 420)
  assert.equal(await kcalOf(b, "2026-12-14"), null)

  await a.req("PATCH", `${E}/${e2.id}`, { kcal: 350, changed: 2 })
  assert.equal(await kcalOf(a, "2026-12-14"), 470)
  // Tag geändert: beide Tage neu
  await a.req("PATCH", `${E}/${e2.id}`, { date: "2026-12-13", changed: 3 })
  assert.equal(await kcalOf(a, "2026-12-14"), 120)
  assert.equal(await kcalOf(a, "2026-12-13"), 350)
  await a.req("DELETE", `${E}/${e2.id}`)
  assert.equal(await kcalOf(a, "2026-12-13"), null)
  await a.req("DELETE", `${E}/${e1.id}`)
  assert.equal(await kcalOf(a, "2026-12-14"), null)
})

test("Selbst gekocht: Rezept am eigenen Lebensmittel, Kennzahl ernaehrung.selbstgekocht zählt Mahlzeiten", async () => {
  const a = client(pb.url)
  const ua = (await a.signup("cook-a@example.test")).user
  const b = client(pb.url)
  await b.signup("cook-b@example.test")
  const cookedOf = async (c, date) => {
    const items = (await c.req("GET", `${M}?filter=${encodeURIComponent(`key="ernaehrung.selbstgekocht" && date="${date}"`)}`)).json.items
    return items.length ? items[0].value : null
  }

  const recipe = { items: [{ food: "", name: "Linsen", amount: 200, unit: "g", kcal: 330, protein: 24, fat: 1.5, carbs: 49, sugar: 0, fiber: 17, salt: 0 }], cooked_g: 600 }
  const soup = await a.req("POST", F, own(ua.id, { name: "Linsensuppe", kcal: 110, protein: 8, fat: 0.5, carbs: 16.33, recipe }))
  assert.equal(soup.status, 200)
  assert.deepEqual(soup.json.recipe, recipe)
  // fremde Rezepte bleiben unsichtbar
  assert.equal((await b.req("GET", `${F}/${soup.json.id}`)).status, 404)

  const e1 = (await a.req("POST", E, entry(ua.id, { food: soup.json.id, name: "Linsensuppe", meal: "lunch", amount: 300, kcal: 330, homemade: true }))).json
  assert.equal(e1.homemade, true)
  assert.equal(await cookedOf(a, "2026-12-14"), 1)
  // gleiche Mahlzeit zählt einmal, nicht gekochte Einträge zählen nicht
  await a.req("POST", E, entry(ua.id, { meal: "lunch", homemade: true }))
  await a.req("POST", E, entry(ua.id, { meal: "breakfast" }))
  assert.equal(await cookedOf(a, "2026-12-14"), 1)
  const e3 = (await a.req("POST", E, entry(ua.id, { meal: "dinner", homemade: true }))).json
  assert.equal(await cookedOf(a, "2026-12-14"), 2)
  assert.equal(await cookedOf(b, "2026-12-14"), null)
  // Markierung entfernt und Eintrag gelöscht: Kennzahl folgt
  await a.req("PATCH", `${E}/${e3.id}`, { homemade: false, changed: 2 })
  assert.equal(await cookedOf(a, "2026-12-14"), 1)
  for (const r of (await a.req("GET", `${E}?filter=${encodeURIComponent('homemade=true')}`)).json.items) await a.req("DELETE", `${E}/${r.id}`)
  assert.equal(await cookedOf(a, "2026-12-14"), null)
  assert.ok((await kcalOf(a, "2026-12-14")) > 0)
})

test("Einträge: Modul abgeschaltet heißt keine neuen Einträge; Konto löschen entfernt alles", async () => {
  const su = client(pb.url)
  await su.superuser()
  const a = client(pb.url)
  const ua = (await a.signup("entry-del@example.test", "passwort-12345")).user
  assert.equal((await a.req("POST", E, entry(ua.id))).status, 200)

  const off = await su.req("POST", "/api/collections/core_modules/records", { module: "ernaehrung", enabled: false })
  assert.equal((await a.req("POST", E, entry(ua.id))).status, 403)
  await su.req("DELETE", `/api/collections/core_modules/records/${off.json.id}`)

  assert.equal((await a.req("DELETE", `/api/collections/users/records/${ua.id}`)).status, 204)
  const left = async (c) => (await su.req("GET", `/api/collections/${c}/records?filter=${encodeURIComponent(`user="${ua.id}"`)}`)).json.items.length
  assert.equal(await left("ernaehrung_entries"), 0)
  assert.equal(await left("core_metrics"), 0)
})

test("Einstellungen: eine pro Person, ID = Person, nur für die eigene Person", async () => {
  const S = "/api/collections/ernaehrung_settings/records"
  const a = client(pb.url)
  const ua = (await a.signup("settings-a@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("settings-b@example.test")).user

  assert.notEqual((await a.req("POST", S, { id: "abcdefghijklmno", user: ua.id })).status, 200)
  assert.notEqual((await a.req("POST", S, { id: ub.id, user: ub.id })).status, 200)
  const ok = await a.req("POST", S, { id: ua.id, user: ua.id, pace: 0.5, diet: "vegetarian", avoid: ["milk", "Koriander"], changed: 1 })
  assert.equal(ok.status, 200)
  assert.notEqual((await a.req("POST", S, { id: ua.id, user: ua.id })).status, 200)
  assert.equal((await a.req("PATCH", `${S}/${ua.id}`, { avoid: [1, 2], changed: 2 })).status, 400)
  assert.equal((await a.req("PATCH", `${S}/${ua.id}`, { pace: 2, changed: 2 })).status, 400)
  assert.equal((await a.req("PATCH", `${S}/${ua.id}`, { kcal_goal: 1800, plan_start: "2026-12-14", changed: 2 })).status, 200)
  // Anteil des Trainingsverbrauchs: nur die festen Stufen, leer = Standard
  assert.equal((await a.req("GET", `${S}/${ua.id}`)).json.exercise_share, "")
  assert.equal((await a.req("PATCH", `${S}/${ua.id}`, { exercise_share: "33", changed: 3 })).status, 400)
  assert.equal((await a.req("PATCH", `${S}/${ua.id}`, { exercise_share: "0", changed: 3 })).status, 200)
  // Ausgangs- und Wunschgewicht für den Fortschritt auf dem Dashboard (Entscheidung 47)
  assert.equal((await a.req("GET", `${S}/${ua.id}`)).json.goal_start_kg, 0)
  assert.equal((await a.req("PATCH", `${S}/${ua.id}`, { goal_start_kg: 600, changed: 4 })).status, 400)
  assert.equal((await a.req("PATCH", `${S}/${ua.id}`, { goal_start_kg: 92.4, goal_target_kg: 80, changed: 4 })).status, 200)
  assert.equal((await a.req("GET", `${S}/${ua.id}`)).json.goal_target_kg, 80)
  assert.equal((await b.req("PATCH", `${S}/${ua.id}`, { goal_start_kg: 50 })).status, 404)
  assert.equal((await b.req("GET", `${S}/${ua.id}`)).status, 404)
  assert.equal((await b.req("PATCH", `${S}/${ua.id}`, { pace: 0.25 })).status, 404)
  assert.equal((await b.req("GET", S)).json.items.length, 0)
  const exp = (await a.req("GET", "/api/core/export")).json
  assert.equal((exp.tables || exp).ernaehrung_settings[0].diet, "vegetarian")
})

test("Wasser und Fasten: nur eigene Person, Kennzahl ernaehrung.wasser_ml, Ende nach Beginn", async () => {
  const W = "/api/collections/ernaehrung_water/records"
  const FA = "/api/collections/ernaehrung_fasts/records"
  const a = client(pb.url)
  const ua = (await a.signup("water-a@example.test")).user
  const b = client(pb.url)
  const ub = (await b.signup("water-b@example.test")).user
  const wasser = async (c, date) => {
    const items = (await c.req("GET", `${M}?filter=${encodeURIComponent(`key="ernaehrung.wasser_ml" && date="${date}"`)}`)).json.items
    return items.length ? items[0].value : null
  }

  const g1 = (await a.req("POST", W, { user: ua.id, date: "2026-12-14", ml: 250, changed: 1 })).json
  await a.req("POST", W, { user: ua.id, date: "2026-12-14", ml: 500, changed: 1 })
  assert.equal(await wasser(a, "2026-12-14"), 750)
  assert.notEqual((await a.req("POST", W, { user: ub.id, date: "2026-12-14", ml: 250 })).status, 200)
  assert.equal((await a.req("POST", W, { user: ua.id, date: "2026-12-14", ml: 0 })).status, 400)
  assert.equal((await b.req("GET", W)).json.items.length, 0)
  assert.equal((await b.req("DELETE", `${W}/${g1.id}`)).status, 404)
  await a.req("DELETE", `${W}/${g1.id}`)
  assert.equal(await wasser(a, "2026-12-14"), 500)
  assert.equal(await wasser(b, "2026-12-14"), null)

  const start = Date.parse("2026-12-14T19:00:00Z")
  const f = await a.req("POST", FA, { user: ua.id, date: "2026-12-14", start, end: 0, goal_hours: 16, changed: 1 })
  assert.equal(f.status, 200)
  assert.equal((await a.req("PATCH", `${FA}/${f.json.id}`, { end: start - 1, changed: 2 })).status, 400)
  assert.equal((await a.req("PATCH", `${FA}/${f.json.id}`, { end: start + 16 * 3600000, changed: 2 })).status, 200)
  assert.equal((await b.req("GET", `${FA}/${f.json.id}`)).status, 404)
  assert.notEqual((await a.req("POST", FA, { user: ub.id, date: "2026-12-14", start })).status, 200)
})

test("Alle Tabellen des Moduls: user mit cascadeDelete, changed, im Export und beim Löschen erfasst", async () => {
  const su = client(pb.url)
  await su.superuser()
  const cols = (await su.req("GET", `/api/collections?perPage=200&filter=${encodeURIComponent('name~"ernaehrung_%"')}`)).json.items
  const names = cols.map((c) => c.name).sort()
  // neue Tabelle: hier eintragen und unten einen Datensatz anlegen
  assert.deepEqual(names, ["ernaehrung_entries", "ernaehrung_fasts", "ernaehrung_favorites", "ernaehrung_foods", "ernaehrung_settings", "ernaehrung_water"])
  for (const c of cols) {
    const user = c.fields.find((f) => f.name === "user")
    assert.ok(user?.cascadeDelete, `${c.name}: user mit cascadeDelete`)
    assert.ok(c.fields.some((f) => f.name === "changed" && f.type === "number"), `${c.name}: changed`)
    for (const rule of ["listRule", "viewRule", "updateRule", "deleteRule"]) assert.match(c[rule] ?? "", /@request\.auth\.id/, `${c.name}: ${rule}`)
  }

  const a = client(pb.url)
  const ua = (await a.signup("alle-tabellen@example.test")).user
  const food = (await a.req("POST", F, own(ua.id))).json
  const created = [
    await a.req("POST", E, entry(ua.id, { food: food.id })),
    await a.req("POST", FAV, { user: ua.id, food: food.id, changed: 1 }),
    await a.req("POST", "/api/collections/ernaehrung_settings/records", { id: ua.id, user: ua.id, pace: 0.5, diet: "mixed", changed: 1 }),
    await a.req("POST", "/api/collections/ernaehrung_water/records", { user: ua.id, date: "2026-12-14", ml: 250, changed: 1 }),
    await a.req("POST", "/api/collections/ernaehrung_fasts/records", { user: ua.id, date: "2026-12-14", start: 1, end: 0, goal_hours: 16, changed: 1 }),
  ]
  for (const r of created) assert.equal(r.status, 200, JSON.stringify(r.json))

  const exp = (await a.req("GET", "/api/core/export")).json
  const tables = exp.tables || exp
  for (const n of names) assert.equal(tables[n]?.length, 1, `Export: ${n}`)

  assert.equal((await a.req("DELETE", `/api/collections/users/records/${ua.id}`)).status, 204)
  for (const n of [...names, "core_metrics"]) {
    const left = (await su.req("GET", `/api/collections/${n}/records?filter=${encodeURIComponent(`user="${ua.id}"`)}`)).json.items.length
    assert.equal(left, 0, `nach dem Löschen: ${n}`)
  }
})
