/// <reference path="../pb_data/types.d.ts" />

// Server-Teil des Moduls Ernährung. Wird von scripts/server-dirs.mjs nach pb_hooks kopiert;
// gemeinsamer Code liegt dort unter ${__hooks}/ernaehrung/.

// ---------------------------------------------------------------------------
// Katalog beim Start aus der Katalog-Datei übernehmen (BLS, USDA aus dem Ordner katalog/).
// ---------------------------------------------------------------------------
// Beim Start versuchen; auf einer neuen Instanz fehlen die Tabellen dann noch (Migrationen laufen
// erst danach), deshalb noch einmal jede Minute, bis es einmal geklappt hat.
onBootstrap((e) => {
  e.next()
  require(`${__hooks}/ernaehrung/katalog.js`).run(e.app, `${__hooks}/ernaehrung/katalog.json`)
})
cronAdd("ernaehrung_katalog", "* * * * *", () => {
  require(`${__hooks}/ernaehrung/katalog.js`).run($app, `${__hooks}/ernaehrung/katalog.json`)
})

// ---------------------------------------------------------------------------
// Barcode: erst eigenes Lebensmittel, dann Katalog, dann Open Food Facts über diesen Server
// (Regel 6: das Gerät spricht nie direkt mit Open Food Facts). Treffer landen im Katalog.
// GET /api/ernaehrung/barcode/{code}
// ---------------------------------------------------------------------------
routerAdd("GET", "/api/ernaehrung/barcode/{code}", (e) => {
  if (!require(`${__hooks}/lib/core.js`).moduleEnabled(e.app, "ernaehrung")) {
    throw new ForbiddenError("Das Modul Ernährung ist auf dieser Instanz abgeschaltet.")
  }
  const { isValidBarcode, mapProduct, FIELDS } = require(`${__hooks}/ernaehrung/off.js`)
  const code = e.request.pathValue("code")
  if (!isValidBarcode(code)) throw new BadRequestError("Ungültiger Barcode.")

  const findLocal = () => {
    try {
      return e.app.findFirstRecordByFilter("ernaehrung_foods", "barcode = {:c} && user = {:u}", { c: code, u: e.auth.id })
    } catch (_) {}
    try {
      return e.app.findFirstRecordByFilter("ernaehrung_foods", "barcode = {:c} && user = ''", { c: code })
    } catch (_) {}
    return null
  }
  const local = findLocal()
  if (local) return e.json(200, local)

  if (String($os.getenv("ZTH_OFF_DISABLED") || "").toLowerCase() === "true") {
    throw new NotFoundError("Produkt nicht gefunden.")
  }
  const base = String($os.getenv("ZTH_OFF_URL") || "https://world.openfoodfacts.org").replace(/\/+$/, "")
  const ua = String(
    $os.getenv("ZTH_OFF_USER_AGENT") || "ZeroToHeroHealth/0.1 (self-hosted; https://github.com/ZEN-ZER0-NULL/zerotohero-health)",
  )
  let res
  try {
    res = $http.send({
      url: base + "/api/v2/product/" + code + ".json?fields=" + FIELDS,
      method: "GET",
      headers: { "User-Agent": ua, Accept: "application/json" },
      timeout: 10,
    })
  } catch (_) {
    throw new ApiError(502, "Open Food Facts ist gerade nicht erreichbar.")
  }
  if (res.statusCode === 404) throw new NotFoundError("Produkt nicht gefunden.")
  if (res.statusCode !== 200 || !res.json) throw new ApiError(502, "Open Food Facts ist gerade nicht erreichbar.")
  if (res.json.status !== 1 && res.json.status !== "success") throw new NotFoundError("Produkt nicht gefunden.")

  const data = mapProduct(res.json.product, code)
  if (!data) throw new NotFoundError("Produkt ohne Nährwerte gefunden.")
  const record = new Record(e.app.findCollectionByNameOrId("ernaehrung_foods"))
  record.load(data)
  try {
    e.app.save(record)
  } catch (err) {
    // gleichzeitige Anfrage hat das Produkt schon gespeichert
    const again = findLocal()
    if (again) return e.json(200, again)
    throw err
  }
  return e.json(200, record)
}, $apis.requireAuth("users"))

// ---------------------------------------------------------------------------
// Textsuche bei Open Food Facts über diesen Server (Regel 6), nur auf Knopfdruck.
// Treffer mit Nährwerten landen im Katalog; vorhandene Katalog-Einträge bleiben unverändert.
// GET /api/ernaehrung/off-search?q=...
// ---------------------------------------------------------------------------
routerAdd("GET", "/api/ernaehrung/off-search", (e) => {
  if (!require(`${__hooks}/lib/core.js`).moduleEnabled(e.app, "ernaehrung")) {
    throw new ForbiddenError("Das Modul Ernährung ist auf dieser Instanz abgeschaltet.")
  }
  const off = require(`${__hooks}/ernaehrung/off.js`)
  const q = off.cleanQuery(e.request.url.query().get("q"))
  if (!q) throw new BadRequestError("Der Suchbegriff braucht mindestens 2 Zeichen.")
  if (String($os.getenv("ZTH_OFF_DISABLED") || "").toLowerCase() === "true") {
    throw new ApiError(503, "Die Suche bei Open Food Facts ist auf dieser Instanz abgeschaltet.")
  }

  // Zeitpunkte der letzten Suchen, für alle Anfragen der Instanz gemeinsam (als JSON-Text)
  let before = []
  try {
    before = JSON.parse(String(e.app.store().get("ernaehrung.offSearch") || "[]"))
  } catch (_) {}
  const slots = off.takeSearchSlot(before, Date.now())
  if (!slots) throw new TooManyRequestsError("Gerade wurde oft gesucht. Versuch es in einer Minute noch einmal.")
  e.app.store().set("ernaehrung.offSearch", JSON.stringify(slots))

  const base = String($os.getenv("ZTH_OFF_URL") || "https://world.openfoodfacts.org").replace(/\/+$/, "")
  const ua = String(
    $os.getenv("ZTH_OFF_USER_AGENT") || "ZeroToHeroHealth/0.1 (self-hosted; https://github.com/ZEN-ZER0-NULL/zerotohero-health)",
  )
  let res
  try {
    res = $http.send({ url: off.searchUrl(base, q), method: "GET", headers: { "User-Agent": ua, Accept: "application/json" }, timeout: 15 })
  } catch (_) {
    throw new ApiError(502, "Open Food Facts ist gerade nicht erreichbar.")
  }
  if (res.statusCode !== 200 || !res.json) throw new ApiError(502, "Open Food Facts ist gerade nicht erreichbar.")

  const products = Array.isArray(res.json.products) ? res.json.products : []
  const collection = e.app.findCollectionByNameOrId("ernaehrung_foods")
  const findCatalog = (code) => {
    try {
      return e.app.findFirstRecordByFilter("ernaehrung_foods", "barcode = {:c} && user = ''", { c: code })
    } catch (_) {
      return null
    }
  }
  const items = []
  const seen = {}
  for (const p of products) {
    const code = String((p && p.code) || "")
    if (!off.isValidBarcode(code) || seen[code]) continue
    seen[code] = true
    const data = off.mapProduct(p, code)
    if (!data) continue
    let record = findCatalog(code)
    if (!record) {
      record = new Record(collection)
      record.load(data)
      try {
        e.app.save(record)
      } catch (_) {
        record = findCatalog(code)
      }
    }
    if (record) items.push(record)
  }
  return e.json(200, { items: items })
}, $apis.requireAuth("users"))

// ---------------------------------------------------------------------------
// Einträge: nur bei eingeschaltetem Modul. Jede Änderung aktualisiert die Kennzahl
// ernaehrung.kcal des Tages (Summe aller Einträge; Regel 3). Nur bei API-Anfragen,
// damit das Löschen eines Kontos (cascadeDelete) keine Kennzahlen neu anlegt.
// ---------------------------------------------------------------------------
onRecordCreateRequest((e) => {
  const core = require(`${__hooks}/lib/core.js`)
  if (!core.moduleEnabled(e.app, "ernaehrung")) throw new ForbiddenError("Das Modul Ernährung ist auf dieser Instanz abgeschaltet.")
  e.next()
  require(`${__hooks}/ernaehrung/metrics.js`).updateDay(e.app, e.record.getString("user"), e.record.getString("date"))
}, "ernaehrung_entries")

onRecordUpdateRequest((e) => {
  const core = require(`${__hooks}/lib/core.js`)
  if (!core.moduleEnabled(e.app, "ernaehrung")) throw new ForbiddenError("Das Modul Ernährung ist auf dieser Instanz abgeschaltet.")
  const before = e.record.original().getString("date")
  e.next()
  const m = require(`${__hooks}/ernaehrung/metrics.js`)
  const u = e.record.getString("user")
  m.updateDay(e.app, u, e.record.getString("date"))
  if (before !== e.record.getString("date")) m.updateDay(e.app, u, before)
}, "ernaehrung_entries")

onRecordDeleteRequest((e) => {
  e.next()
  require(`${__hooks}/ernaehrung/metrics.js`).updateDay(e.app, e.record.getString("user"), e.record.getString("date"))
}, "ernaehrung_entries")

// ---------------------------------------------------------------------------
// Einstellungen: ID = ID der Person, Unverträglichkeiten als Liste kurzer Texte
// ---------------------------------------------------------------------------
onRecordCreateRequest((e) => {
  if (e.record.id !== e.record.getString("user")) {
    throw new BadRequestError("Die ID der Einstellungen muss die ID der Person sein.", { id: new ValidationError("id_not_user", "ID muss die ID der Person sein.") })
  }
  require(`${__hooks}/ernaehrung/settings.js`).checkAvoid(e.record)
  e.next()
}, "ernaehrung_settings")

onRecordUpdateRequest((e) => {
  require(`${__hooks}/ernaehrung/settings.js`).checkAvoid(e.record)
  e.next()
}, "ernaehrung_settings")

// ---------------------------------------------------------------------------
// Wasser: jede Änderung aktualisiert die Kennzahl ernaehrung.wasser_ml des Tages
// ---------------------------------------------------------------------------
onRecordCreateRequest((e) => {
  if (!require(`${__hooks}/lib/core.js`).moduleEnabled(e.app, "ernaehrung")) throw new ForbiddenError("Das Modul Ernährung ist auf dieser Instanz abgeschaltet.")
  e.next()
  require(`${__hooks}/ernaehrung/metrics.js`).updateWater(e.app, e.record.getString("user"), e.record.getString("date"))
}, "ernaehrung_water")

onRecordUpdateRequest((e) => {
  const before = e.record.original().getString("date")
  e.next()
  const m = require(`${__hooks}/ernaehrung/metrics.js`)
  m.updateWater(e.app, e.record.getString("user"), e.record.getString("date"))
  if (before !== e.record.getString("date")) m.updateWater(e.app, e.record.getString("user"), before)
}, "ernaehrung_water")

onRecordDeleteRequest((e) => {
  e.next()
  require(`${__hooks}/ernaehrung/metrics.js`).updateWater(e.app, e.record.getString("user"), e.record.getString("date"))
}, "ernaehrung_water")

// Fasten: Ende nicht vor dem Beginn
onRecordCreateRequest((e) => {
  require(`${__hooks}/ernaehrung/settings.js`).checkFast(e.record)
  e.next()
}, "ernaehrung_fasts")

onRecordUpdateRequest((e) => {
  require(`${__hooks}/ernaehrung/settings.js`).checkFast(e.record)
  e.next()
}, "ernaehrung_fasts")
