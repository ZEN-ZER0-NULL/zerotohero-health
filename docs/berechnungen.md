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

## Kern: Profil aus der Einrichtung

Code: `web/src/lib/profile.ts`, Tests: `web/tests/unit/profile.test.ts`, `tests/core.test.mjs`. Der Kern speichert nur Angaben; gerechnet wird in den Modulen (Entscheidung 15).

- **Grenzen** (App und Server gleich): Geburtsjahr 1900 bis laufendes Jahr minus 16 (Mindestalter 16, Entscheidung 20; nach Geburtsjahr gerechnet, wer im laufenden Jahr 16 wird, ist zugelassen), Größe 100 bis 250 cm, Zielgewicht 20 bis 500 kg oder leer. Grenzen gegen Tippfehler, keine medizinische Aussage. [Festlegung]
- **Aktivität in Beruf und Alltag** (ohne Training, Entscheidung 4): fünf Stufen von „Kaum Bewegung“ bis „Körperlich schwer“. Die Beschreibungen folgen den Berufsgruppen der PAL-Tabelle der DGE-Referenzwerte für Energie (PAL 1,2 / 1,4–1,5 / 1,6–1,7 / 1,8–1,9 / 2,0–2,4), ohne die dort genannten Freizeit- und Sportbeispiele, weil Training über das Modul Bewegung kommt. [Trainingswissen] Welchen Faktor ein Modul je Stufe ansetzt, legt das Modul Ernährung in Etappe 3 mit geprüfter Quelle fest. Bis dahin ist die Zuordnung Stufe → PAL-Bereich eine **Annahme**.
