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
