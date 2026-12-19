// Umwandlung einer Zeile des Bundeslebensmittelschlüssels (BLS) 4.0 in einen Eintrag für
// ernaehrung_foods (gemeinsamer Katalog). Werte je 100 g essbarer Anteil (BLS-Dokumentation 2.2).
// Quelle: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0. Karlsruhe.
// Nutzung laut BLS-Dokumentation 9.3 kostenfrei; umgewandelt in modules/ernaehrung/data/ (Entscheidung 50).

/** Nährstoffcodes des BLS (Kopfzeile „CODE Bezeichnung [Einheit/100g]“) für die Felder der App. */
export const BLS_FIELDS = {
  kcal: "ENERCC", // Energie (Kilokalorien)
  protein: "PROT625", // Protein (N × 6,25)
  fat: "FAT",
  carbs: "CHO", // Kohlenhydrate, verfügbar
  sugar: "SUGAR", // Zucker (Mono- und Disaccharide), gesamt
  fiber: "FIBT", // Ballaststoffe, gesamt
  salt: "NACL", // Salz (Natriumchlorid), im BLS = Natrium × 2,5
}

/** Spalten aus der Kopfzeile bestimmen: Code, Name und je Nährstoff die Wert-Spalte (Einheit g bzw. kcal je 100 g). */
export function blsColumns(header) {
  const find = (pred) => header.findIndex((h) => typeof h === "string" && pred(h.trim()))
  const cols = { code: find((h) => h === "BLS Code"), name: find((h) => h === "Lebensmittelbezeichnung") }
  for (const [field, code] of Object.entries(BLS_FIELDS)) {
    const unit = field === "kcal" ? "kcal" : "g"
    cols[field] = find((h) => h.startsWith(code + " ") && h.endsWith(`[${unit}/100g]`))
  }
  const missing = Object.entries(cols).filter(([, i]) => i < 0).map(([k]) => k)
  if (missing.length) throw new Error(`Spalten fehlen in der BLS-Datei: ${missing.join(", ")}. Erwartet ist BLS_4_0_Daten_2025_DE.xlsx.`)
  return cols
}

const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d

/**
 * Zahl aus einer Zelle. „<LOD“ bzw. „<LOQ“ (unter der Nachweis- oder Bestimmungsgrenze) gilt als 0,
 * „-“ oder leer (kein Wert) ebenfalls als 0. Gibt null zurück, wenn der Inhalt nicht lesbar ist.
 */
export function blsNumber(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null
  if (v === undefined || v === null) return 0
  const s = String(v).trim()
  if (s === "" || s === "-" || s.startsWith("<")) return 0
  const n = Number(s.replace(",", "."))
  return Number.isFinite(n) ? n : null
}

/** Zeile -> Datensatz oder null (ohne Code, Name oder Energie). */
export function mapBlsRow(row, cols) {
  const code = String(row[cols.code] ?? "").trim()
  const name = String(row[cols.name] ?? "").trim()
  const kcal = blsNumber(row[cols.kcal])
  if (!code || !name || kcal === null || typeof row[cols.kcal] !== "number") return null
  const out = {
    user: "",
    name: name.slice(0, 300),
    brand: "",
    barcode: "",
    source: "bls",
    source_ref: code.slice(0, 100),
    unit: "g",
    kcal: Math.min(Math.round(kcal), 1000),
    changed: Date.now(),
  }
  for (const field of ["protein", "fat", "carbs", "sugar", "fiber", "salt"]) {
    const v = blsNumber(row[cols[field]])
    out[field] = v === null ? 0 : Math.min(round(Math.max(0, v), 2), 100)
  }
  return out
}
