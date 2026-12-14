#!/usr/bin/env node
// Importiert Grundlebensmittel aus USDA FoodData Central in den gemeinsamen Katalog des Moduls Ernährung (aus NutriFree).
//
// 1. JSON-Datei herunterladen: https://fdc.nal.usda.gov/download-datasets
//    (empfohlen: "Foundation Foods" und "SR Legacy", jeweils JSON)
// 2. Ausführen (Zugang des PocketBase-Superusers, nicht der App-Rolle admin):
//    ZTH_URL=http://localhost:8090 \
//    ZTH_SUPERUSER_EMAIL=admin@example.org ZTH_SUPERUSER_PASSWORD=... \
//    node modules/ernaehrung/scripts/import-usda.mjs FoodData_Central_foundation_food_json_*.json
//
// Der Import ist wiederholbar: Vorhandene Einträge (gleiche fdcId) werden aktualisiert.

import { readFileSync } from "node:fs"
import { mapFdcFood, foodsFromFdcJson } from "./usda-map.mjs"
import { importFoods } from "./catalog.mjs"

const url = process.env.ZTH_URL || "http://127.0.0.1:8090"
const email = process.env.ZTH_SUPERUSER_EMAIL
const password = process.env.ZTH_SUPERUSER_PASSWORD
const files = process.argv.slice(2)

if (!email || !password || files.length === 0) {
  console.error("Aufruf: ZTH_SUPERUSER_EMAIL=... ZTH_SUPERUSER_PASSWORD=... node modules/ernaehrung/scripts/import-usda.mjs <datei.json> [...]")
  process.exit(1)
}

const foods = []
let skipped = 0
for (const file of files) {
  const list = foodsFromFdcJson(JSON.parse(readFileSync(file, "utf8")))
  console.log(`${file}: ${list.length} Einträge`)
  for (const food of list) {
    const data = mapFdcFood(food)
    if (data) foods.push(data)
    else skipped++
  }
}

try {
  const s = await importFoods(foods, { url, email, password, source: "usda" })
  console.log(`Fertig: ${s.created} neu, ${s.updated} aktualisiert, ${skipped} ohne Energieangabe übersprungen, ${s.failed} Fehler.`)
  process.exit(s.failed ? 2 : 0)
} catch (err) {
  console.error(err.message)
  process.exit(1)
}
