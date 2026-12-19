// Startet eine frische PocketBase-Instanz mit Migrationen und Hooks.
import { spawn, execFileSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { assembleServer } from "../scripts/server-dirs.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
export const PB_BIN = process.env.PB_BIN || "pocketbase"
export const SUPERUSER = { email: "admin@example.test", password: "admin-passwort-123" }

/** Kennzahlen-Katalog für die Tests, an Stelle des aus modules/ erzeugten. */
export const TEST_CATALOG = {
  bewegung: ["bewegung.verbrauch_kcal", "bewegung.minuten", "bewegung.wochenziel"],
  ernaehrung: ["ernaehrung.kcal", "ernaehrung.wasser_ml", "ernaehrung.selbstgekocht"],
}

/** Erinnerungen für die Tests, an Stelle der aus modules/ erzeugten. */
export const TEST_REMINDERS = {
  "ernaehrung.tracken": { module: "ernaehrung", title: "Kalorien tracken", text: "Heute ist noch nichts getrackt.", time: "19:00", unless: "ernaehrung.kcal" },
  "bewegung.training": { module: "bewegung", title: "Training", text: "Heute ist noch kein Training eingetragen.", time: "18:00", unless: "bewegung.minuten" },
}

/**
 * dir: vorhandenes Verzeichnis einer früheren Instanz weiterverwenden (Neustart).
 * env gilt auch für die Migrationen, wie beim ersten Start im Container.
 */
/**
 * from: anderer Stand des Repos (Ordner mit backend/ und modules/), z. B. für den Migrationstest;
 * catalog = null behält dessen registry.js.
 * katalog: Lebensmittel für die Katalog-Datei des Moduls Ernährung (wie beim Bauen des Images).
 */
export async function startPocketBase({ env = {}, port, catalog = TEST_CATALOG, reminders = TEST_REMINDERS, dir, from = root, katalog } = {}) {
  dir = dir || mkdtempSync(join(tmpdir(), "zth-pb-"))
  const runEnv = { ...process.env, ...env }
  // Kern und Module zusammenstellen; Kennzahlen-Katalog durch den der Tests ersetzen
  const { migrations, hooks } = assembleServer(join(dir, "server"), from)
  if (catalog) writeFileSync(join(hooks, "lib/registry.js"), `module.exports = { metrics: ${JSON.stringify(catalog)}, reminders: ${JSON.stringify(reminders)} }\n`)
  if (katalog) writeFileSync(join(hooks, "ernaehrung/katalog.json"), JSON.stringify(katalog))
  const args = ["--dir", join(dir, "data"), "--migrationsDir", migrations, "--hooksDir", hooks]
  execFileSync(PB_BIN, ["migrate", "up", ...args], { stdio: "ignore", env: runEnv })
  execFileSync(PB_BIN, ["superuser", "upsert", SUPERUSER.email, SUPERUSER.password, ...args], { stdio: "ignore", env: runEnv })
  port = port || 18000 + Math.floor(Math.random() * 2000)
  const url = `http://127.0.0.1:${port}`
  const proc = spawn(PB_BIN, ["serve", "--http", `127.0.0.1:${port}`, "--automigrate=false", ...args], {
    env: runEnv,
    stdio: ["ignore", "pipe", "pipe"],
  })
  let log = ""
  proc.stdout.on("data", (d) => (log += d))
  proc.stderr.on("data", (d) => (log += d))
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`${url}/api/health`)
      if (r.ok) break
    } catch {}
    await new Promise((r) => setTimeout(r, 100))
    if (i === 99) throw new Error("PocketBase startet nicht:\n" + log)
  }
  return {
    url,
    dir,
    log: () => log,
    /** keep: Daten behalten, um die Instanz neu zu starten */
    async stop({ keep = false } = {}) {
      proc.kill()
      await new Promise((r) => proc.once("exit", r))
      if (!keep) rmSync(dir, { recursive: true, force: true })
    },
  }
}

export function client(url) {
  let token = ""
  async function req(method, path, body) {
    const res = await fetch(url + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    let json = null
    try {
      json = JSON.parse(text)
    } catch {}
    return { status: res.status, json }
  }
  return {
    req,
    setToken: (t) => (token = t),
    async signup(email, password = "passwort-12345") {
      const r = await req("POST", "/api/collections/users/records", { email, password, passwordConfirm: password })
      if (r.status !== 200) return r
      const a = await req("POST", "/api/collections/users/auth-with-password", { identity: email, password })
      token = a.json.token
      return { ...r, user: a.json.record }
    },
    async superuser() {
      const a = await req("POST", "/api/collections/_superusers/auth-with-password", {
        identity: SUPERUSER.email,
        password: SUPERUSER.password,
      })
      token = a.json.token
      return a
    },
  }
}

/** Legt ein Konto als Superuser an und meldet es an (für geschlossene Registrierung). */
export async function userViaSuperuser(url, email, fields = {}, password = "passwort-12345") {
  const su = client(url)
  await su.superuser()
  const r = await su.req("POST", "/api/collections/users/records", { email, password, passwordConfirm: password, ...fields })
  if (r.status !== 200) throw new Error("Konto anlegen fehlgeschlagen: " + JSON.stringify(r.json))
  const c = client(url)
  const a = await c.req("POST", "/api/collections/users/auth-with-password", { identity: email, password })
  c.setToken(a.json.token)
  return { c, user: a.json.record }
}
