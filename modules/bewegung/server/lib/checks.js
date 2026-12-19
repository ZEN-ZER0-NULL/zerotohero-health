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

const int = (v, min, max) => typeof v === "number" && Math.floor(v) === v && v >= min && v <= max
const text = (v, max) => typeof v === "string" && v.length > 0 && v.length <= max

/** items eines Ablaufs: 1 bis 50 Übungen mit gültigen Werten. Abläufe zeigt die App seit Entscheidung 44 nicht mehr; die Tabelle bleibt für Export und Löschen. */
function checkItems(record) {
  let items = null
  try {
    items = JSON.parse(record.getString("items"))
  } catch (_) {}
  const ok =
    Array.isArray(items) &&
    items.length >= 1 &&
    items.length <= 50 &&
    items.every(
      (it) =>
        it &&
        typeof it === "object" &&
        text(it.exercise, 40) &&
        text(it.name, 80) &&
        typeof it.code === "string" &&
        /^\d{5}$/.test(it.code) &&
        ["light", "moderate", "vigorous"].indexOf(it.intensity) >= 0 &&
        ["reps", "hold", "duration"].indexOf(it.measure) >= 0 &&
        int(it.sets, 1, 20) &&
        int(it.rest, 0, 600) &&
        (it.measure === "reps" ? int(it.reps, 1, 1000) : int(it.seconds, 1, 3600)),
    )
  if (!ok) {
    throw new BadRequestError("Der Ablauf braucht mindestens eine Übung mit gültigen Werten.", {
      items: new ValidationError("items_invalid", "Übungen ungültig."),
    })
  }
}

module.exports = { checkLevels, checkItems }
