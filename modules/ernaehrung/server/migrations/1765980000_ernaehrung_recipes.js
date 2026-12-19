/// <reference path="../pb_data/types.d.ts" />

// Selbst gekochte Gerichte (Entscheidung 45).
// ernaehrung_foods.recipe: Zutaten roh mit Menge und ihren Werten je 100 g/ml, dazu das Endgewicht
//   des fertigen Gerichts (cooked_g). Die Werte je 100 g des Lebensmittels rechnet das Gerät daraus.
// ernaehrung_entries.homemade: Eintrag ist selbst gekocht (für Abzeichen, Lob und Koch-Serie).

migrate(
  (app) => {
    const foods = app.findCollectionByNameOrId("ernaehrung_foods")
    foods.fields.add(new JSONField({ name: "recipe", maxSize: 30000 }))
    app.save(foods)
    const entries = app.findCollectionByNameOrId("ernaehrung_entries")
    entries.fields.add(new BoolField({ name: "homemade" }))
    app.save(entries)
  },
  (app) => {
    const foods = app.findCollectionByNameOrId("ernaehrung_foods")
    foods.fields.removeByName("recipe")
    app.save(foods)
    const entries = app.findCollectionByNameOrId("ernaehrung_entries")
    entries.fields.removeByName("homemade")
    app.save(entries)
  },
)
