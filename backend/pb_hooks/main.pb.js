/// <reference path="../pb_data/types.d.ts" />

// Hinweis: PocketBase führt jeden Handler isoliert aus. Gemeinsamer Code
// wird deshalb innerhalb der Handler per require() geladen.

// ---------------------------------------------------------------------------
// Konten, Registrierung und Einladungen
// ---------------------------------------------------------------------------
// Registrierung: frei, wenn der Admin sie in der App geöffnet hat (Entscheidung 11),
// sonst nur mit gültiger Einladung (Feld "invite" im Anfrage-Body) oder durch den Betreiber.
onRecordCreateRequest((e) => {
  const core = require(`${__hooks}/lib/core.js`)
  if (e.hasSuperuserAuth() || core.openSignup(e.app)) return e.next()
  const code = e.requestInfo().body["invite"]
  const invite = core.findInvite(e.app, code)
  if (!invite) {
    throw new ForbiddenError(
      code ? "Die Einladung ist ungültig, abgelaufen oder schon benutzt." : "Die Registrierung ist auf dieser Instanz geschlossen.",
    )
  }
  e.next()
  invite.set("used_by", e.record.id)
  e.app.save(invite)
}, "users")

// Öffentlich: Ist die Registrierung offen? Für die Anmeldeseite.
routerAdd("GET", "/api/core/signup", (e) => {
  return e.json(200, { open: require(`${__hooks}/lib/core.js`).openSignup(e.app) })
})

// Einladung prüfen, ohne sie zu verraten: nur gültig ja/nein.
routerAdd("GET", "/api/core/invite/{code}", (e) => {
  const ok = !!require(`${__hooks}/lib/core.js`).findInvite(e.app, e.request.pathValue("code"))
  return e.json(200, { valid: ok })
})

// Kontenliste für Admins in der App. PocketBase zeigt fremde E-Mail-Adressen sonst nur dem
// Betreiber; eine manageRule würde Admins auch Passwörter ändern lassen. Daher eigene Route.
routerAdd("GET", "/api/core/accounts", (e) => {
  if (!e.auth || e.auth.collection().name !== "users" || e.auth.getString("role") !== "admin") {
    throw new ForbiddenError("Nur für Admins.")
  }
  const rows = e.app.findRecordsByFilter("users", "", "email", 0, 0)
  return e.json(
    200,
    rows.map((r) => ({ id: r.id, email: r.email(), role: r.getString("role"), created: r.getString("created") })),
  )
}, $apis.requireAuth("users"))

// Neue Einladung: Code, Ablauf (7 Tage) und Ersteller setzt der Server
onRecordCreateRequest((e) => {
  const core = require(`${__hooks}/lib/core.js`)
  e.record.set("code", $security.randomString(32))
  e.record.set("expires", new DateTime().addDate(0, 0, core.INVITE_DAYS))
  e.record.set("created_by", e.auth ? e.auth.id : "")
  e.record.set("used_by", "")
  e.record.set("revoked", false)
  return e.next()
}, "core_invites")

// Der letzte Admin kann sich die Rolle nicht nehmen (sonst verwaltet niemand mehr die Instanz)
onRecordUpdateRequest((e) => {
  const before = e.record.original().getString("role")
  if (before === "admin" && e.record.getString("role") !== "admin" && !e.hasSuperuserAuth()) {
    if (require(`${__hooks}/lib/core.js`).adminCount(e.app) <= 1) {
      throw new BadRequestError("Die Instanz braucht mindestens einen Admin.", {
        role: new ValidationError("last_admin", "Der letzte Admin kann seine Rolle nicht abgeben."),
      })
    }
  }
  return e.next()
}, "users")

// Der letzte Admin kann sein Konto nicht löschen (erst einen anderen Admin ernennen)
onRecordDeleteRequest((e) => {
  if (e.record.getString("role") === "admin" && !e.hasSuperuserAuth()) {
    if (require(`${__hooks}/lib/core.js`).adminCount(e.app) <= 1) {
      throw new BadRequestError("Der letzte Admin kann sein Konto nicht löschen. Ernenne vorher einen anderen Admin.")
    }
  }
  return e.next()
}, "users")

// Neue Konten bekommen die Rolle "user", wenn keine gesetzt ist.
onRecordCreate((e) => {
  if (!e.record.getString("role")) e.record.set("role", "user")
  return e.next()
}, "users")

// ---------------------------------------------------------------------------
// Kennzahlen: nur angemeldete Schlüssel des eigenen Moduls, Modul nicht abgeschaltet
// (Entscheidungen 8 und 9).
// ---------------------------------------------------------------------------
onRecordCreate((e) => {
  require(`${__hooks}/lib/core.js`).checkMetric(e.app, e.record)
  return e.next()
}, "core_metrics")

onRecordUpdate((e) => {
  require(`${__hooks}/lib/core.js`).checkMetric(e.app, e.record)
  return e.next()
}, "core_metrics")

// ---------------------------------------------------------------------------
// Abgleich: Die letzte Änderung gewinnt (Entscheidung 17). Für alle Tabellen mit
// Feld `changed`: Ein älterer Stand als der gespeicherte wird mit 409 abgelehnt,
// das Gerät übernimmt dann den Stand des Servers.
// ---------------------------------------------------------------------------
onRecordUpdateRequest((e) => {
  if (e.collection.fields.getByName("changed")) {
    const incoming = e.record.getFloat("changed")
    const stored = e.record.original().getFloat("changed")
    if (incoming > 0 && incoming < stored) {
      throw new ApiError(409, "Auf dem Server liegt ein neuerer Stand.", {})
    }
  }
  return e.next()
})

// ---------------------------------------------------------------------------
// Gewicht: jede Änderung als Kennzahl core.gewicht_kg spiegeln (Entscheidung 12)
// ---------------------------------------------------------------------------
onRecordAfterCreateSuccess((e) => {
  const r = e.record
  require(`${__hooks}/lib/core.js`).mirrorWeight(e.app, r.getString("user"), r.getString("date"), r.getFloat("weight_kg"))
  return e.next()
}, "core_weights")

onRecordAfterUpdateSuccess((e) => {
  const r = e.record
  const core = require(`${__hooks}/lib/core.js`)
  const before = r.original()
  if (before.getString("date") !== r.getString("date")) core.mirrorWeight(e.app, r.getString("user"), before.getString("date"), null)
  core.mirrorWeight(e.app, r.getString("user"), r.getString("date"), r.getFloat("weight_kg"))
  return e.next()
}, "core_weights")

onRecordAfterDeleteSuccess((e) => {
  const r = e.record
  require(`${__hooks}/lib/core.js`).mirrorWeight(e.app, r.getString("user"), r.getString("date"), null)
  return e.next()
}, "core_weights")

// ---------------------------------------------------------------------------
// Profil: Grenzen, die das Schema nicht ausdrückt (Geburtsjahr nicht in der Zukunft,
// Form von Modulwahl und Sicherheitsantworten, ID = Person)
// ---------------------------------------------------------------------------
onRecordCreateRequest((e) => {
  require(`${__hooks}/lib/core.js`).checkProfile(e.record, true)
  return e.next()
}, "core_profiles")
onRecordUpdateRequest((e) => {
  require(`${__hooks}/lib/core.js`).checkProfile(e.record, false)
  return e.next()
}, "core_profiles")

// ---------------------------------------------------------------------------
// Export: alle eigenen Daten als JSON (Entscheidung 16). Erfasst jede Tabelle mit
// Feld `user` (Verknüpfung zu users), auch die der Module. Nur Zeilen mit der eigenen ID;
// Katalog-Einträge (leeres `user`) und Daten anderer bleiben draußen. Keine Passwort-Hashes.
// ---------------------------------------------------------------------------
routerAdd("GET", "/api/core/export", (e) => {
  const tables = require(`${__hooks}/lib/core.js`).exportUser(e.app, e.auth)
  const me = e.auth
  return e.json(200, {
    format: "zerotohero-health-export",
    version: 1,
    exported: new Date().toISOString(),
    account: { id: me.id, email: me.email(), name: me.getString("name"), role: me.getString("role"), created: me.getString("created") },
    tables,
  })
}, $apis.requireAuth("users"))

// ---------------------------------------------------------------------------
// Zurücksetzen: alle eigenen Daten löschen, Konto behalten (Entscheidung 51). Gleiche Tabellen
// wie beim Export. Danach beginnt die App mit der Einrichtung.
// ---------------------------------------------------------------------------
routerAdd("POST", "/api/core/reset", (e) => {
  const deleted = require(`${__hooks}/lib/core.js`).resetUser(e.app, e.auth)
  return e.json(200, { deleted })
}, $apis.requireAuth("users"))

// ---------------------------------------------------------------------------
// Datensicherung: optional Upload auf S3 über ZTH_BACKUP_S3_* (bei jedem Start übernommen).
// Ohne ZTH_BACKUP_S3_BUCKET bleibt die Einstellung, wie sie ist (auch aus /_/).
// ---------------------------------------------------------------------------
onBootstrap((e) => {
  e.next()
  require(`${__hooks}/lib/core.js`).applyBackupEnv(e.app)
})

// Stand der Backups für Admins in der App: letztes Backup, Anzahl, Zeitplan, S3 an/aus
routerAdd("GET", "/api/core/backups", (e) => {
  if (e.auth.getString("role") !== "admin") throw new ForbiddenError("Nur für Admins.")
  return e.json(200, require(`${__hooks}/lib/core.js`).backupStatus(e.app))
}, $apis.requireAuth("users"))

// ---------------------------------------------------------------------------
// Urlaub: Ende nicht vor dem Beginn, höchstens ein Jahr am Stück
// ---------------------------------------------------------------------------
onRecordCreateRequest((e) => {
  require(`${__hooks}/lib/core.js`).checkVacation(e.record)
  e.next()
}, "core_vacations")

onRecordUpdateRequest((e) => {
  require(`${__hooks}/lib/core.js`).checkVacation(e.record)
  e.next()
}, "core_vacations")

// ---------------------------------------------------------------------------
// Datenschutz: Betreiber der Instanz (Name, Kontakt) für alle angemeldeten Personen lesbar.
// Eintragen dürfen nur Admins (Regeln von core_settings).
// ---------------------------------------------------------------------------
routerAdd("GET", "/api/core/operator", (e) => {
  return e.json(200, require(`${__hooks}/lib/core.js`).operatorInfo(e.app))
}, $apis.requireAuth("users"))

onRecordUpdateRequest((e) => {
  require(`${__hooks}/lib/core.js`).checkSetting(e.record)
  e.next()
}, "core_settings")

// ---------------------------------------------------------------------------
// Erinnerungen per Web Push (Entscheidung 39)
// ---------------------------------------------------------------------------
// Abo eines Geräts: nur bekannte Push-Dienste. Meldet sich auf dem Gerät eine andere Person an,
// geht das Abo (gleiche Adresse) auf sie über.
onRecordCreateRequest((e) => {
  const push = require(`${__hooks}/lib/push.js`)
  push.checkSubscription(e.record)
  const endpoint = e.record.getString("endpoint")
  for (const old of e.app.findRecordsByFilter("core_push", "endpoint = {:e}", "", 0, 0, { e: endpoint })) e.app.delete(old)
  e.next()
}, "core_push")

onRecordCreateRequest((e) => {
  require(`${__hooks}/lib/push.js`).checkReminders(e.record, true)
  e.next()
}, "core_reminders")

onRecordUpdateRequest((e) => {
  require(`${__hooks}/lib/push.js`).checkReminders(e.record, false)
  e.next()
}, "core_reminders")

// Öffentlicher VAPID-Schlüssel für pushManager.subscribe
routerAdd("GET", "/api/core/push/key", (e) => {
  return e.json(200, { key: require(`${__hooks}/lib/push.js`).vapidKeys(e.app).pub })
}, $apis.requireAuth("users"))

// Der Service Worker holt die Texte mit der Adresse seines Abos ab (Push kommt ohne Inhalt).
routerAdd("POST", "/api/core/push/inbox", (e) => {
  const body = e.requestInfo().body
  return e.json(200, { messages: require(`${__hooks}/lib/push.js`).takeInbox(e.app, body["endpoint"]) })
})

// Durchlauf von Hand mit vorgegebener Zeit, nur für den Betreiber (Tests mit künstlicher Uhr)
routerAdd("POST", "/api/core/push/run", (e) => {
  const now = e.requestInfo().body["now"]
  return e.json(200, require(`${__hooks}/lib/push.js`).run(e.app, typeof now === "string" && now ? now : null))
}, $apis.requireSuperuserAuth())

// Jede Minute: fällige Erinnerungen verschicken. Tests mit künstlicher Uhr schalten das ab
// (ZTH_PUSH_CRON=off), damit die echte Uhr nicht dazwischenfunkt.
if (String($os.getenv("ZTH_PUSH_CRON") || "").toLowerCase() !== "off") {
  cronAdd("zth_push", "* * * * *", () => {
    require(`${__hooks}/lib/push.js`).run($app, null)
  })
}

// Schlüssel gleich beim Start erzeugen, nicht erst beim ersten Abo
onBootstrap((e) => {
  e.next()
  try {
    require(`${__hooks}/lib/push.js`).vapidKeys(e.app)
  } catch (err) {
    e.app.logger().error("VAPID-Schlüssel fehlen", "error", String(err))
  }
})
