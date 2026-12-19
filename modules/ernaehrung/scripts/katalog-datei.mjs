#!/usr/bin/env node
// Baut beim Erstellen des Docker-Images die Katalog-Datei des Moduls Ernährung. Quellen:
// die mitgelieferten Daten des Moduls (modules/ernaehrung/data/, BLS 4.0) und zusätzliche Dateien,
// die der Betreiber in den Ordner katalog/ legt. Der Server übernimmt die Katalog-Datei beim Start
// in den gemeinsamen Katalog (server/lib/katalog.js).
//
//   *.katalog.json  fertig umgewandelte Einträge (Liste), z. B. data/bls-4.0.katalog.json
//   *.zip           BLS, so wie das Max Rubner-Institut es ausliefert (enthält BLS_*_Daten_*.xlsx)
//   *.xlsx          BLS, bereits entpackt
//   *.json          USDA FoodData Central (Foundation Foods, SR Legacy)
//
// Aufruf: node modules/ernaehrung/scripts/katalog-datei.mjs <ausgabe.json> <ordner> [<ordner> …]
// Spätere Ordner gewinnen bei gleicher Quelle und gleichem Bezug.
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

/** Alle Lebensmittel aus den Dateien eines oder mehrerer Ordner; log meldet je Datei die Zahl. */
export function katalogFromDir(dirs, log = () => {}) {
  const foods = []
  const files = (Array.isArray(dirs) ? dirs : [dirs]).flatMap((dir) => (existsSync(dir) ? readdirSync(dir).sort().map((name) => [dir, name]) : []))
  for (const [dir, name] of files) {
    const file = join(dir, name)
    const lower = name.toLowerCase()
    let list = null
    if (lower.endsWith(".zip")) {
      const inner = [...unzip(readFileSync(file)).entries()].filter(([n]) => BLS_DATA.test(n))
      list = inner.flatMap(([, buf]) => blsFoods(buf))
    } else if (lower.endsWith(".xlsx")) {
      list = blsFoods(readFileSync(file))
    } else if (lower.endsWith(".katalog.json")) {
      list = JSON.parse(readFileSync(file, "utf8"))
      if (!Array.isArray(list)) throw new Error(`${name}: keine Liste von Einträgen`)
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
  const [out, ...dirs] = process.argv.slice(2)
  if (!out || dirs.length === 0) {
    console.error("Aufruf: node modules/ernaehrung/scripts/katalog-datei.mjs <ausgabe.json> <ordner> [<ordner> …]")
    process.exit(1)
  }
  const foods = katalogFromDir(dirs, console.log)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, JSON.stringify(foods))
  console.log(`Katalog-Datei: ${foods.length} Lebensmittel${foods.length ? "" : " (keine Dateien gefunden)"}`)
}
