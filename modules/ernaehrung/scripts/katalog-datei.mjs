#!/usr/bin/env node
// Baut beim Erstellen des Docker-Images die Katalog-Datei des Moduls Ernährung aus den Dateien,
// die der Betreiber in den Ordner katalog/ gelegt hat. Der Server übernimmt sie beim Start
// in den gemeinsamen Katalog (server/lib/katalog.js). Die Daten selbst kommen nie ins Repo.
//
//   *.zip   BLS 4.0, so wie das Max Rubner-Institut es ausliefert (enthält BLS_4_0_Daten_2025_DE.xlsx)
//   *.xlsx  BLS 4.0, bereits entpackt
//   *.json  USDA FoodData Central (Foundation Foods, SR Legacy)
//
// Aufruf: node modules/ernaehrung/scripts/katalog-datei.mjs <ordner> <ausgabe.json>
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs"
import { join, dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { readRows, unzip } from "./xlsx.mjs"
import { blsColumns, mapBlsRow } from "./bls-map.mjs"
import { mapFdcFood, foodsFromFdcJson } from "./usda-map.mjs"

const BLS_DATA = /BLS[^/]*Daten[^/]*\.xlsx$/i

function blsFoods(buf) {
  const rows = readRows(buf)
  const cols = blsColumns(rows.next().value || [])
  const out = []
  for (const row of rows) {
    const data = mapBlsRow(row, cols)
    if (data) out.push(data)
  }
  return out
}

/** Alle Lebensmittel aus den Dateien eines Ordners; log meldet je Datei die Zahl. */
export function katalogFromDir(dir, log = () => {}) {
  const foods = []
  const files = existsSync(dir) ? readdirSync(dir).sort() : []
  for (const name of files) {
    const file = join(dir, name)
    const lower = name.toLowerCase()
    let list = null
    if (lower.endsWith(".zip")) {
      const inner = [...unzip(readFileSync(file)).entries()].filter(([n]) => BLS_DATA.test(n))
      list = inner.flatMap(([, buf]) => blsFoods(buf))
    } else if (lower.endsWith(".xlsx")) {
      list = blsFoods(readFileSync(file))
    } else if (lower.endsWith(".json")) {
      list = foodsFromFdcJson(JSON.parse(readFileSync(file, "utf8"))).map(mapFdcFood).filter(Boolean)
    }
    if (list) {
      log(`${name}: ${list.length} Lebensmittel`)
      foods.push(...list)
    }
  }
  // gleiche Quelle und gleicher Bezug nur einmal (spätere Datei gewinnt)
  const byRef = new Map()
  for (const f of foods) byRef.set(`${f.source}:${f.source_ref}`, f)
  // changed setzt der Server beim Übernehmen, damit die Datei bei gleichem Inhalt gleich bleibt
  return [...byRef.values()].map(({ changed, ...f }) => f)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [dir, out] = process.argv.slice(2)
  if (!dir || !out) {
    console.error("Aufruf: node modules/ernaehrung/scripts/katalog-datei.mjs <ordner> <ausgabe.json>")
    process.exit(1)
  }
  const foods = katalogFromDir(dir, console.log)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, JSON.stringify(foods))
  console.log(`Katalog-Datei: ${foods.length} Lebensmittel${foods.length ? "" : " (Ordner katalog/ ist leer)"}`)
}
