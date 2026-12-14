/// <reference path="../pb_data/types.d.ts" />

// Server-Teil des Moduls Bewegung. Wird von scripts/server-dirs.mjs nach pb_hooks kopiert;
// gemeinsamer Code liegt dort unter ${__hooks}/bewegung/.

// ---------------------------------------------------------------------------
// Einstellungen: nur bei eingeschaltetem Modul neu anlegen; ID = ID der Person
// ---------------------------------------------------------------------------
onRecordCreateRequest((e) => {
  if (!require(`${__hooks}/lib/core.js`).moduleEnabled(e.app, "bewegung")) throw new ForbiddenError("Das Modul Bewegung ist auf dieser Instanz abgeschaltet.")
  if (e.record.id !== e.record.getString("user")) {
    throw new BadRequestError("Die ID der Einstellungen muss die ID der Person sein.", { id: new ValidationError("id_not_user", "ID muss die ID der Person sein.") })
  }
  e.next()
  require(`${__hooks}/bewegung/metrics.js`).updateGoal(e.app, e.record)
}, "bewegung_settings")

// Wochenziel als Kennzahl am Tag der Änderung (Streak im Kern, Entscheidung 37)
onRecordUpdateRequest((e) => {
  e.next()
  require(`${__hooks}/bewegung/metrics.js`).updateGoal(e.app, e.record)
}, "bewegung_settings")

// ---------------------------------------------------------------------------
// Eigene Übungen: Stufen müssen auf Compendium-Codes zeigen
// ---------------------------------------------------------------------------
onRecordCreateRequest((e) => {
  if (!require(`${__hooks}/lib/core.js`).moduleEnabled(e.app, "bewegung")) throw new ForbiddenError("Das Modul Bewegung ist auf dieser Instanz abgeschaltet.")
  require(`${__hooks}/bewegung/checks.js`).checkLevels(e.record)
  e.next()
}, "bewegung_exercises")

onRecordUpdateRequest((e) => {
  require(`${__hooks}/bewegung/checks.js`).checkLevels(e.record)
  e.next()
}, "bewegung_exercises")

// ---------------------------------------------------------------------------
// Trainings: nur bei eingeschaltetem Modul. Jede Änderung aktualisiert die Kennzahlen
// bewegung.minuten und bewegung.verbrauch_kcal des Tages. Nur bei API-Anfragen,
// damit das Löschen eines Kontos (cascadeDelete) keine Kennzahlen neu anlegt.
// ---------------------------------------------------------------------------
onRecordCreateRequest((e) => {
  if (!require(`${__hooks}/lib/core.js`).moduleEnabled(e.app, "bewegung")) throw new ForbiddenError("Das Modul Bewegung ist auf dieser Instanz abgeschaltet.")
  e.next()
  require(`${__hooks}/bewegung/metrics.js`).updateDay(e.app, e.record.getString("user"), e.record.getString("date"))
}, "bewegung_entries")

onRecordUpdateRequest((e) => {
  if (!require(`${__hooks}/lib/core.js`).moduleEnabled(e.app, "bewegung")) throw new ForbiddenError("Das Modul Bewegung ist auf dieser Instanz abgeschaltet.")
  const before = e.record.original().getString("date")
  e.next()
  const m = require(`${__hooks}/bewegung/metrics.js`)
  const u = e.record.getString("user")
  m.updateDay(e.app, u, e.record.getString("date"))
  if (before !== e.record.getString("date")) m.updateDay(e.app, u, before)
}, "bewegung_entries")

onRecordDeleteRequest((e) => {
  e.next()
  require(`${__hooks}/bewegung/metrics.js`).updateDay(e.app, e.record.getString("user"), e.record.getString("date"))
}, "bewegung_entries")

// ---------------------------------------------------------------------------
// Abläufe: nur bei eingeschaltetem Modul neu anlegen; Übungen prüfen
// ---------------------------------------------------------------------------
onRecordCreateRequest((e) => {
  if (!require(`${__hooks}/lib/core.js`).moduleEnabled(e.app, "bewegung")) throw new ForbiddenError("Das Modul Bewegung ist auf dieser Instanz abgeschaltet.")
  require(`${__hooks}/bewegung/checks.js`).checkItems(e.record)
  e.next()
}, "bewegung_routines")

onRecordUpdateRequest((e) => {
  require(`${__hooks}/bewegung/checks.js`).checkItems(e.record)
  e.next()
}, "bewegung_routines")
