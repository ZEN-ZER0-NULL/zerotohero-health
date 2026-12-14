# Berechnungen: Formeln, Grenzen, Quellen

Jede Berechnung der App steht hier mit Quelle (Regel 9). Gerechnet wird auf dem Gerät.

Kennzeichnung: **[Belegt]** = Quelle in dieser Datei verlinkt und geprüft, **[Trainingswissen]** = gängiger Fachstand, hier nicht erneut gegen die Originalquelle geprüft, **[Festlegung]** = Entscheidung des Projekts ohne eigene Studienbasis.

Die Abschnitte zu Grundumsatz, Gesamtumsatz, Tempo, Makros und Plan-Check kommen mit dem Modul Ernährung (Etappe 3) aus `docs/berechnungen.md` von NutriFree, dazu der Rechenweg bei „keine Angabe“ zum Geschlecht (Entscheidung 14).

## Kern: Gewichtsverlauf

Code: `web/src/lib/weights.ts`, Tests: `web/tests/unit/dates.test.ts`.

- **Ein Wert pro Tag.** Ein zweiter Eintrag am selben lokalen Kalendertag ändert den ersten. [Festlegung]
- **Grenzen:** 20 bis 500 kg, eine Nachkommastelle. Grenzen gegen Tippfehler, keine medizinische Aussage. [Festlegung]
- **Wochenschnitt:** arithmetisches Mittel aller Einträge einer Kalenderwoche (Montag bis Sonntag, ISO 8601). Angezeigt wird der Schnitt der laufenden Woche und seine Veränderung zur Vorwoche, auf 0,1 kg gerundet. [Festlegung] Begründung: Das Körpergewicht schwankt von Tag zu Tag, vor allem durch Wasser und Darminhalt, um bis zu etwa 1–2 kg; ein Mittel über mehrere Tage zeigt den Trend verlässlicher als ein einzelner Wert. [Trainingswissen]
- **Diagramm:** Punkte sind die Einzelwerte der letzten 90 Einträge, die Linie verbindet die Wochenschnitte (in der Wochenmitte gezeichnet). [Festlegung]
- **Tage in Ortszeit:** Jeder Eintrag hängt am lokalen Kalendertag des Geräts, nie an UTC (Regel 12).
