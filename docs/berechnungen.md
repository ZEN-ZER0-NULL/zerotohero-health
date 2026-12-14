# Berechnungen: Formeln, Grenzen, Quellen

Jede Berechnung der App steht hier mit Quelle (Regel 9). Gerechnet wird auf dem Gerät.

Kennzeichnung: **[Belegt]** = Quelle in dieser Datei verlinkt und geprüft, **[Trainingswissen]** = gängiger Fachstand, hier nicht erneut gegen die Originalquelle geprüft, **[Festlegung]** = Entscheidung des Projekts ohne eigene Studienbasis.

Die Abschnitte zu Grundumsatz, Gesamtumsatz, Tempo, Makros und Plan-Check kommen mit dem Modul Ernährung (Etappe 3) aus `docs/berechnungen.md` von NutriFree. Biologisches Geschlecht nur weiblich oder männlich (Entscheidung 23), ein Rechenweg für „keine Angabe“ entfällt.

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
- **Aktivität in Beruf und Alltag** (ohne Training, Entscheidungen 4 und 24): fünf Stufen. Grundlage ist die PAL-Tabelle der DGE ([DGE, FAQ Energie, 2015](https://www.dge.de/fileadmin/dok/gesunde-ernaehrung/faq/DGE-FAQ-Energie-2015.pdf)) [Primärquelle der Fachgesellschaft, kein Peer-Review]:

  | Stufe | DGE-Bereich | Faktor | DGE-Beispiele |
  | --- | --- | --- | --- |
  | 1 Kaum Bewegung | 1,2–1,3 | 1,25 | ausschließlich sitzende oder liegende Lebensweise |
  | 2 Sitzend | 1,4–1,5 | 1,45 | ausschließlich sitzende Tätigkeit, z. B. Büro |
  | 3 Sitzend mit Wegen | 1,6–1,7 | 1,65 | sitzend, zeitweise gehend und stehend, z. B. Labor, Studium |
  | 4 Stehend und gehend | 1,8–1,9 | 1,85 | überwiegend gehend und stehend, z. B. Verkauf, Service, Handwerk |
  | 5 Körperlich schwer | 2,0–2,4 | 2,2 | körperlich anstrengende Arbeit, z. B. Bau, Landwirtschaft |

  Faktor = Mitte des DGE-Bereichs. [Festlegung] Die DGE nennt in Stufe 5 auch Leistungssport und erlaubt für regelmäßigen Sport (30–60 Minuten, 4- bis 5-mal pro Woche) 0,3 PAL zusätzlich. Beides nutzt die App nicht, weil Training über das Modul Bewegung erfasst wird. [Belegt]
