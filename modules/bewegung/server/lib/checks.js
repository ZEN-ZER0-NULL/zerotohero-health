// Prüfungen für Tabellen des Moduls Bewegung, die das Schema allein nicht ausdrückt.

/** levels: Objekt mit light/moderate/vigorous → fünfstelliger Code, mindestens ein Eintrag. */
function checkLevels(record) {
  let levels = null
  try {
    levels = JSON.parse(record.getString("levels"))
  } catch (_) {}
  const keys = levels && typeof levels === "object" && !Array.isArray(levels) ? Object.keys(levels) : []
  const ok =
    keys.length > 0 &&
    keys.every((k) => ["light", "moderate", "vigorous"].indexOf(k) >= 0 && typeof levels[k] === "string" && /^\d{5}$/.test(levels[k]))
  if (!ok) {
    throw new BadRequestError("Bitte mindestens eine Stufe mit einer Aktivität aus dem Compendium wählen.", {
      levels: new ValidationError("levels_invalid", "Stufen ungültig."),
    })
  }
}

module.exports = { checkLevels }
