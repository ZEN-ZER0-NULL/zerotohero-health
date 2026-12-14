// Reine Rechenfunktionen ohne PocketBase-Abhängigkeit (aus NutriFree).
// Werden in den Hooks per require() geladen und in den Tests direkt mit Node geprüft.

const NUTRIENTS = ["kcal", "protein", "fat", "carbs", "sugar", "fiber", "salt"]

function round(value, digits) {
  const f = Math.pow(10, digits)
  return Math.round((Number(value) || 0) * f) / f
}

// Nährwerte für eine Menge aus Werten pro 100 g/ml.
function scale(per100, amount) {
  const out = {}
  const factor = (Number(amount) || 0) / 100
  for (const n of NUTRIENTS) {
    out[n] = round((Number(per100[n]) || 0) * factor, n === "kcal" ? 0 : 1)
  }
  return out
}

module.exports = { NUTRIENTS, round, scale }
