// Umwandlung eines USDA-FoodData-Central-Eintrags (Foundation Foods / SR Legacy, JSON)
// in einen Eintrag für ernaehrung_foods (gemeinsamer Katalog, aus NutriFree). USDA-Daten sind gemeinfrei (U.S. Public Domain).

// Nährstoffnummern laut FoodData Central
const N = {
  kcal: ["208", "958", "957"], // Energie; 958/957 = Atwater-Faktoren (Foundation Foods)
  protein: ["203"],
  fat: ["204"],
  carbs: ["205"],
  sugar: ["269", "269.3"],
  fiber: ["291"],
  sodium: ["307"], // mg
}

const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d

export function mapFdcFood(food) {
  const byNumber = new Map()
  for (const fn of food.foodNutrients || []) {
    const num = fn.nutrient?.number ?? fn.nutrientNumber
    const amount = fn.amount ?? fn.value
    if (num == null || typeof amount !== "number") continue
    // Energie kann doppelt (kcal und kJ) vorkommen
    if (String(num) === "208" && (fn.nutrient?.unitName || fn.unitName || "").toLowerCase() === "kj") continue
    if (!byNumber.has(String(num))) byNumber.set(String(num), amount)
  }
  const pick = (nums) => {
    for (const n of nums) if (byNumber.has(n)) return byNumber.get(n)
    return null
  }
  const kcal = pick(N.kcal)
  if (kcal == null || !food.description) return null
  const sodium = pick(N.sodium)
  return {
    user: "",
    name: String(food.description).slice(0, 300),
    brand: "",
    barcode: "",
    source: "usda",
    source_ref: String(food.fdcId),
    unit: "g",
    changed: Date.now(),
    kcal: Math.min(round(kcal, 0), 1000),
    protein: round(pick(N.protein) ?? 0, 2),
    fat: round(pick(N.fat) ?? 0, 2),
    carbs: round(pick(N.carbs) ?? 0, 2),
    sugar: round(pick(N.sugar) ?? 0, 2),
    fiber: round(pick(N.fiber) ?? 0, 2),
    salt: round(sodium != null ? (sodium * 2.5) / 1000 : 0, 2),
  }
}

// Liefert die Lebensmittel-Liste aus einer FDC-JSON-Datei
export function foodsFromFdcJson(data) {
  return data.FoundationFoods || data.SRLegacyFoods || data.SurveyFoods || (Array.isArray(data) ? data : [])
}
