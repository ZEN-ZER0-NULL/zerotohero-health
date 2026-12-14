/// <reference path="../pb_data/types.d.ts" />

// Hinweis: PocketBase führt jeden Handler isoliert aus. Gemeinsamer Code
// wird deshalb innerhalb der Handler per require() geladen.

// ---------------------------------------------------------------------------
// Registrierung: ZTH_OPEN_SIGNUP=false schaltet die freie Registrierung ab.
// Neue Konten legt dann nur der Betreiber im Admin-Bereich an (/_/).
// ---------------------------------------------------------------------------
onRecordCreateRequest((e) => {
  if (!require(`${__hooks}/lib/core.js`).openSignup() && !e.hasSuperuserAuth()) {
    throw new ForbiddenError("Die Registrierung ist auf dieser Instanz geschlossen.")
  }
  return e.next()
}, "users")

// Neue Konten bekommen die Rolle "user", wenn keine gesetzt ist.
onRecordCreate((e) => {
  if (!e.record.getString("role")) e.record.set("role", "user")
  return e.next()
}, "users")

// ---------------------------------------------------------------------------
// Kennzahlen: Schlüssel muss mit dem Modulnamen beginnen (Entscheidung 8).
// Die Prüfung gegen die angemeldeten Kennzahlen folgt mit dem Modul-Register.
// ---------------------------------------------------------------------------
onRecordCreate((e) => {
  require(`${__hooks}/lib/core.js`).checkMetric(e.record)
  return e.next()
}, "core_metrics")

onRecordUpdate((e) => {
  require(`${__hooks}/lib/core.js`).checkMetric(e.record)
  return e.next()
}, "core_metrics")
