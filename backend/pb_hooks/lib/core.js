/// <reference path="../../pb_data/types.d.ts" />

// Gemeinsame Funktionen des Kerns für die Hooks.

/** Freie Registrierung erlaubt? Standard: nein (siehe .env.example). */
function openSignup() {
  return String($os.getenv("ZTH_OPEN_SIGNUP") || "false").toLowerCase() === "true"
}

/** Kennzahl-Schlüssel muss "<source_module>.<name>" sein. */
function checkMetric(record) {
  const key = record.getString("key")
  const source = record.getString("source_module")
  if (key.split(".")[0] !== source) {
    throw new BadRequestError("Der Schlüssel der Kennzahl passt nicht zum Quellmodul.", {
      key: new ValidationError("metric_source_mismatch", "Schlüssel muss mit „" + source + ".“ beginnen."),
    })
  }
}

module.exports = { openSignup, checkMetric }
