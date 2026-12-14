/// <reference path="../pb_data/types.d.ts" />

// ernaehrung_foods: Lebensmittel (Etappe 3).
// user leer   = gemeinsamer Katalog (Open Food Facts, USDA-Import). Nur der Server schreibt ihn.
// user gesetzt = eigenes Lebensmittel, nur für diese Person (Entscheidung 16), über die Warteschlange.
// Nährwerte je 100 g bzw. 100 ml.

const ME = '@request.auth.id != ""'

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users")
    const per100 = (name, max) => ({ name, type: "number", min: 0, max })
    const foods = new Collection({
      type: "base",
      name: "ernaehrung_foods",
      listRule: ME + ' && (user = "" || user = @request.auth.id)',
      viewRule: ME + ' && (user = "" || user = @request.auth.id)',
      createRule: ME + ' && @request.body.user = @request.auth.id && @request.body.source = "custom"',
      updateRule:
        ME +
        ' && user = @request.auth.id && (@request.body.user:isset = false || @request.body.user = @request.auth.id)' +
        ' && (@request.body.source:isset = false || @request.body.source = "custom")',
      deleteRule: ME + " && user = @request.auth.id",
      fields: [
        { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, cascadeDelete: true },
        { name: "name", type: "text", required: true, max: 300 },
        { name: "brand", type: "text", max: 200 },
        { name: "barcode", type: "text", max: 14, pattern: "^([0-9]{8,14})?$" },
        { name: "source", type: "select", required: true, maxSelect: 1, values: ["off", "usda", "bls", "custom"] },
        { name: "source_ref", type: "text", max: 100 },
        // eigene Fassung eines Katalog-Eintrags: ID des Originals
        { name: "based_on", type: "text", max: 15 },
        { name: "unit", type: "select", maxSelect: 1, values: ["g", "ml"] },
        per100("kcal", 1000),
        per100("protein", 100),
        per100("fat", 100),
        per100("carbs", 100),
        per100("sugar", 100),
        per100("fiber", 100),
        per100("salt", 100),
        { name: "serving_g", type: "number", min: 0, max: 10000 },
        { name: "serving_label", type: "text", max: 100 },
        { name: "allergens", type: "json", maxSize: 2000 },
        { name: "veg", type: "select", maxSelect: 1, values: ["vegan", "vegetarian", "no"] },
        { name: "nutriscore", type: "select", maxSelect: 1, values: ["a", "b", "c", "d", "e"] },
        { name: "changed", type: "number", min: 0, onlyInt: true },
        { name: "created", type: "autodate", onCreate: true },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_ernaehrung_foods_barcode ON ernaehrung_foods (barcode) WHERE barcode != '' AND user = ''",
        "CREATE UNIQUE INDEX idx_ernaehrung_foods_source_ref ON ernaehrung_foods (source, source_ref) WHERE source_ref != '' AND user = ''",
        "CREATE INDEX idx_ernaehrung_foods_name ON ernaehrung_foods (name)",
        "CREATE INDEX idx_ernaehrung_foods_user ON ernaehrung_foods (user)",
      ],
    })
    app.save(foods)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId("ernaehrung_foods"))
  },
)
