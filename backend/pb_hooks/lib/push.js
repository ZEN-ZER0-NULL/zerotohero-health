/// <reference path="../../pb_data/types.d.ts" />

// Erinnerungen per Web Push (Etappe 5, Entscheidung 39).
// Der Server signiert VAPID-Token selbst (lib/vapid.js) und schickt Push ohne Inhalt.
// Den Text holt das Gerät danach mit seiner Abo-Adresse ab (POST /api/core/push/inbox).
// So braucht es keine Verschlüsselung des Inhalts und keinen Zusatzdienst.

const HEX = "0123456789abcdef"
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const TZ = /^[A-Za-z][A-Za-z0-9_+\-]*(\/[A-Za-z0-9_+\-]+){0,2}$/
/** Erinnerung gilt so lange nach ihrer Uhrzeit als fällig (Minuten), falls der Server kurz aus war */
const WINDOW_MIN = 60
/** so viele Tage bleibt das Protokoll der verschickten Erinnerungen */
const SENT_KEEP_DAYS = 14
/** höchstens so viele Texte warten pro Gerät */
const PENDING_MAX = 10
/**
 * Push-Dienste der Browser (Chrome/Android, Firefox, Safari, Edge). Nur an diese Adressen schickt
 * der Server, damit Nutzer ihn nicht an beliebige Adressen senden lassen. ZTH_PUSH_HOSTS ergänzt
 * weitere Ursprünge (kommagetrennt, z. B. https://push.example.org).
 */
const PUSH_HOSTS = ["fcm.googleapis.com", "updates.push.services.mozilla.com", ".push.apple.com", ".notify.windows.com"]
/** Kontakt im VAPID-Token für die Push-Dienste, wenn ZTH_PUSH_CONTACT fehlt */
const DEFAULT_CONTACT = "https://github.com/ZEN-ZER0-NULL/zerotohero-health"

function env(k) {
  return String($os.getenv(k) || "").trim()
}

/** VAPID-Schlüssel der Instanz; beim ersten Aufruf erzeugt und in core_secrets gespeichert. */
function vapidKeys(app) {
  try {
    const v = JSON.parse(String(app.findFirstRecordByFilter("core_secrets", "key = 'vapid'").get("value")))
    if (v && v.priv && v.pub) return v
  } catch (_) {}
  const vapid = require(`${__hooks}/lib/vapid.js`)
  let keys = null
  // ein zufälliger Wert liegt fast nie außerhalb der Kurve; dann neu würfeln
  for (let i = 0; i < 5 && !keys; i++) {
    try {
      keys = vapid.keysFromHex($security.randomStringWithAlphabet(64, HEX))
    } catch (_) {}
  }
  if (!keys) throw new Error("VAPID-Schlüssel konnten nicht erzeugt werden.")
  const rec = new Record(app.findCollectionByNameOrId("core_secrets"))
  rec.set("key", "vapid")
  rec.set("value", keys)
  app.save(rec)
  return keys
}

/** Ursprung (Schema, Host, Port) einer Adresse, sonst "" */
function origin(url) {
  const m = /^(https?):\/\/([^\/?#@\s]+)(?:[\/?#]|$)/i.exec(String(url || ""))
  return m ? m[1].toLowerCase() + "://" + m[2].toLowerCase() : ""
}

/** Darf der Server an diese Abo-Adresse schicken? */
function allowedEndpoint(url) {
  const o = origin(url)
  if (!o) return false
  const extra = env("ZTH_PUSH_HOSTS")
    .split(",")
    .map((s) => s.trim().toLowerCase().replace(/\/+$/, ""))
    .filter(Boolean)
  if (extra.indexOf(o) !== -1) return true
  if (o.indexOf("https://") !== 0) return false
  const host = o.slice(8)
  if (host.indexOf(":") !== -1) return false
  return PUSH_HOSTS.some((h) => (h[0] === "." ? host.length > h.length && host.slice(-h.length) === h : host === h))
}

/** Neues Abo prüfen: nur bekannte Push-Dienste, Texte setzt nur der Server. */
function checkSubscription(record) {
  if (!allowedEndpoint(record.getString("endpoint"))) {
    throw new BadRequestError("Dieser Push-Dienst ist auf der Instanz nicht erlaubt.", {
      endpoint: new ValidationError("push_host", "Unbekannter Push-Dienst."),
    })
  }
  record.set("pending", [])
}

/** Einstellungen der Erinnerungen prüfen (core_reminders). */
function checkReminders(record, isCreate) {
  const catalog = require(`${__hooks}/lib/registry.js`).reminders || {}
  const problems = {}
  if (isCreate && record.id !== record.getString("user")) problems.id = "Die ID muss die ID der Person sein."
  const tz = record.getString("tz")
  if (tz && !TZ.test(tz)) problems.tz = "Unbekannte Zeitzone."
  let items = null
  try {
    items = JSON.parse(String(record.get("items") || "null"))
  } catch (_) {
    items = undefined
  }
  if (items !== null) {
    const ok =
      typeof items === "object" &&
      !Array.isArray(items) &&
      Object.keys(items).every((k) => {
        const v = items[k]
        return catalog[k] && v && typeof v === "object" && typeof v.on === "boolean" && (v.time === undefined || TIME.test(v.time))
      })
    if (!ok) problems.items = "Erinnerungen müssen die Form { \"modul.name\": { on, time } } haben."
  }
  const fields = Object.keys(problems)
  if (!fields.length) return
  const data = {}
  for (const f of fields) data[f] = new ValidationError("invalid", problems[f])
  throw new BadRequestError("Die Erinnerungen enthalten ungültige Angaben.", data)
}

/** Lokaler Tag und Uhrzeit zu einem Zeitpunkt in einer Zeitzone (Regel 12) */
function localNow(now, tz) {
  const zone = new Timezone(tz && TZ.test(tz) ? tz : "UTC")
  const s = now.time().in(zone).format("2006-01-02 15:04")
  return { date: s.slice(0, 10), time: s.slice(11, 16) }
}

function minutes(hhmm) {
  return parseInt(hhmm.slice(0, 2), 10) * 60 + parseInt(hhmm.slice(3, 5), 10)
}

/** Fällig: Uhrzeit erreicht und höchstens WINDOW_MIN Minuten her (am selben lokalen Tag) */
function due(time, nowTime) {
  const d = minutes(nowTime) - minutes(time)
  return d >= 0 && d < WINDOW_MIN
}

function exists(app, collection, filter, params) {
  try {
    app.findFirstRecordByFilter(collection, filter, params)
    return true
  } catch (_) {
    return false
  }
}

/** Module, die die Person gewählt hat; null = keine Auswahl gespeichert */
function chosenModules(app, userId) {
  try {
    const list = JSON.parse(String(app.findRecordById("core_profiles", userId).get("modules") || "null"))
    return Array.isArray(list) ? list : null
  } catch (_) {
    return null
  }
}

/**
 * Fällige Erinnerungen einer Person. Bedingung: an, Uhrzeit erreicht, kein Urlaub, Modul auf der
 * Instanz an und von der Person gewählt, Kennzahl am lokalen Tag noch leer, heute noch nicht verschickt.
 */
function dueReminders(app, rec, now) {
  const core = require(`${__hooks}/lib/core.js`)
  const catalog = require(`${__hooks}/lib/registry.js`).reminders || {}
  let items = {}
  try {
    items = JSON.parse(String(rec.get("items") || "{}")) || {}
  } catch (_) {}
  const user = rec.getString("user")
  const local = localNow(now, rec.getString("tz"))
  const keys = Object.keys(items).filter((k) => catalog[k] && items[k] && items[k].on === true && due(items[k].time || catalog[k].time, local.time))
  if (!keys.length) return { local, keys: [] }
  if (exists(app, "core_vacations", "user = {:u} && from <= {:d} && to >= {:d}", { u: user, d: local.date })) return { local, keys: [] }
  const chosen = chosenModules(app, user)
  const out = keys.filter((k) => {
    const def = catalog[k]
    if (chosen && chosen.indexOf(def.module) === -1) return false
    if (!core.moduleEnabled(app, def.module)) return false
    if (exists(app, "core_metrics", "user = {:u} && date = {:d} && key = {:k}", { u: user, d: local.date, k: def.unless })) return false
    return !exists(app, "core_push_sent", "user = {:u} && reminder = {:r} && date = {:d}", { u: user, r: k, d: local.date })
  })
  return { local, keys: out }
}

/** Push ohne Inhalt an ein Gerät. Gibt den HTTP-Status zurück (0 bei Netzfehler). */
function sendPush(app, endpoint) {
  const keys = vapidKeys(app)
  const vapid = require(`${__hooks}/lib/vapid.js`)
  const contact = env("ZTH_PUSH_CONTACT") || DEFAULT_CONTACT
  // Ablauf nach echter Uhr, auch wenn ein Test eine künstliche Zeit vorgibt
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600
  const token = vapid.jwt(keys.priv, origin(endpoint), contact, exp)
  try {
    const res = $http.send({
      url: endpoint,
      method: "POST",
      body: "",
      headers: { TTL: "3600", Urgency: "normal", Authorization: "vapid t=" + token + ", k=" + keys.pub },
      timeout: 15,
    })
    return res.statusCode
  } catch (err) {
    app.logger().warn("Push nicht zugestellt", "error", String(err))
    return 0
  }
}

/**
 * Ein Durchlauf (jede Minute per Cron, im Test mit künstlicher Zeit).
 * nowIso: Zeitpunkt (ISO), sonst jetzt. Gibt Anzahl verschickter Erinnerungen und entfernter Abos zurück.
 */
function run(app, nowIso) {
  const now = nowIso ? new DateTime(nowIso) : new DateTime()
  const catalog = require(`${__hooks}/lib/registry.js`).reminders || {}
  const result = { reminders: 0, pushes: 0, removed: 0 }
  const rows = app.findRecordsByFilter("core_reminders", "", "", 0, 0)
  for (const rec of rows) {
    const user = rec.getString("user")
    const { local, keys } = dueReminders(app, rec, now)
    if (!keys.length) continue
    const subs = app.findRecordsByFilter("core_push", "user = {:u}", "", 0, 0, { u: user })
    if (!subs.length) continue
    const sentCol = app.findCollectionByNameOrId("core_push_sent")
    for (const k of keys) {
      const s = new Record(sentCol)
      s.set("user", user)
      s.set("reminder", k)
      s.set("date", local.date)
      app.save(s)
      result.reminders++
    }
    const messages = keys.map((k) => ({ key: k, module: catalog[k].module, title: catalog[k].title, body: catalog[k].text, date: local.date }))
    for (const sub of subs) {
      let pending = []
      try {
        pending = JSON.parse(String(sub.get("pending") || "[]")) || []
      } catch (_) {}
      sub.set("pending", pending.concat(messages).slice(-PENDING_MAX))
      app.save(sub)
      const status = sendPush(app, sub.getString("endpoint"))
      // 404/410: Abo gibt es beim Push-Dienst nicht mehr
      if (status === 404 || status === 410) {
        app.delete(sub)
        result.removed++
      } else if (status >= 200 && status < 300) result.pushes++
    }
  }
  // altes Protokoll aufräumen
  const cutoff = now.addDate(0, 0, -SENT_KEEP_DAYS).time().format("2006-01-02")
  for (const old of app.findRecordsByFilter("core_push_sent", "date < {:d}", "", 0, 0, { d: cutoff })) app.delete(old)
  return result
}

/** Wartende Texte eines Geräts abholen und leeren (für den Service Worker, ohne Anmeldung). */
function takeInbox(app, endpoint) {
  if (!endpoint || typeof endpoint !== "string") return []
  let sub
  try {
    sub = app.findFirstRecordByFilter("core_push", "endpoint = {:e}", { e: endpoint })
  } catch (_) {
    return []
  }
  let pending = []
  try {
    pending = JSON.parse(String(sub.get("pending") || "[]")) || []
  } catch (_) {}
  if (pending.length) {
    sub.set("pending", [])
    app.save(sub)
  }
  return pending.map((m) => ({ title: m.title, body: m.body, module: m.module }))
}

module.exports = { vapidKeys, allowedEndpoint, checkSubscription, checkReminders, localNow, due, dueReminders, sendPush, run, takeInbox, origin }
