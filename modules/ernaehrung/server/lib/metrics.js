// Kennzahlen des Moduls Ernährung im Kern (core_metrics) aktuell halten.

/** ernaehrung.kcal eines Tages = Summe der kcal aller Einträge; ohne Einträge keine Kennzahl. */
function updateDay(app, userId, date) {
  const rows = app.findRecordsByFilter("ernaehrung_entries", "user = {:u} && date = {:d}", "", 0, 0, { u: userId, d: date })
  let sum = 0
  for (const r of rows) sum += r.getFloat("kcal")
  sum = Math.round(sum)
  require(`${__hooks}/lib/core.js`).setMetric(app, userId, date, "ernaehrung.kcal", "ernaehrung", "kcal", rows.length ? sum : null)
}

module.exports = { updateDay }
