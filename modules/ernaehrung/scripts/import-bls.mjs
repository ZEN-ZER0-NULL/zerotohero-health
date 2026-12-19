#!/usr/bin/env node
// Importiert den Bundeslebensmittelschlüssel (BLS) 4.0 in den gemeinsamen Katalog des Moduls Ernährung.
//
// 1. Datei beim Max Rubner-Institut laden (https://blsdb.de) und entpacken:
//    BLS_4_0_Daten_2025_DE.xlsx
// 2. Ausführen (Zugang des PocketBase-Superusers, nicht der App-Rolle admin):
//    ZTH_URL=http://localhost:8090 \
//    ZTH_SUPERUSER_EMAIL=admin@example.org ZTH_SUPERUSER_PASSWORD=... \
//    node modules/ernaehrung/scripts/import-bls.mjs BLS_4_0_Daten_2025_DE.xlsx
//
// Der Import ist wiederholbar: Vorhandene Einträge (gleicher BLS-Code) werden aktualisiert.
// Quelle: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0. Karlsruhe.
// Der BLS 4.0 ist schon mitgeliefert (modules/ernaehrung/data/); das Skript ist für neuere Stände (docs/datenquellen.md).

import { readRows } from "./xlsx.mjs"
import { blsColumns, mapBlsRow } from "./bls-map.mjs"
import { importFoods } from "./catalog.mjs"

const url = process.env.ZTH_URL || "http://127.0.0.1:8090"
const email = process.env.ZTH_SUPERUSER_EMAIL
const password = process.env.ZTH_SUPERUSER_PASSWORD
const file = process.argv[2]

if (!email || !password || !file) {
  console.error("Aufruf: ZTH_SUPERUSER_EMAIL=... ZTH_SUPERUSER_PASSWORD=... node modules/ernaehrung/scripts/import-bls.mjs <BLS_4_0_Daten_2025_DE.xlsx>")
  process.exit(1)
}

const rows = readRows(file)
const cols = blsColumns(rows.next().value || [])
const foods = []
let skipped = 0
for (const row of rows) {
  const data = mapBlsRow(row, cols)
  if (data) foods.push(data)
  else if (row.some((v) => v !== undefined)) skipped++
}
console.log(`${file}: ${foods.length} Lebensmittel`)

try {
  const s = await importFoods(foods, { url, email, password, source: "bls" })
  console.log(`Fertig: ${s.created} neu, ${s.updated} aktualisiert, ${skipped} ohne Code, Name oder Energie übersprungen, ${s.failed} Fehler.`)
  process.exit(s.failed ? 2 : 0)
} catch (err) {
  console.error(err.message)
  process.exit(1)
}
