/// <reference path="../../pb_data/types.d.ts" />

// Gemeinsame Funktionen des Kerns für die Hooks.

/** Kennzahlen, die der Kern selbst liefert (Entscheidung 12). */
const CORE_METRICS = ["core.gewicht_kg"]

/**
 * Freie Registrierung erlaubt? Allein der Schalter in der App zählt (Entscheidung 11).
 * ZTH_OPEN_SIGNUP setzt nur beim allerersten Start den Anfangswert (Migration).
 */
function openSignup(app) {
  try {
    return app.findFirstRecordByFilter("core_settings", "key = 'open_signup'").getString("value") === "true"
  } catch (_) {
    return false
  }
}

const INVITE_DAYS = 7

/** Gültige Einladung zum Code finden, sonst null. */
function findInvite(app, code) {
  if (!code || typeof code !== "string") return null
  try {
    const inv = app.findFirstRecordByFilter("core_invites", "code = {:c}", { c: code })
    if (inv.getBool("revoked") || inv.getString("used_by")) return null
    if (inv.getDateTime("expires").time().unix() < new Date().getTime() / 1000) return null
    return inv
  } catch (_) {
    return null
  }
}

/** Anzahl der Konten mit Rolle admin. */
function adminCount(app) {
  return app.countRecords("users", $dbx.hashExp({ role: "admin" }))
}

/**
 * Kennzahl prüfen (Entscheidung 8): Schlüssel "<source_module>.<name>", vom Modul in seiner
 * Beschreibung angemeldet (registry.js, erzeugt aus den Beschreibungen in modules/), Modul nicht abgeschaltet.
 * Code-Konvention, keine Sicherheitsgrenze: Die API-Regeln schützen die Daten der Nutzer.
 */
function checkMetric(app, record) {
  const key = record.getString("key")
  const source = record.getString("source_module")
  if (key.split(".")[0] !== source) {
    throw new BadRequestError("Der Schlüssel der Kennzahl passt nicht zum Quellmodul.", {
      key: new ValidationError("metric_source_mismatch", "Schlüssel muss mit „" + source + ".“ beginnen."),
    })
  }
  const catalog = require(`${__hooks}/lib/registry.js`).metrics
  const allowed = source === "core" ? CORE_METRICS : catalog[source]
  if (!allowed || allowed.indexOf(key) === -1) {
    throw new BadRequestError("Diese Kennzahl hat kein Modul angemeldet.", {
      key: new ValidationError("metric_unknown", "Unbekannte Kennzahl „" + key + "“."),
    })
  }
  if (!moduleEnabled(app, source)) {
    throw new BadRequestError("Das Modul ist auf dieser Instanz abgeschaltet.", {
      source_module: new ValidationError("module_disabled", "Modul „" + source + "“ ist abgeschaltet."),
    })
  }
}

/** Modul auf der Instanz an? Ohne Eintrag in core_modules: ja. */
function moduleEnabled(app, id) {
  try {
    return app.findFirstRecordByFilter("core_modules", "module = {:m}", { m: id }).getBool("enabled")
  } catch (_) {
    return true
  }
}

/**
 * Kennzahl eines Tages setzen (Entscheidung 3). value = null entfernt sie.
 * Für Hooks im Kern und in Modulen; die Prüfung in checkMetric gilt auch hier.
 */
function setMetric(app, userId, date, key, sourceModule, unit, value) {
  let rec = null
  try {
    rec = app.findFirstRecordByFilter("core_metrics", "user = {:u} && date = {:d} && key = {:k}", { u: userId, d: date, k: key })
  } catch (_) {}
  // value ist ein Pflichtfeld; 0 gilt in PocketBase als leer, deshalb wie „keine Kennzahl“
  if (value === null || value === 0) {
    if (rec) app.delete(rec)
    return
  }
  if (!rec) {
    rec = new Record(app.findCollectionByNameOrId("core_metrics"))
    rec.set("user", userId)
    rec.set("date", date)
    rec.set("key", key)
    rec.set("source_module", sourceModule)
    rec.set("unit", unit)
  }
  rec.set("value", value)
  app.save(rec)
}

/**
 * Gewicht als Kennzahl core.gewicht_kg spiegeln (Entscheidung 12), damit Module neu rechnen
 * können, ohne die Tabelle des Kerns zu lesen. weight = null entfernt die Kennzahl des Tages.
 */
function mirrorWeight(app, userId, date, weight) {
  setMetric(app, userId, date, "core.gewicht_kg", "core", "kg", weight)
}

// ---------------------------------------------------------------------------
// Profil (core_profiles): Prüfungen, die das Schema allein nicht ausdrückt
// ---------------------------------------------------------------------------
const MIN_AGE = 16
const MODULE_ID = /^[a-z][a-z0-9_]*$/
const SAFETY_KEY = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/

/** Gibt die Fehler je Feld zurück, leer wenn alles stimmt. */
function profileProblems(record, isCreate) {
  const problems = {}
  if (isCreate && record.id !== record.getString("user")) problems.id = "Die ID des Profils muss die ID der Person sein."
  const year = record.getInt("birth_year")
  // Mindestalter 16 (Entscheidung 20): wer dieses Jahr 16 wird, darf sich einrichten
  if (year && year > new Date().getFullYear() - MIN_AGE) problems.birth_year = "Die App ist ab 16 Jahren."
  const mods = parseJson(record.getString("modules"))
  if (mods !== null && (!Array.isArray(mods) || mods.length > 50 || mods.some((m) => typeof m !== "string" || !MODULE_ID.test(m)))) {
    problems.modules = "Modulwahl muss eine Liste von Modul-IDs sein."
  }
  const safety = parseJson(record.getString("safety"))
  if (safety !== null) {
    const ok =
      typeof safety === "object" &&
      !Array.isArray(safety) &&
      Object.keys(safety).length <= 200 &&
      Object.keys(safety).every((k) => SAFETY_KEY.test(k) && typeof safety[k] === "boolean")
    if (!ok) problems.safety = "Sicherheitsantworten müssen die Form { \"modul.frage\": ja/nein } haben."
  }
  return problems
}

/** Wirft einen 400-Fehler mit Meldung je Feld, wenn das Profil ungültig ist. */
function checkProfile(record, isCreate) {
  const problems = profileProblems(record, isCreate)
  const fields = Object.keys(problems)
  if (!fields.length) return
  const data = {}
  for (const f of fields) data[f] = new ValidationError("invalid", problems[f])
  throw new BadRequestError("Das Profil enthält ungültige Angaben.", data)
}

function parseJson(raw) {
  if (raw === null || raw === undefined) return null
  const s = typeof raw === "string" ? raw : String(raw)
  if (s === "" || s === "null") return null
  try {
    return JSON.parse(s)
  } catch (_) {
    return undefined
  }
}

// ---------------------------------------------------------------------------
// Export und Löschen (Entscheidung 16)
// ---------------------------------------------------------------------------

/** Alle Tabellen mit Feld `user`, das auf users verweist. */
function userTables(app) {
  const users = app.findCollectionByNameOrId("users")
  const out = []
  for (const c of app.findAllCollections("base")) {
    const f = c.fields.getByName("user")
    if (f && f.type() === "relation" && f.collectionId === users.id) out.push(c)
  }
  return out.sort((a, b) => (a.name < b.name ? -1 : 1))
}

/** Zeilen der Person aus allen Tabellen mit Feld `user`, nach Tabelle. */
function exportUser(app, user) {
  const tables = {}
  for (const c of userTables(app)) {
    const rows = app.findRecordsByFilter(c.name, "user = {:u}", "created", 0, 0, { u: user.id })
    tables[c.name] = rows.map((r) => r.publicExport())
  }
  return tables
}

/**
 * Alle Daten zurücksetzen, Konto behalten: löscht die Zeilen der Person aus jeder Tabelle
 * mit Feld `user` (Kern und Module, auch Profil, Erinnerungen und Push-Abos), in einer Transaktion.
 * Das Konto selbst (E-Mail, Passwort, Name, Rolle) bleibt. Gibt die Anzahl je Tabelle zurück.
 */
function resetUser(app, user) {
  const counts = {}
  app.runInTransaction((tx) => {
    for (const c of userTables(tx)) {
      const rows = tx.findRecordsByFilter(c.name, "user = {:u}", "", 0, 0, { u: user.id })
      for (const r of rows) tx.delete(r)
      counts[c.name] = rows.length
    }
  })
  return counts
}

// ---------------------------------------------------------------------------
// Datensicherung
// ---------------------------------------------------------------------------

/** ZTH_BACKUP_S3_* in die Einstellungen übernehmen, wenn ein Bucket gesetzt ist. */
function applyBackupEnv(app) {
  const env = (k) => String($os.getenv("ZTH_BACKUP_S3_" + k) || "").trim()
  const bucket = env("BUCKET")
  if (!bucket) return
  const settings = app.settings()
  const s3 = settings.backups.s3
  s3.enabled = true
  s3.bucket = bucket
  s3.region = env("REGION")
  s3.endpoint = env("ENDPOINT")
  s3.accessKey = env("ACCESS_KEY")
  s3.secret = env("SECRET")
  s3.forcePathStyle = env("FORCE_PATH_STYLE").toLowerCase() === "true"
  app.save(settings)
}

/** Letztes Backup und Einstellungen, ohne Zugangsdaten. */
function backupStatus(app) {
  const settings = app.settings()
  const fsys = app.newBackupsFilesystem()
  let files = []
  try {
    files = fsys.list("")
  } finally {
    fsys.close()
  }
  let last = null
  for (const f of files) {
    const t = f.modTime.unixMilli()
    if (!last || t > last.t) last = { t, name: f.key, size: f.size }
  }
  return {
    cron: settings.backups.cron,
    keep: settings.backups.cronMaxKeep,
    s3: !!settings.backups.s3.enabled,
    count: files.length,
    last: last ? { name: last.name, time: new Date(last.t).toISOString(), size: last.size } : null,
  }
}

/** Urlaub: Ende nicht vor dem Beginn, höchstens 366 Tage (Daten als YYYY-MM-DD, lokal). */
function checkVacation(record) {
  const from = record.getString("from")
  const to = record.getString("to")
  const days = (Date.parse(to + "T12:00:00Z") - Date.parse(from + "T12:00:00Z")) / 86400000
  if (!(days >= 0)) throw new BadRequestError("Das Ende des Urlaubs liegt vor dem Beginn.", { to: new ValidationError("before_from", "Ende vor Beginn.") })
  if (days > 365) throw new BadRequestError("Ein Urlaub dauert höchstens ein Jahr.", { to: new ValidationError("too_long", "Höchstens ein Jahr.") })
}

/** Betreiber für die Seite „Datenschutz“: Name und Kontakt, leer wenn nicht eingetragen. */
function operatorInfo(app) {
  try {
    const v = JSON.parse(String(app.findFirstRecordByFilter("core_settings", "key = 'operator'").get("value") || "{}")) || {}
    return { name: typeof v.name === "string" ? v.name : "", contact: typeof v.contact === "string" ? v.contact : "" }
  } catch (_) {
    return { name: "", contact: "" }
  }
}

/** Einstellung "operator" prüfen: { name, contact } als Text, je höchstens 200 Zeichen */
function checkSetting(record) {
  if (record.getString("key") !== "operator") return
  let v = null
  try {
    v = JSON.parse(String(record.get("value") || "null"))
  } catch (_) {}
  const ok = v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).every((k) => (k === "name" || k === "contact") && typeof v[k] === "string" && v[k].length <= 200)
  if (!ok) throw new BadRequestError("Name und Kontakt sind Text mit höchstens 200 Zeichen.", { value: new ValidationError("invalid", "Ungültige Angaben.") })
}

module.exports = { operatorInfo, checkSetting, checkVacation, applyBackupEnv, backupStatus, userTables, exportUser, resetUser, profileProblems, checkProfile, openSignup, findInvite, adminCount, INVITE_DAYS, checkMetric, moduleEnabled, setMetric, mirrorWeight, CORE_METRICS }
