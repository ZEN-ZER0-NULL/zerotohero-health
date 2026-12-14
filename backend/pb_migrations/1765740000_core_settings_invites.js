/// <reference path="../pb_data/types.d.ts" />

// core_settings: Einstellungen der Instanz, die der Admin in der App ändert (Entscheidung 11).
// core_invites: Einladungen für die Registrierung, wenn sie nur auf Einladung möglich ist.
//
// ZTH_OPEN_SIGNUP gilt nur hier, beim allerersten Start: Die Migration läuft genau einmal.
// Danach zählt allein der Schalter in der App.
//
// users.updateRule: Admins ändern bei anderen Konten nur die Rolle, nie E-Mail, Passwort oder Profil.

const ADMIN = '@request.auth.role = "admin"'
const ADMIN_ROLE_ONLY = ["email", "password", "passwordConfirm", "oldPassword", "name", "avatar", "verified", "emailVisibility"]
  .map((f) => `@request.body.${f}:isset = false`)
  .join(" && ")

migrate(
  (app) => {
    const settings = new Collection({
      type: "base",
      name: "core_settings",
      listRule: ADMIN,
      viewRule: ADMIN,
      createRule: null,
      updateRule: ADMIN + " && @request.body.key:isset = false",
      deleteRule: null,
      fields: [
        { name: "key", type: "text", required: true, max: 50, pattern: "^[a-z_]+$" },
        { name: "value", type: "json", maxSize: 10000 },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_core_settings_key ON core_settings (key)"],
    })
    app.save(settings)

    const open = String($os.getenv("ZTH_OPEN_SIGNUP") || "false").toLowerCase() === "true"
    const rec = new Record(settings)
    rec.set("key", "open_signup")
    rec.set("value", open)
    app.save(rec)

    const users = app.findCollectionByNameOrId("users")
    const invites = new Collection({
      type: "base",
      name: "core_invites",
      listRule: ADMIN,
      viewRule: ADMIN,
      // Code, Ablauf und Ersteller setzt der Hook; Admins dürfen nur widerrufen
      createRule: ADMIN,
      updateRule: ADMIN + " && @request.body.code:isset = false && @request.body.used_by:isset = false && @request.body.created_by:isset = false && @request.body.expires:isset = false",
      deleteRule: ADMIN,
      fields: [
        { name: "code", type: "text", max: 64 },
        { name: "note", type: "text", max: 100 },
        { name: "expires", type: "date" },
        { name: "revoked", type: "bool" },
        { name: "created_by", type: "relation", collectionId: users.id, maxSelect: 1, cascadeDelete: false },
        { name: "used_by", type: "relation", collectionId: users.id, maxSelect: 1, cascadeDelete: false },
        { name: "created", type: "autodate", onCreate: true },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_core_invites_code ON core_invites (code)"],
    })
    app.save(invites)

    users.updateRule =
      '(id = @request.auth.id && @request.body.role:isset = false) || (' + ADMIN + " && " + ADMIN_ROLE_ONLY + ")"
    app.save(users)
  },
  (app) => {
    const users = app.findCollectionByNameOrId("users")
    users.updateRule = '(id = @request.auth.id && @request.body.role:isset = false) || @request.auth.role = "admin"'
    app.save(users)
    app.delete(app.findCollectionByNameOrId("core_invites"))
    app.delete(app.findCollectionByNameOrId("core_settings"))
  },
)
