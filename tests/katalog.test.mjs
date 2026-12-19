// Katalog des Moduls Ernährung: Datei aus dem Ordner katalog/ bauen und beim Start übernehmen.
import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, readFileSync, writeFileSync, copyFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { crc32 } from "node:zlib"
import { execFileSync } from "node:child_process"
import { startPocketBase, client } from "./helpers.mjs"
import { katalogFromDir } from "../modules/ernaehrung/scripts/katalog-datei.mjs"

const BLS = new URL("./fixtures/bls-test.xlsx", import.meta.url).pathname
const F = "/api/collections/ernaehrung_foods/records"

/** ZIP ohne Kompression mit den angegebenen Einträgen (Name -> Buffer), wie das MRI den BLS ausliefert. */
function zip(entries) {
  const locals = []
  const central = []
  let offset = 0
  for (const [name, data] of Object.entries(entries)) {
    const n = Buffer.from(name)
    const h = Buffer.alloc(30)
    h.writeUInt32LE(0x04034b50, 0)
    h.writeUInt16LE(20, 4)
    h.writeUInt32LE(crc32(data), 14)
    h.writeUInt32LE(data.length, 18)
    h.writeUInt32LE(data.length, 22)
    h.writeUInt16LE(n.length, 26)
    locals.push(h, n, data)
    const c = Buffer.alloc(46)
    c.writeUInt32LE(0x02014b50, 0)
    c.writeUInt16LE(20, 4)
    c.writeUInt16LE(20, 6)
    c.writeUInt32LE(crc32(data), 16)
    c.writeUInt32LE(data.length, 20)
    c.writeUInt32LE(data.length, 24)
    c.writeUInt16LE(n.length, 28)
    c.writeUInt32LE(offset, 42)
    central.push(c, n)
    offset += 30 + n.length + data.length
  }
  const cd = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(Object.keys(entries).length, 8)
  end.writeUInt16LE(Object.keys(entries).length, 10)
  end.writeUInt32LE(cd.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, cd, end])
}

const USDA = { FoundationFoods: [{ fdcId: 9003, description: "Apples, raw", foodNutrients: [{ nutrient: { number: "208", unitName: "kcal" }, amount: 52 }] }] }

test("Katalog-Datei: BLS als ZIP vom MRI, BLS als .xlsx und USDA-JSON; andere Dateien zählen nicht", () => {
  const dir = mkdtempSync(join(tmpdir(), "zth-katalog-"))
  writeFileSync(join(dir, "BLS_4_0_2025_DE.zip"), zip({ "BLS_4_0_2025_DE/": Buffer.alloc(0), "BLS_4_0_2025_DE/BLS_4_0_Daten_2025_DE.xlsx": readFileSync(BLS), "BLS_4_0_2025_DE/BLS_4_0_Components_DE_EN.xlsx": readFileSync(BLS) }))
  writeFileSync(join(dir, "usda.json"), JSON.stringify(USDA))
  writeFileSync(join(dir, "README.md"), "# Katalog")
  const foods = katalogFromDir(dir)
  assert.deepEqual(foods.map((f) => [f.source, f.source_ref, f.name]).sort(), [["bls", "Z000001", "Testbrot & Körner <hell>"], ["bls", "Z000002", "Testkäse"], ["usda", "9003", "Apples, raw"]])
  assert.ok(foods.every((f) => f.changed === undefined && f.user === ""))

  // .xlsx direkt und doppelt: jeder Bezug nur einmal
  const dir2 = mkdtempSync(join(tmpdir(), "zth-katalog-"))
  copyFileSync(BLS, join(dir2, "a.xlsx"))
  copyFileSync(BLS, join(dir2, "b.xlsx"))
  assert.equal(katalogFromDir(dir2).length, 2)
  // leerer oder fehlender Ordner
  assert.deepEqual(katalogFromDir(join(dir2, "fehlt")), [])

  // Aufruf wie im Dockerfile
  const out = join(dir, "out/katalog.json")
  const log = execFileSync("node", [new URL("../modules/ernaehrung/scripts/katalog-datei.mjs", import.meta.url).pathname, out, dir]).toString()
  assert.match(log, /Katalog-Datei: 3 Lebensmittel/)
  assert.equal(JSON.parse(readFileSync(out, "utf8")).length, 3)

  // fertige Katalog-Datei plus Ordner des Betreibers: der spätere Ordner gewinnt
  const dir3 = mkdtempSync(join(tmpdir(), "zth-katalog-"))
  writeFileSync(join(dir3, "x.katalog.json"), JSON.stringify([{ user: "", name: "Alt", source: "bls", source_ref: "Z000001", unit: "g", kcal: 1 }, { user: "", name: "Nur mitgeliefert", source: "bls", source_ref: "Z009999", unit: "g", kcal: 2 }]))
  const merged = katalogFromDir([dir3, dir2])
  assert.deepEqual(merged.map((f) => f.name).sort(), ["Nur mitgeliefert", "Testbrot & Körner <hell>", "Testkäse"])
})

test("Mitgelieferte BLS-Daten: vollständig und gültig", () => {
  const foods = JSON.parse(readFileSync(new URL("../modules/ernaehrung/data/bls-4.0.katalog.json", import.meta.url), "utf8"))
  assert.equal(foods.length, 7140)
  const refs = new Set()
  for (const f of foods) {
    assert.equal(f.source, "bls")
    assert.equal(f.user, "")
    assert.ok(f.name && f.name.length <= 300, f.source_ref)
    assert.ok(f.kcal >= 0 && f.kcal <= 1000, f.source_ref)
    for (const n of ["protein", "fat", "carbs", "sugar", "fiber", "salt"]) assert.ok(f[n] >= 0 && f[n] <= 100, `${f.source_ref} ${n}`)
    assert.ok(!refs.has(f.source_ref), f.source_ref)
    refs.add(f.source_ref)
  }
  assert.ok(foods.some((f) => f.name === "Apfel roh"))
})

test("Katalog: Server übernimmt die Datei beim Start, nur bei Änderung, ohne Doppelte", async () => {
  const dir = mkdtempSync(join(tmpdir(), "zth-katalog-src-"))
  copyFileSync(BLS, join(dir, "bls.xlsx"))
  writeFileSync(join(dir, "usda.json"), JSON.stringify(USDA))
  const katalog = katalogFromDir(dir)

  let pb = await startPocketBase({ env: { ZTH_OPEN_SIGNUP: "true" }, katalog })
  const names = async () => {
    const u = client(pb.url)
    await u.signup(`k${Math.random().toString(36).slice(2)}@example.test`)
    const r = await u.req("GET", `${F}?perPage=50&sort=source_ref&filter=${encodeURIComponent('name ~ "test" || name ~ "apple"')}`)
    return r.json.items.map((f) => [f.name, f.kcal, f.user, f.source])
  }
  try {
    assert.deepEqual(await names(), [["Apples, raw", 52, "", "usda"], ["Testbrot & Körner <hell>", 250, "", "bls"], ["Testkäse", 380, "", "bls"]])
    await pb.stop({ keep: true })

    // gleicher Inhalt: nichts passiert; geänderter Inhalt: Einträge werden aktualisiert, nicht verdoppelt
    pb = await startPocketBase({ env: { ZTH_OPEN_SIGNUP: "true" }, dir: pb.dir, katalog })
    assert.equal((await names()).length, 3)
    await pb.stop({ keep: true })
    const changed = katalog.map((f) => (f.source_ref === "Z000002" ? { ...f, kcal: 390 } : f))
    pb = await startPocketBase({ env: { ZTH_OPEN_SIGNUP: "true" }, dir: pb.dir, katalog: changed })
    assert.deepEqual((await names()).map((n) => n[1]), [52, 250, 390])
  } finally {
    await pb.stop()
  }
})
