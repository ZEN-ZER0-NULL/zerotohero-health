/// <reference path="../../pb_data/types.d.ts" />

// Gemeinsame Funktionen des Kerns für die Hooks.

/** Freie Registrierung erlaubt? Standard: nein (siehe .env.example). */
function openSignup() {
  return String($os.getenv("ZTH_OPEN_SIGNUP") || "false").toLowerCase() === "true"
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
  const allowed = catalog[source]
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

module.exports = { openSignup, checkMetric, moduleEnabled }
