// Prüfungen für ernaehrung_settings, die das Schema allein nicht ausdrückt.

/** avoid: leer oder Liste mit höchstens 30 Texten von 1 bis 40 Zeichen. */
function checkAvoid(record) {
  const raw = record.getString("avoid")
  if (!raw || raw === "null") return
  let list = null
  try {
    list = JSON.parse(raw)
  } catch (_) {}
  const ok = Array.isArray(list) && list.length <= 30 && list.every((a) => typeof a === "string" && a.trim().length > 0 && a.length <= 40)
  if (!ok) {
    throw new BadRequestError("Unverträglichkeiten müssen eine Liste kurzer Texte sein.", { avoid: new ValidationError("avoid_invalid", "Liste kurzer Texte erwartet.") })
  }
}

module.exports = { checkAvoid }
