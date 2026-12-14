// Zusammenbau der Server-Ordner aus Kern und Modulen (Entscheidung 26). Ohne PocketBase.
import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { assembleServer } from "../scripts/server-dirs.mjs"

function fakeRepo(files) {
  const root = mkdtempSync(join(tmpdir(), "zth-dirs-"))
  const all = { "backend/pb_migrations/1_core_a.js": "", "backend/pb_hooks/main.pb.js": "", "backend/pb_hooks/lib/core.js": "", ...files }
  for (const [p, c] of Object.entries(all)) {
    mkdirSync(join(root, p, ".."), { recursive: true })
    writeFileSync(join(root, p), c)
  }
  return root
}

test("Kern und Modul-Server landen in je einem Ordner, lib unter hooks/<id>", () => {
  const root = fakeRepo({
    "modules/abc/server/migrations/2_abc_x.js": "",
    "modules/abc/server/hooks/abc.pb.js": "",
    "modules/abc/server/lib/helper.js": "",
    "modules/ohne/modul.ts": "",
  })
  const r = assembleServer(join(root, "out"), root)
  assert.ok(existsSync(join(r.migrations, "1_core_a.js")))
  assert.ok(existsSync(join(r.migrations, "2_abc_x.js")))
  assert.ok(existsSync(join(r.hooks, "main.pb.js")))
  assert.ok(existsSync(join(r.hooks, "lib/core.js")))
  assert.ok(existsSync(join(r.hooks, "abc.pb.js")))
  assert.ok(existsSync(join(r.hooks, "abc/helper.js")))
})

test("Namen ohne Modul-ID und doppelte Migrationen werden abgelehnt", () => {
  const r1 = fakeRepo({ "modules/abc/server/migrations/2_x.js": "" })
  assert.throws(() => assembleServer(join(r1, "out"), r1), /„_abc_“/)
  const r2 = fakeRepo({ "modules/abc/server/hooks/main2.pb.js": "" })
  assert.throws(() => assembleServer(join(r2, "out"), r2), /mit „abc“ beginnen/)
  const r3 = fakeRepo({ "modules/abc/server/migrations/1_core_a.js": "" })
  assert.throws(() => assembleServer(join(r3, "out"), r3), /doppelt/)
})
