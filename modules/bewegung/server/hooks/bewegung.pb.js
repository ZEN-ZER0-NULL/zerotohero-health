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
