/// <reference path="../pb_data/types.d.ts" />

// core_profiles: Profil aus der Einrichtung (Etappe 2). Ein Eintrag pro Person, seine ID ist
// die ID der Person, damit zwei Geräte offline nicht zwei Profile anlegen.
// Module lesen es nur über die Profil-Funktion des Kerns (Entscheidung 12).
// Geschrieben über die Offline-Warteschlange, deshalb mit Feld `changed` (Entscheidung 17).

const OWN = '@request.auth.id != "" && user = @request.auth.id'

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users")
    const profiles = new Collection({
      type: "base",
      name: "core_profiles",
      listRule: OWN,
      viewRule: OWN,
      createRule: '@request.auth.id != "" && @request.body.user = @request.auth.id',
      updateRule: OWN + " && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
      deleteRule: OWN,
      fields: [
        { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
        // Entscheidung 13: Geburtsjahr; Obergrenze (aktuelles Jahr) prüft der Hook
        { name: "birth_year", type: "number", min: 1900, max: 2100, onlyInt: true },
        // Entscheidung 14: Geschlecht für die Berechnung
        { name: "sex", type: "select", maxSelect: 1, values: ["female", "male", "unspecified"] },
        { name: "height_cm", type: "number", min: 100, max: 250 },
        // Aktivität in Beruf und Alltag, ohne Training (Plan, Entscheidung 4): Stufe 1 bis 5
        { name: "activity", type: "number", min: 1, max: 5, onlyInt: true },
        { name: "goal", type: "select", maxSelect: 1, values: ["lose", "maintain", "gain"] },
        { name: "target_weight_kg", type: "number", min: 20, max: 500 },
        // Modulwahl der Person (Entscheidung 9): IDs der eingeschalteten Module
        { name: "modules", type: "json", maxSize: 2000 },
        // Antworten auf Sicherheitsfragen der Module: { "<modul>.<frage>": true | false }
        { name: "safety", type: "json", maxSize: 5000 },
        { name: "onboarded", type: "bool" },
        { name: "changed", type: "number", min: 0, onlyInt: true },
        { name: "created", type: "autodate", onCreate: true },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_core_profiles_user ON core_profiles (user)"],
    })
    app.save(profiles)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId("core_profiles"))
  },
)
