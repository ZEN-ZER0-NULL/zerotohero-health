// Gemeinsamer Katalog aus der Katalog-Datei, die beim Bauen des Images entsteht
// (scripts/katalog-datei.mjs aus dem Ordner katalog/). Der Server übernimmt sie beim Start,
// aber nur, wenn sich die Datei seit der letzten Übernahme geändert hat (Prüfsumme in pb_data).
// Gleiche Quelle und gleicher Bezug (source, source_ref) werden aktualisiert, nichts wird gelöscht.

const FIELDS = ["name", "brand", "barcode", "source", "source_ref", "unit", "kcal", "protein", "fat", "carbs", "sugar", "fiber", "salt", "serving_g", "serving_label"]

function importKatalog(app, file) {
  let raw
  try {
    raw = toString($os.readFile(file))
  } catch (_) {
    return null // keine Katalog-Datei
  }
  const marker = app.dataDir() + "/ernaehrung_katalog.sha256"
  const hash = $security.sha256(raw)
  try {
    if (toString($os.readFile(marker)).trim() === hash) return { skipped: true }
  } catch (_) {}

  const foods = JSON.parse(raw)
  if (!Array.isArray(foods) || foods.length === 0) return { skipped: true }
  const stats = { created: 0, updated: 0, failed: 0 }
  const now = Date.now()
  app.runInTransaction((tx) => {
    const collection = tx.findCollectionByNameOrId("ernaehrung_foods")
    for (const f of foods) {
      if (!f || !f.source || !f.source_ref || f.source === "custom") {
        stats.failed++
        continue
      }
      let record = null
      try {
        record = tx.findFirstRecordByFilter("ernaehrung_foods", "source = {:s} && source_ref = {:r} && user = ''", { s: f.source, r: String(f.source_ref) })
      } catch (_) {}
      const isNew = !record
      if (isNew) record = new Record(collection)
      for (const k of FIELDS) if (f[k] !== undefined) record.set(k, f[k])
      record.set("user", "")
      record.set("changed", now)
      try {
        tx.save(record)
        if (isNew) stats.created++
        else stats.updated++
      } catch (err) {
        stats.failed++
        if (stats.failed <= 5) app.logger().warn("Katalog: Eintrag nicht übernommen", "source_ref", String(f.source_ref), "error", String(err))
      }
    }
  })
  $os.writeFile(marker, hash, 0o644)
  return stats
}

/** Übernahme mit Protokoll; nach dem ersten Erfolg macht ein Aufruf in diesem Prozess nichts mehr. */
function run(app, file) {
  if (app.store().get("ernaehrung.katalogDone")) return
  try {
    app.findCollectionByNameOrId("ernaehrung_foods")
  } catch (_) {
    return // Migrationen noch nicht gelaufen
  }
  try {
    const s = importKatalog(app, file)
    if (s && !s.skipped) app.logger().info("Katalog Ernährung übernommen", "neu", s.created, "aktualisiert", s.updated, "fehler", s.failed)
    app.store().set("ernaehrung.katalogDone", true)
  } catch (err) {
    app.logger().error("Katalog Ernährung: Übernahme fehlgeschlagen", "error", String(err))
  }
}

module.exports = { importKatalog, run }
