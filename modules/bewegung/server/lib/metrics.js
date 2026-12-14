// Kennzahlen des Moduls Bewegung im Kern (core_metrics) aktuell halten (Regel 3).

/**
 * Pro lokalem Tag: bewegung.minuten = Summe der Minuten, bewegung.verbrauch_kcal = Summe der kcal.
 * Ohne Einträge keine Kennzahl; ohne geschätzten Verbrauch (kein Gewicht) kein Verbrauch.
 */
function updateDay(app, userId, date) {
  const rows = app.findRecordsByFilter("bewegung_entries", "user = {:u} && date = {:d}", "", 0, 0, { u: userId, d: date })
  let minutes = 0
  let kcal = 0
  for (const r of rows) {
    minutes += r.getInt("minutes")
    kcal += r.getFloat("kcal")
  }
  kcal = Math.round(kcal)
  const core = require(`${__hooks}/lib/core.js`)
  core.setMetric(app, userId, date, "bewegung.minuten", "bewegung", "min", rows.length ? minutes : null)
  core.setMetric(app, userId, date, "bewegung.verbrauch_kcal", "bewegung", "kcal", kcal > 0 ? kcal : null)
}

module.exports = { updateDay }
