/// <reference path="../../pb_data/types.d.ts" />

// Gemeinsame Funktionen des Kerns für die Hooks.

/** Kennzahlen, die der Kern selbst liefert (Entscheidung 12). */
const CORE_METRICS = ["core.gewicht_kg"]

/**
 * Freie Registrierung erlaubt? Allein der Schalter in der App zählt (Entscheidung 11).
 * ZTH_OPEN_SIGNUP setzt nur beim allerersten Start den Anfangswert (Migration).
 */
function openSignup(app) {
  try {
    return app.findFirstRecordByFilter("core_settings", "key = 'open_signup'").getString("value") === "true"
  } catch (_) {
    return false
  }
}

const INVITE_DAYS = 7

/** Gültige Einladung zum Code finden, sonst null. */
function findInvite(app, code) {
  if (!code || typeof code !== "string") return null
  try {
    const inv = app.findFirstRecordByFilter("core_invites", "code = {:c}", { c: code })
    if (inv.getBool("revoked") || inv.getString("used_by")) return null
    if (inv.getDateTime("expires").time().unix() < new Date().getTime() / 1000) return null
    return inv
  } catch (_) {
    return null
  }
}

/** Anzahl der Konten mit Rolle admin. */
function adminCount(app) {
  return app.countRecords("users", $dbx.hashExp({ role: "admin" }))
}

/**
 * Kennzahl prüfen (Entscheidung 8): Schlüssel "<source_module>.<name>", vom Modul in seiner
 * Beschreibung angemeldet (registry.js, erzeugt aus den Beschreibungen in modules/), Modul nicht abgeschaltet.
 * Code-Konvention, keine Sicherheitsgrenze: Die API-Regeln schützen die Daten der Nutzer.
 */
function checkMetric(app, record) {
  const key = record.getString("key")
  const source = record.getString("source_module")
  if (key.split(".")[0] !== source) {
    throw new BadRequestError("Der Schlüssel der Kennzahl passt nicht zum Quellmodul.", {
      key: new ValidationError("metric_source_mismatch", "Schlüssel muss mit „" + source + ".“ beginnen."),
    })
  }
  const catalog = require(`${__hooks}/lib/registry.js`).metrics
  const allowed = source === "core" ? CORE_METRICS : catalog[source]
  if (!allowed || allowed.indexOf(key) === -1) {
    throw new BadRequestError("Diese Kennzahl hat kein Modul angemeldet.", {
      key: new ValidationError("metric_unknown", "Unbekannte Kennzahl „" + key + "“."),
    })
  }
  if (!moduleEnabled(app, source)) {
    throw new BadRequestError("Das Modul ist auf dieser Instanz abgeschaltet.", {
      source_module: new ValidationError("module_disabled", "Modul „" + source + "“ ist abgeschaltet."),
    })
  }
}

/** Modul auf der Instanz an? Ohne Eintrag in core_modules: ja. */
function moduleEnabled(app, id) {
  try {
    return app.findFirstRecordByFilter("core_modules", "module = {:m}", { m: id }).getBool("enabled")
  } catch (_) {
    return true
  }
}

/**
 * Gewicht als Kennzahl core.gewicht_kg spiegeln (Entscheidung 12), damit Module neu rechnen
 * können, ohne die Tabelle des Kerns zu lesen. weight = null entfernt die Kennzahl des Tages.
 */
function mirrorWeight(app, userId, date, weight) {
  let rec = null
  try {
    rec = app.findFirstRecordByFilter("core_metrics", "user = {:u} && date = {:d} && key = 'core.gewicht_kg'", { u: userId, d: date })
  } catch (_) {}
  if (weight === null) {
    if (rec) app.delete(rec)
    return
  }
  if (!rec) {
    rec = new Record(app.findCollectionByNameOrId("core_metrics"))
    rec.set("user", userId)
    rec.set("date", date)
    rec.set("key", "core.gewicht_kg")
    rec.set("source_module", "core")
    rec.set("unit", "kg")
  }
  rec.set("value", weight)
  app.save(rec)
}

module.exports = { openSignup, findInvite, adminCount, INVITE_DAYS, checkMetric, moduleEnabled, mirrorWeight, CORE_METRICS }
