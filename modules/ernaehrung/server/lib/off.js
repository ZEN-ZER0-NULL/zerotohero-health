// Umwandlung eines Open-Food-Facts-Produkts in einen Eintrag für ernaehrung_foods (aus NutriFree).
// Daten von Open Food Facts stehen unter der ODbL: https://world.openfoodfacts.org/terms-of-use

const KJ_PER_KCAL = 4.184

function num(v) {
  const n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : Number(v)
  return isFinite(n) && n >= 0 ? n : null
}

function round(v, d) {
  const f = Math.pow(10, d)
  return Math.round(v * f) / f
}

function isValidBarcode(code) {
  return typeof code === "string" && /^[0-9]{8,14}$/.test(code)
}

// Liefert null, wenn das Produkt keine brauchbaren Nährwerte hat.
function mapProduct(product, code) {
  if (!product) return null
  const n = product.nutriments || {}
  let kcal = num(n["energy-kcal_100g"])
  if (kcal === null) {
    const kj = num(n["energy-kj_100g"]) !== null ? num(n["energy-kj_100g"]) : num(n["energy_100g"])
    if (kj !== null) kcal = kj / KJ_PER_KCAL
  }
  if (kcal === null) return null

  let salt = num(n["salt_100g"])
  if (salt === null && num(n["sodium_100g"]) !== null) salt = num(n["sodium_100g"]) * 2.5

  const name = String(product.product_name_de || product.product_name || "").trim()
  if (!name) return null

  const quantity = String(product.quantity || "").toLowerCase()
  const per = String(product.nutrition_data_per || "").toLowerCase()
  const unit = per.indexOf("ml") !== -1 || /\d\s*(ml|cl|l)\b/.test(quantity) ? "ml" : "g"

  const serving = num(product.serving_quantity)

  // Allergene: "en:milk" -> "milk"; Spuren ("traces") zählen nicht
  const allergens = (Array.isArray(product.allergens_tags) ? product.allergens_tags : [])
    .map((t) => String(t).replace(/^[a-z]{2}:/, ""))
    .filter((t) => /^[a-z0-9-]{1,60}$/.test(t))
    .slice(0, 30)
  const analysis = Array.isArray(product.ingredients_analysis_tags) ? product.ingredients_analysis_tags.map(String) : []
  let veg = ""
  if (analysis.indexOf("en:vegan") !== -1) veg = "vegan"
  else if (analysis.indexOf("en:vegetarian") !== -1) veg = "vegetarian"
  else if (analysis.indexOf("en:non-vegan") !== -1 && analysis.indexOf("en:non-vegetarian") !== -1) veg = "no"
  const grade = String(product.nutriscore_grade || "").toLowerCase()

  return {
    name: name.slice(0, 300),
    brand: String(product.brands || "").split(",")[0].trim().slice(0, 200),
    barcode: code,
    source: "off",
    source_ref: code,
    unit: unit,
    kcal: Math.min(round(kcal, 0), 1000),
    protein: round(num(n["proteins_100g"]) || 0, 2),
    fat: round(num(n["fat_100g"]) || 0, 2),
    carbs: round(num(n["carbohydrates_100g"]) || 0, 2),
    sugar: round(num(n["sugars_100g"]) || 0, 2),
    fiber: round(num(n["fiber_100g"]) || 0, 2),
    salt: round(Math.min(salt || 0, 100), 2),
    serving_g: serving !== null && serving > 0 ? round(serving, 1) : 0,
    serving_label: String(product.serving_size || "").slice(0, 100),
    allergens: allergens,
    veg: veg,
    nutriscore: /^[a-e]$/.test(grade) ? grade : "",
  }
}

const FIELDS =
  "code,product_name,product_name_de,brands,quantity,nutrition_data_per,serving_quantity,serving_size,nutriments,allergens_tags,ingredients_analysis_tags,nutriscore_grade"

// Textsuche bei Open Food Facts: höchstens so viele Anfragen je Minute für die ganze Instanz.
// Open Food Facts erlaubt 10 Suchen pro Minute und IP und verbietet Suche beim Tippen
// (https://openfoodfacts.github.io/openfoodfacts-server/api/). Die App sucht dort nur per Knopf.
const SEARCH_PER_MINUTE = 8

/** Suchbegriff bereinigen: 2 bis 100 Zeichen, sonst leer. */
function cleanQuery(q) {
  const t = String(q || "").replace(/\s+/g, " ").trim().slice(0, 100)
  return t.length >= 2 ? t : ""
}

function searchUrl(base, q) {
  return (
    base +
    "/cgi/search.pl?action=process&json=1&search_simple=1&page_size=20&lc=de&search_terms=" +
    encodeURIComponent(q) +
    "&fields=" +
    FIELDS
  )
}

/**
 * Gleitendes Fenster über die letzten 60 s; times = bisherige Zeitpunkte (ms).
 * Gibt die neue Liste zurück oder null, wenn das Limit erreicht ist.
 */
function takeSearchSlot(times, now) {
  const recent = (Array.isArray(times) ? times : []).filter((t) => now - t < 60000)
  if (recent.length >= SEARCH_PER_MINUTE) return null
  recent.push(now)
  return recent
}

module.exports = { isValidBarcode, mapProduct, FIELDS, cleanQuery, searchUrl, takeSearchSlot, SEARCH_PER_MINUTE }
