# Berechnungen: Formeln, Grenzen, Quellen

Jede Berechnung der App steht hier mit Quelle (Regel 9). Gerechnet wird auf dem Gerät.

Kennzeichnung: **[Belegt]** = Quelle in dieser Datei verlinkt und geprüft, **[Trainingswissen]** = gängiger Fachstand, hier nicht erneut gegen die Originalquelle geprüft, **[Festlegung]** = Entscheidung des Projekts ohne eigene Studienbasis.

Die Abschnitte zum Modul Ernährung stammen aus `docs/berechnungen.md` von NutriFree und sind angepasst. Biologisches Geschlecht nur weiblich oder männlich (Entscheidung 23), ein Rechenweg für „keine Angabe“ entfällt.

## Kern: Gewichtsverlauf

Code: `web/src/lib/weights.ts`, Tests: `web/tests/unit/dates.test.ts`.

- **Ein Wert pro Tag.** Ein zweiter Eintrag am selben lokalen Kalendertag ändert den ersten. [Festlegung]
- **Grenzen:** 20 bis 500 kg, eine Nachkommastelle. Grenzen gegen Tippfehler, keine medizinische Aussage. [Festlegung]
- **Wochenschnitt:** arithmetisches Mittel aller Einträge einer Kalenderwoche (Montag bis Sonntag, ISO 8601). Angezeigt wird der Schnitt der laufenden Woche und seine Veränderung zur Vorwoche, auf 0,1 kg gerundet. [Festlegung] Begründung: Das Körpergewicht schwankt von Tag zu Tag, vor allem durch Wasser und Darminhalt, um bis zu etwa 1–2 kg; ein Mittel über mehrere Tage zeigt den Trend verlässlicher als ein einzelner Wert. [Trainingswissen]
- **Diagramm:** Punkte sind die Einzelwerte der letzten 90 Einträge, die Linie verbindet die Wochenschnitte (in der Wochenmitte gezeichnet). [Festlegung]
- **Tage in Ortszeit:** Jeder Eintrag hängt am lokalen Kalendertag des Geräts, nie an UTC (Regel 12).

## Kern: Streaks

Code: `web/src/lib/streaks.ts` (Unit-Tests in `web/tests/unit/streaks.test.ts`). Gerechnet aus Kennzahlen, am lokalen Kalendertag (Regel 12). Module melden ihre Streak in der Beschreibungsdatei an.

- **Tages-Streak (Ernährung):** Tage in Folge, an denen es die Kennzahl gibt (`ernaehrung.kcal`, also mindestens ein Eintrag), egal ob über oder unter dem Budget. Der laufende Tag bricht nichts, solange er nicht vorbei ist. Kein Puffer. [Festlegung, Plan] Begründung: Regelmäßiges Protokollieren gehört zu den stärksten Prädiktoren für Gewichtsverlust (Burke et al. 2011). [Trainingswissen]
- **Wochen-Streak (Bewegung):** Wochen in Folge (Mo–So), in denen die Zahl der Tage mit Training das Wochenziel erreicht. Es gilt das Ziel, das am Sonntag der Woche gesetzt war (Kennzahl `bewegung.wochenziel`); Wochen vor dem ersten Ziel zählen nicht. Joker: Eine Woche mit genau einem Training zu wenig zählt, wenn in den drei Wochen davor kein Joker lag. Die laufende Woche bricht nichts. [Festlegung, Entscheidung 37]
- **Urlaub:** Urlaubstage zählen weder als Treffer noch als Lücke. Eine Woche mit Urlaub zählt, wenn das Ziel trotzdem erreicht ist, sonst ist sie neutral. [Festlegung, Entscheidung 37]
- **Längste Streak:** größter Wert seit dem ersten Eintrag, nach denselben Regeln.
- Hintergrund: Gamification steigert die körperliche Aktivität laut Meta-Analyse randomisierter Studien (Mazeas et al. 2022). Zu Streaks selbst gibt es kaum gute Studien. [Belegt: Meta-Analyse; zu Streaks: Nicht verifizierbar]

## Kern: Wochenbericht

Code: `web/src/lib/report.ts` (Unit-Tests in `web/tests/unit/report.test.ts`). Woche Montag bis Sonntag, lokale Tage (Regel 12). Module melden ihre Zeilen in der Beschreibungsdatei an (`report`).

- **Gewicht im Schnitt:** arithmetisches Mittel der Werte von `core.gewicht_kg` in der Woche, Veränderung zum Mittel der Vorwoche auf 0,1 kg gerundet, wie beim Gewichtsverlauf. [Festlegung]
- **Tage:** Zahl der Tage mit Wert. Mit Ziel: „x von Ziel“, das Ziel ist der letzte Wert bis Sonntag (z. B. Trainings gegen `bewegung.wochenziel`). [Festlegung]
- **Schnitt:** Mittel über die Tage mit Wert, nicht über sieben Tage, damit ungetrackte Tage den Schnitt nicht senken (z. B. „Gegessen im Schnitt der getrackten Tage“). [Festlegung]
- **Summe:** Summe der Woche (z. B. Trainingszeit). [Festlegung]
- Kein Vergleich mit dem Kalorienbudget im Bericht des Kerns (Entscheidung 38); den Wochenschnitt gegen das Budget zeigt Ernährung selbst.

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

## Ernährung: Bedarf, Ziel und Budget

Code: `modules/ernaehrung/plan.ts` und `modules/ernaehrung/ziel.svelte.ts`, Tests: `modules/ernaehrung/tests/plan.test.ts`, Browser-Test „Budget“. Eingaben: Profil über `getProfile('ernaehrung')`, Gewicht als letzter Wert der Kennzahl `core.gewicht_kg` (Entscheidung 12).

- **Grundumsatz** nach Mifflin-St Jeor (1990): `10 × kg + 6,25 × cm − 5 × Alter + 5` (männlich) bzw. `− 161` (weiblich). Alter = laufendes Jahr minus Geburtsjahr (Entscheidung 13). [Trainingswissen: Formel] Ein systematischer Review fand Mifflin-St Jeor als genaueste der verglichenen Formeln; bei Nicht-Adipösen lagen rund 80 %, bei Adipösen rund 70 % der Schätzungen innerhalb ±10 % des gemessenen Werts (Frankenfield et al. 2005). [Belegt: Review; die Prozentwerte sind Trainingswissen]
- **Gesamtumsatz** = Grundumsatz × PAL der Aktivitätsstufe (Tabelle oben, Entscheidung 24). Sport kommt erst mit dem Modul Bewegung dazu (Entscheidung 4). Die Selbsteinschätzung ist eine große Fehlerquelle, deshalb gibt es den Plan-Check. [Festlegung]
- **1 kg Körpergewicht ≈ 7.700 kcal.** Statische Näherung; sie überschätzt den Verlust über Monate, weil sich der Körper anpasst (Hall et al. 2011). [Trainingswissen] Ausgleich: Plan-Check.
- **Tempo:** Abnehmen 0,25 / 0,5 (Standard) / 0,75 / 1 kg pro Woche, höchstens 1 % des Körpergewichts; Zunehmen 0,25 (Standard) / 0,5 kg, höchstens 0,5 %. Zunehmen ohne Wunschgewicht: +250 kcal. [Festlegung, angelehnt an verbreitete Empfehlungen von 0,5–1 kg bzw. 0,5–1 % pro Woche]
- **Tägliches Defizit (Entscheidung 47):** Beim Abnehmen wählt die Person das Defizit in kcal am Tag statt des Tempos. Umrechnung: Tempo = Defizit × 7 / 7.700 (kg pro Woche), gespeichert als Tempo auf 4 Stellen; Defizit = Tempo × 7.700 / 7. Vorgaben 275 / 550 (Standard) / 825 / 1.100 kcal entsprechen den Tempo-Stufen. Eigene Eingabe 100 bis 1.100 kcal (1.100 = 1 kg pro Woche, Grenze des Servers). Danach gelten unverändert die 1-%-Grenze, die Untergrenze und die Sicherheitsfragen. [Festlegung]
- **Zieldatum** = heute + (aktuelles Gewicht − Wunschgewicht) / Tempo × 7 Tage, gerundet auf ganze Tage; mit dem Tempo nach allen Grenzen. Ohne Defizit (Sicherheitsfragen) gibt es kein Zieldatum. Es ist eine Schätzung mit der statischen 7.700-kcal-Näherung und liegt in der Praxis eher später (siehe oben). [Festlegung]
- **Fortschritt (Dashboard)** = (Ausgangsgewicht − aktuelles Gewicht) / (Ausgangsgewicht − Wunschgewicht), beim Zunehmen umgekehrt; begrenzt auf 0–100 %, abgerundet, 100 % erst bei erreichtem Wunschgewicht. Ausgangsgewicht: Gewicht zum Planbeginn, beim ersten Mal; nach einem neuen Wunschgewicht das dann aktuelle Gewicht (`ernaehrung_settings.goal_start_kg`). „Noch X Tage“ = Tage bis zum Zieldatum. [Festlegung]
- **Untergrenze:** 1.200 kcal (weiblich), 1.500 kcal (männlich). Wird sie unterschritten, hält die App die Grenze und zeigt das erreichbare Tempo. [Festlegung, übliche Praxisgrenze; eine Primärquelle für genau diese Werte ist nicht verifizierbar]
- **Unter dem Grundumsatz:** Hinweis, kein Verbot. [Festlegung]
- **Budget** = Tageskalorien des Plans, auf 10 kcal gerundet. Hat die Person im Plan-Check ein Ziel übernommen, gilt dieses, außer die Sicherheitsfragen schließen ein Defizit aus. Ein neues Tempo startet den Plan neu und verwirft das übernommene Ziel. [Festlegung]

## Ernährung: Sicherheit

Kein Kaloriendefizit (Budget = Gesamtumsatz) bei Schwangerschaft, Stillzeit, Essstörung (aktuell oder früher) und BMI unter 18,5 (WHO-Grenze für Untergewicht bei Erwachsenen). Diabetes mit Insulin oder Sulfonylharnstoffen: Defizit möglich, Hinweis auf Unterzuckerung und Rücksprache mit dem Diabetes-Team, keine Dosis- oder Therapiehinweise (Regel 8). Unter 16 Jahren gibt es kein Konto (Entscheidung 20 und 25). [Festlegung; BMI-Grenze: Trainingswissen]

## Ernährung: Makros

- **Eiweiß:** 0,8 g je kg Bezugsgewicht beim Halten (DGE-Referenzwert, ab 65 Jahren 1,0 g), 1,6 g beim Ab- und Zunehmen. Der Wert 1,6 g/kg stammt aus einer Meta-Regression, ab der zusätzliches Eiweiß bei Krafttraining keinen weiteren Muskelzuwachs brachte (Morton et al. 2018, 49 RCTs). [Belegt: Studie; der Übertrag auf das Abnehmen ist eine Festlegung]
- **Bezugsgewicht:** höchstens das Gewicht bei BMI 25, sonst fällt der Wert bei Adipositas zu hoch aus. Eiweiß höchstens 35 % der Energie. [Festlegung]
- **Fett** 30 % der Energie, **Kohlenhydrate** der Rest, **Ballaststoffe** 30 g (DGE). [Trainingswissen]
- Zucker und Salz werden angezeigt, aber ohne Ziel. [Festlegung]

## Ernährung: Wochenschnitt

Bewertet wird nicht der einzelne Tag, sondern der Schnitt der getrackten Tage der laufenden Woche (Montag bis heute, Ortszeit) im Vergleich zum Budget. Ein Tag zählt, wenn er mindestens einen Eintrag hat. Abweichungen unter 50 kcal gelten als „im Budget“. [Festlegung, Plan: Streaks und Motivation]

## Ernährung: Plan-Check

Alle 14 Tage nach Planbeginn bzw. dem letzten Plan-Check:

1. Mindestens 4 Gewichtswerte seit Planbeginn über mindestens 14 Tage, sonst nur ein Hinweis.
2. Tempo = Steigung der Ausgleichsgeraden durch alle Werte (glättet Wasserschwankungen).
3. Mit mindestens 10 getrackten Tagen in den letzten 14 Tagen (ein Tag zählt ab dem halben Budget): tatsächlicher Umsatz = Ø gegessen + beobachteter Verlust × 7.700 / 7; neues Ziel = Umsatz − geplantes Defizit.
4. Sonst: Ziel + (beobachtet − geplant) × 7.700 / 7.
5. Änderung höchstens ±200 kcal pro Schritt, unter 50 kcal keine Änderung, nie unter die Untergrenze. Die Person entscheidet. [Festlegung]

## Ernährung: Wasser

Code: `modules/ernaehrung/wasser.ts`, Tests: `modules/ernaehrung/tests/wasser.test.ts`, Browser-Test „Wasser und Fasten“. Kennzahl: `ernaehrung.wasser_ml` (Summe des Tages, vom Server berechnet).

- **Tagesziel nach EFSA (2010):** angemessene Gesamtwasserzufuhr 2,0 l (Frauen) bzw. 2,5 l (Männer) pro Tag, davon etwa 80 % aus Getränken und 20 % aus Lebensmitteln. Die App zeigt den Getränkeanteil: 2,0 l × 0,8 = 1.600 ml bzw. 2,5 l × 0,8 = 2.000 ml, auf 50 ml gerundet (Entscheidung 25). [Belegt: EFSA 2010]
- **Schwangerschaft und Stillzeit:** EFSA nennt +300 ml (Schwangerschaft) bzw. +700 ml (Stillzeit) Gesamtwasser; die App rechnet davon ebenfalls 80 % dazu. [Belegt: EFSA 2010]
- Hitze und Sport erhöhen den Bedarf; die App passt das Ziel nicht automatisch an. [Festlegung]

## Ernährung: Fasten

Code: `modules/ernaehrung/wasser.ts` (Timer), Tabelle `ernaehrung_fasts`. Fasten ist optional und standardmäßig aus.

- In Meta-Analysen randomisierter Studien führt intermittierendes Fasten bei gleicher Energiezufuhr zu ähnlichem Gewichtsverlust wie tägliche Kalorienreduktion. Die App stellt Fasten deshalb als Hilfe zum Durchhalten dar, nicht als Beschleuniger. [Belegt: siehe Quellen; einzelne Analysen zeigen kleine Vorteile, die Studien sind meist kurz]
- Auswahl 12, 14, 16 (Standard) oder 18 Stunden; ein Fasten darf höchstens 7 Tage lang eingetragen sein. [Festlegung]
- Der Timer rechnet mit Zeitpunkten in ms; das Datum ist der lokale Kalendertag des Starts (Regel 12), Laufzeit über Mitternacht ist getestet.
- Bei Schwangerschaft, Stillzeit, Essstörung oder Diabetes zeigt die App einen Hinweis, das mit Ärztin oder Arzt abzusprechen. Keine Dosis- oder Therapiehinweise (Regel 8). [Festlegung]

## Ernährung: Selbst gekocht

Code: `modules/ernaehrung/recipe.ts` (Unit-Tests in `modules/ernaehrung/tests/recipe.test.ts`). Entscheidung 45.

- **Werte je 100 g des fertigen Gerichts** = Summe der Nährwerte aller Zutaten (roh, Menge × Wert je 100 g / 100) × 100 / Gewicht des fertigen Gerichts. Eine Portion ist dann Gewicht der Portion × Wert je 100 g / 100. Das entspricht dem Rezeptverfahren von EuroFIR: Gewichtsänderung beim Kochen über einen Ausbeutefaktor auf Ebene des Rezepts (Ovaskainen, Bell, Reinivuo 2009). Statt eines Faktors aus Tabellen wiegt die Person das Gericht selbst. [Belegt: Verfahren; Festlegung: Wiegen statt Tabellenfaktor]
- **Ohne Endgewicht** rechnet die App mit dem Rohgewicht der Zutaten (Summe der Mengen) und zeigt einen Hinweis. [Festlegung]
- **Milliliter** zählen beim Rohgewicht wie Gramm (Dichte etwa 1). Das betrifft nur das Rohgewicht ohne Endgewicht, nicht die Nährwerte. [Annahme]
- **Keine Retentionsfaktoren:** EuroFIR sieht zusätzlich Retentionsfaktoren je Zutat vor, vor allem für Vitamine und Mineralstoffe. Die App erfasst keine Mikronährstoffe und rechnet Energie und Makronährstoffe ohne Verluste. Was beim Kochen abtropft (z. B. Fett beim Braten), bleibt in der Rechnung. [Annahme]
- **Vegan/vegetarisch und Allergene** des Gerichts ergeben sich aus den Zutaten: die schwächste Angabe gilt, Allergene werden vereinigt; fehlt bei einer Zutat die Angabe, bleibt das Gericht ohne Angabe. [Festlegung]
- **Koch-Serie:** Tage in Folge mit mindestens einem selbst gekochten Eintrag (Kennzahl `ernaehrung.selbstgekocht`, Zahl der Mahlzeiten mit Selbstgekochtem), Regeln wie die Tages-Streak im Kern. [Festlegung] Ob Lob für Selbstgekochtes das Kochverhalten ändert, ist nicht untersucht. [Nicht verifizierbar]

## Bewegung: Verbrauch

Code: `burnedKcal` in `modules/bewegung/training.ts` (Unit-Tests in `modules/bewegung/tests/training.test.ts`). Das Gerät rechnet den Verbrauch beim Eintragen mit dem letzten Gewicht bis zum Tag des Trainings (`core.gewicht_kg`) und speichert ihn mit dem Eintrag; spätere Gewichtsänderungen ändern alte Tage nicht. Kennzahlen pro lokalem Tag, vom Server bei jeder Änderung neu berechnet: `bewegung.verbrauch_kcal` (Summe, auf ganze kcal gerundet) und `bewegung.minuten`.

- **Formel:** Verbrauch = (MET − 1) × Körpergewicht in kg × Dauer in Stunden. MET-Werte unverändert aus dem Compendium 2024 (Herrmann et al. 2024). Abgezogen wird 1 MET, weil der Ruheumsatz schon im Gesamtumsatz von Ernährung steckt und sonst doppelt zählen würde. [Festlegung, von Zen bestätigt; Netto-Rechnung ist üblicher Weg: Trainingswissen]
- **Ungenauigkeit 1:** 1 MET ist als 3,5 ml Sauerstoff je kg und Minute festgelegt. Der Ruheumsatz einzelner Menschen weicht davon ab. Das Compendium sagt selbst, dass es keine genauen Werte für Einzelpersonen liefert, und verweist auf einen „korrigierten MET“, der den Ruheumsatz aus Alter, Geschlecht, Größe und Gewicht schätzt (Kozey et al.). [Belegt: Herrmann et al. 2024]
- **Ungenauigkeit 2:** Der Gesamtumsatz in Ernährung enthält über das Aktivitätsniveau schon etwas Alltagsbewegung, die während des Trainings wegfällt. Abgezogen wird trotzdem nur 1 MET. [Festlegung]
- **Ausgleich:** Beides fängt der vorsichtige Anteil fürs Budget zusammen mit dem Plan-Check ab, der über den echten Gewichtsverlauf nachsteuert (Entscheidung 4).
- **Anteil fürs Budget:** 50 % des Verbrauchs, einstellbar in Stufen von 0, 25, 50, 75 und 100 % in den Einstellungen von Ernährung (Code: `exerciseShare`, `exerciseBonus` in `modules/ernaehrung/plan.ts`). Zuschlag auf 10 kcal gerundet. Die Makros richten sich nach dem Budget ohne Training; der Plan-Check rechnet ebenfalls ohne Zuschlag. Der Wochenschnitt vergleicht mit dem Budget der getrackten Tage einschließlich Zuschlag. Zählt nur, wenn die Person das Modul Bewegung nutzt. 0 % ist zugleich der Aus-Schalter: Dann fließt nichts ins Budget. [Festlegung, Entscheidung 4; für genau 50 % ist keine Studie bekannt: Nicht verifizierbar]
- **Ohne Gewicht** gibt es keinen Verbrauch, nur einen Hinweis. Der Eintrag zählt dann nur für `bewegung.minuten`.
- **Dauer:** Bei Sätzen mit Wiederholungen oder Haltezeit zählt die ganze Trainingszeit mit den Pausen zwischen den Sätzen, weil die MET-Werte des Compendium für Kraftübungen die Einheit als Ganzes beschreiben. [Annahme: Nicht verifizierbar, ob die Messungen der zugrunde liegenden Studien Satzpausen enthalten]
- **Später möglich:** korrigierter MET nach Kozey et al. statt MET − 1. Für Etappe 4 nicht vorgesehen.

## Bewegung: Trinken beim Training

- Das Wasserziel steigt nach einem Training nicht. Die App zeigt nur den Hinweis, nach dem Training mehr zu trinken (Entscheidung 33). [Trainingswissen] Die Stellungnahme des ACSM zum Flüssigkeitsersatz beim Sport (Sawka et al. 2007) nennt stark schwankende Schweißraten und empfiehlt, den eigenen Verlust durch Wiegen vor und nach dem Training zu ermitteln, statt einer festen Formel.

## Quellen (Kern)

- Mazeas A et al. (2022), Meta-Analyse randomisierter Studien zu Gamification und körperlicher Aktivität. J Med Internet Res. DOI 10.2196/26779 [Fundstelle aus dem Plan, hier nicht erneut geprüft]
- Burke LE et al. (2011): Self-monitoring in weight loss: a systematic review of the literature. J Am Diet Assoc 111(1):92–102. DOI 10.1016/j.jada.2010.10.008 [Trainingswissen]

## Quellen (Ernährung)

- Mifflin MD et al. (1990): A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr 51(2):241–247. DOI 10.1093/ajcn/51.2.241 [Trainingswissen]
- Frankenfield D et al. (2005): Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review. J Am Diet Assoc 105(5):775–789. https://pubmed.ncbi.nlm.nih.gov/15883556/
- Hall KD et al. (2011): Quantification of the effect of energy imbalance on bodyweight. Lancet 378(9793):826–837. DOI 10.1016/S0140-6736(11)60812-X [Trainingswissen]
- Morton RW et al. (2018): A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. Br J Sports Med 52(6):376–384. https://pubmed.ncbi.nlm.nih.gov/28698222/ (Korrektur: https://pubmed.ncbi.nlm.nih.gov/32943392/)
- DGE (2015): FAQ Energie, PAL-Tabelle (siehe oben).
- EFSA Panel on Dietetic Products, Nutrition and Allergies (2010): Scientific Opinion on Dietary reference values for water. EFSA Journal 8(3):1459. DOI 10.2903/j.efsa.2010.1459
- Intermittierende vs. kontinuierliche Energierestriktion, Meta-Analyse von RCTs bei Erwachsenen (2023): https://pubmed.ncbi.nlm.nih.gov/37827491/
- Netzwerk-Meta-Analyse verschiedener Fastenformen und Kalorienrestriktion (2025): https://pubmed.ncbi.nlm.nih.gov/40367516/
- Isokalorisches Fasten vs. tägliche Restriktion, systematischer Review: https://pubmed.ncbi.nlm.nih.gov/36126910/

- Ovaskainen ML, Bell S, Reinivuo H (2009): Harmonisation of recipe calculation procedures in European food composition databases. J Food Compos Anal 22(5). DOI 10.1016/j.jfca.2009.04.003 (Zusammenfassung: https://zenodo.org/records/10058411)

## Quellen (Bewegung)

- Herrmann SD, Willis EA, Ainsworth BE et al. (2024): 2024 Adult Compendium of Physical Activities: A third update of the energy costs of human activities. J Sport Health Sci 13(1):6–12. DOI 10.1016/j.jshs.2023.10.010, https://pmc.ncbi.nlm.nih.gov/articles/PMC10818145/
- Kozey S, Lyden K, Staudenmayer J, Freedson P (2010): Errors in MET estimates of physical activities using 3.5 ml·kg⁻¹·min⁻¹ as the baseline oxygen consumption. J Phys Act Health 7(4):508–516. Zitiert nach der Seite „Corrected METs“ des Compendium (https://pacompendium.com/corrected-mets/), die außerdem Byrne et al. 2005 und die Harris-Benedict-Formel nennt.
- Sawka MN et al. (2007): American College of Sports Medicine position stand. Exercise and fluid replacement. Med Sci Sports Exerc 39(2):377–390. https://pubmed.ncbi.nlm.nih.gov/17277604/ [Titel und Fundstelle geprüft; Inhalt zu den Schweißraten: Trainingswissen]
