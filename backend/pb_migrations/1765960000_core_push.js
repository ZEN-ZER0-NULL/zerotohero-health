/// <reference path="../pb_data/types.d.ts" />

// Erinnerungen per Web Push (Etappe 5, Entscheidung 39).
// core_secrets:     Schlüssel der Instanz (VAPID), nur für den Server; keine API-Regeln.
// core_push:        ein Abo pro Gerät, nur die eigene Person. Der Server schreibt `pending`
//                   (Texte für das Gerät); das Gerät holt sie mit seiner Abo-Adresse ab.
// core_reminders:   Einstellungen der Erinnerungen, ein Eintrag pro Person (ID = Person),
//                   über die Warteschlange (Regel 5). items: { "<modul>.<id>": { on, time } }
// core_push_sent:   Welche Erinnerung an welchem lokalen Tag schon verschickt ist (höchstens einmal).

const OWN = '@request.auth.id != "" && user = @request.auth.id'
const DATE = "^\\d{4}-\\d{2}-\\d{2}$"

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users")
    const user = { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true }
    const stamps = [
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ]
    app.save(
      new Collection({
        type: "base",
        name: "core_secrets",
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
        fields: [
          { name: "key", type: "text", required: true, max: 50, pattern: "^[a-z_]+$" },
          { name: "value", type: "json", maxSize: 10000 },
          ...stamps,
        ],
        indexes: ["CREATE UNIQUE INDEX idx_core_secrets_key ON core_secrets (key)"],
      }),
    )
    app.save(
      new Collection({
        type: "base",
        name: "core_push",
        listRule: OWN,
        viewRule: OWN,
        // Adresse prüft der Hook; pending setzt nur der Server
        createRule: '@request.auth.id != "" && @request.body.user = @request.auth.id',
        updateRule: null,
        deleteRule: OWN,
        fields: [
          user,
          { name: "endpoint", type: "text", required: true, max: 2000 },
          { name: "pending", type: "json", maxSize: 20000 },
          ...stamps,
        ],
        indexes: ["CREATE UNIQUE INDEX idx_core_push_endpoint ON core_push (endpoint)", "CREATE INDEX idx_core_push_user ON core_push (user)"],
      }),
    )
    app.save(
      new Collection({
        type: "base",
        name: "core_reminders",
        listRule: OWN,
        viewRule: OWN,
        createRule: '@request.auth.id != "" && @request.body.user = @request.auth.id',
        updateRule: OWN + " && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
        deleteRule: OWN,
        fields: [
          user,
          { name: "items", type: "json", maxSize: 10000 },
          { name: "tz", type: "text", max: 64 },
          { name: "changed", type: "number", min: 0, onlyInt: true },
          ...stamps,
        ],
        indexes: ["CREATE UNIQUE INDEX idx_core_reminders_user ON core_reminders (user)"],
      }),
    )
    app.save(
      new Collection({
        type: "base",
        name: "core_push_sent",
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
        fields: [
          user,
          { name: "reminder", type: "text", required: true, max: 100 },
          { name: "date", type: "text", required: true, pattern: DATE },
          ...stamps,
        ],
        indexes: ["CREATE UNIQUE INDEX idx_core_push_sent ON core_push_sent (user, reminder, date)"],
      }),
    )
  },
  (app) => {
    for (const name of ["core_push_sent", "core_reminders", "core_push", "core_secrets"]) {
      app.delete(app.findCollectionByNameOrId(name))
    }
  },
)
