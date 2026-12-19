// Minimaler Leser für .xlsx-Dateien (erstes Tabellenblatt), ohne Fremdpaket.
// Eine .xlsx-Datei ist ein ZIP-Archiv mit XML. Gelesen werden nur Zellwerte (Zahlen und Texte).
import { readFileSync } from "node:fs"
import { inflateRawSync } from "node:zlib"

/** Einträge eines ZIP-Archivs aus dem zentralen Verzeichnis: Name -> Inhalt (Buffer). */
export function unzip(buf, wanted) {
  // Ende des zentralen Verzeichnisses suchen (Signatur 0x06054b50)
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error("Keine gültige .xlsx-Datei (ZIP-Verzeichnis fehlt).")
  const count = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  const out = new Map()
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("ZIP-Verzeichnis beschädigt.")
    const method = buf.readUInt16LE(p + 10)
    const size = buf.readUInt32LE(p + 20)
    const nameLen = buf.readUInt16LE(p + 28)
    const extraLen = buf.readUInt16LE(p + 30)
    const commentLen = buf.readUInt16LE(p + 32)
    const local = buf.readUInt32LE(p + 42)
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen)
    p += 46 + nameLen + extraLen + commentLen
    if (wanted && !wanted.includes(name)) continue
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28)
    const data = buf.subarray(start, start + size)
    if (method === 0) out.set(name, data)
    else if (method === 8) out.set(name, inflateRawSync(data))
    else throw new Error(`Kompression ${method} wird nicht unterstützt.`)
  }
  return out
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }
const decode = (s) =>
  s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, e) =>
    e[0] === "#" ? String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITIES[e],
  )
/** Text eines <si>- oder <is>-Elements (auch mit mehreren <t>-Teilen). */
const textOf = (xml) => decode([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""))

/** Spaltenbuchstaben (A, B, …, AA) in einen Index ab 0. */
export function colIndex(ref) {
  let n = 0
  for (const ch of ref.replace(/\d+$/, "")) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

/**
 * Zeilen des ersten Tabellenblatts als Arrays. Zahlen als Number, Texte als String, leere Zellen undefined.
 * file: Pfad oder Inhalt (Buffer) der Datei.
 * Liefert die Zeilen über einen Generator, damit große Dateien nicht doppelt im Speicher liegen.
 */
export function* readRows(file) {
  const files = unzip(Buffer.isBuffer(file) ? file : readFileSync(file), ["xl/sharedStrings.xml", "xl/worksheets/sheet1.xml"])
  const sheet = files.get("xl/worksheets/sheet1.xml")
  if (!sheet) throw new Error("Tabellenblatt 1 fehlt in der Datei.")
  const shared = files.has("xl/sharedStrings.xml")
    ? [...files.get("xl/sharedStrings.xml").toString("utf8").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]))
    : []
  const xml = sheet.toString("utf8")
  for (const row of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = []
    for (const c of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1]
      const ref = /\br="([A-Z]+\d+)"/.exec(attrs)?.[1]
      if (!ref) continue
      const type = /\bt="(\w+)"/.exec(attrs)?.[1] || "n"
      const body = c[2] || ""
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1]
      let value
      if (type === "s") value = v === undefined ? undefined : shared[Number(v)]
      else if (type === "inlineStr") value = textOf(body)
      else if (type === "str" || type === "e") value = v === undefined ? undefined : decode(v)
      else if (type === "b") value = v === "1"
      else value = v === undefined ? undefined : Number(v)
      cells[colIndex(ref)] = value
    }
    yield cells
  }
}
