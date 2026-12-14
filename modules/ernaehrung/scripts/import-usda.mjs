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

const url = (process.env.ZTH_URL || "http://127.0.0.1:8090").replace(/\/+$/, "")
const email = process.env.ZTH_SUPERUSER_EMAIL
const password = process.env.ZTH_SUPERUSER_PASSWORD
const files = process.argv.slice(2)

if (!email || !password || files.length === 0) {
  console.error("Aufruf: ZTH_SUPERUSER_EMAIL=... ZTH_SUPERUSER_PASSWORD=... node modules/ernaehrung/scripts/import-usda.mjs <datei.json> [...]")
  process.exit(1)
}

async function api(method, path, token, body) {
  const res = await fetch(url + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => null)
  return { status: res.status, json }
}

const auth = await api("POST", "/api/collections/_superusers/auth-with-password", null, { identity: email, password })
if (auth.status !== 200) {
  console.error("Anmeldung als Superuser fehlgeschlagen:", auth.status, auth.json?.message || "")
  process.exit(1)
}
const token = auth.json.token

let created = 0
let updated = 0
let skipped = 0
let failed = 0

async function upsert(data) {
  const filter = encodeURIComponent(`source = "usda" && source_ref = "${data.source_ref}"`)
  const found = await api("GET", `/api/collections/ernaehrung_foods/records?perPage=1&skipTotal=1&filter=${filter}`, token)
  const existing = found.json?.items?.[0]
  const r = existing
    ? await api("PATCH", `/api/collections/ernaehrung_foods/records/${existing.id}`, token, data)
    : await api("POST", "/api/collections/ernaehrung_foods/records", token, data)
  if (r.status !== 200) {
    failed++
    if (failed <= 5) console.error("Fehler bei", data.source_ref, r.status, JSON.stringify(r.json?.data || r.json?.message))
  } else if (existing) updated++
  else created++
}

for (const file of files) {
  const foods = foodsFromFdcJson(JSON.parse(readFileSync(file, "utf8")))
  console.log(`${file}: ${foods.length} Einträge`)
  const queue = []
  for (const food of foods) {
    const data = mapFdcFood(food)
    if (!data) {
      skipped++
      continue
    }
    queue.push(data)
  }
  // einige Anfragen parallel, um den Server nicht zu überlasten
  const workers = Array.from({ length: 8 }, async () => {
    while (queue.length) await upsert(queue.shift())
  })
  await Promise.all(workers)
}

console.log(`Fertig: ${created} neu, ${updated} aktualisiert, ${skipped} ohne Energieangabe übersprungen, ${failed} Fehler.`)
process.exit(failed ? 2 : 0)
