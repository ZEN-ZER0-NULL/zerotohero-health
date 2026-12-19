/// <reference path="../pb_data/types.d.ts" />

// ernaehrung_settings.goal_start_kg / goal_target_kg: Ausgangsgewicht und Wunschgewicht, als das Ziel
// gesetzt wurde. Daraus rechnet das Dashboard „X % erreicht“ (Entscheidung 47). Ändert sich das
// Wunschgewicht im Profil, beginnt die Messung mit dem dann aktuellen Gewicht neu. 0 = noch nicht gesetzt.
// Grenzen wie core_weights.weight_kg und core_profiles.target_weight_kg.

migrate(
  (app) => {
    const settings = app.findCollectionByNameOrId("ernaehrung_settings")
    settings.fields.add(new NumberField({ name: "goal_start_kg", min: 0, max: 500 }))
    settings.fields.add(new NumberField({ name: "goal_target_kg", min: 0, max: 500 }))
    app.save(settings)
  },
  (app) => {
    const settings = app.findCollectionByNameOrId("ernaehrung_settings")
    settings.fields.removeByName("goal_start_kg")
    settings.fields.removeByName("goal_target_kg")
    app.save(settings)
  },
)
