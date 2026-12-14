# Betrieb für andere: Vorlage zum Datenschutz

> **Vorlage, keine Rechtsberatung.** Dieser Text hilft beim Nachdenken. Er ersetzt keine Prüfung durch eine Fachperson für Datenschutzrecht. Die genannten Artikel beziehen sich auf die Datenschutz-Grundverordnung (DSGVO), Verordnung (EU) 2016/679, amtliche Fassung: <https://eur-lex.europa.eu/eli/reg/2016/679/oj>. Die Zuordnung der Artikel stammt aus Trainingswissen und wurde für diese Vorlage nicht einzeln gegen den Text geprüft.

Diese Vorlage richtet sich an Betreiber, die ihre Instanz für andere Personen öffnen, etwa für Freunde, einen Verein oder eine Praxis.

## 1. Nur für dich und deine Familie?

Nutzt du die Instanz nur für dich, deinen Haushalt oder deine Familie, gilt die DSGVO nach Art. 2 Abs. 2 Buchst. c in der Regel nicht („ausschließlich persönliche oder familiäre Tätigkeiten“). Sobald andere Personen Konten bekommen, prüfe die folgenden Punkte.

## 2. Gesundheitsdaten sind besonders geschützt

Gewicht, Essen, Training und die Antworten auf die Sicherheitsfragen sind Gesundheitsdaten im Sinne von Art. 9 DSGVO. Ihre Verarbeitung ist grundsätzlich untersagt. Eine Ausnahme ist die **ausdrückliche Einwilligung** der Person (Art. 9 Abs. 2 Buchst. a).

Vorschlag:

- Hol vor dem ersten Login eine ausdrückliche, schriftliche oder elektronische Einwilligung ein, getrennt von anderen Erklärungen.
- Die Einwilligung muss freiwillig sein. Sie lässt sich jederzeit widerrufen (Art. 7 Abs. 3). Ein Widerruf heißt in der Praxis: Konto löschen.
- Bewahre die Einwilligungen auf, um sie nachweisen zu können (Art. 7 Abs. 1).

Textbaustein (anpassen):

> Ich willige ausdrücklich ein, dass [Name des Betreibers] meine Gesundheitsangaben (Gewicht, Ernährung, Training, Antworten auf Sicherheitsfragen), die ich in Zero to Hero Health eintrage, auf dem Server [Ort] speichert, damit ich sie selbst auswerten kann. Niemand sonst sieht meine Einträge. Ich kann meine Einwilligung jederzeit widerrufen, indem ich mein Konto in der App lösche oder [Kontakt] schreibe.

## 3. Informieren

Personen müssen wissen, wer ihre Daten verarbeitet, wozu, wo und wie lange (Art. 13).

- Trage in der App unter **Konto > Betreiber** deinen Namen und einen Kontakt ein. Beides erscheint auf der Seite **Datenschutz** der App.
- Die Seite erklärt bereits, wo die Daten liegen, was den Server verlässt (Barcode an Open Food Facts, Signal an den Push-Dienst des Browsers) und wer Zugriff hat.
- Ergänze, wo der Server steht (eigenes Gerät, gemieteter Server, Land) und wer sonst Zugriff hat, etwa ein Hoster.

## 4. Auskunft und Löschung

- **Auskunft und Datenübertragbarkeit (Art. 15 und 20):** Jede Person lädt unter **Konto > Deine Daten** alle eigenen Einträge als JSON herunter.
- **Löschung (Art. 17):** Jede Person löscht dort ihr Konto. Die App löscht dabei alle Einträge in allen Tabellen mit (Entscheidung 16).
- Bitten per E-Mail beantwortest du innerhalb eines Monats (Art. 12 Abs. 3).

## 5. Backups

- Backups enthalten die Daten aller Personen. Nach einer Löschung bleiben sie dort, bis das Backup abläuft (Standard: die letzten 7 Nächte).
- Lege fest und nenne den Personen, wie lange Backups liegen.
- Liegt eine Kopie bei einem S3-Anbieter, ist er Auftragsverarbeiter. Dafür brauchst du einen Vertrag nach Art. 28. Viele Anbieter stellen ihn bereit.

## 6. Sicherheit

Art. 32 verlangt Schutz nach dem Stand der Technik. Für diese App heißt das mindestens:

- Zugriff nur über HTTPS (Tailscale oder Reverse Proxy). Der Container lauscht nur auf `127.0.0.1`.
- Ein starkes Passwort für das Betreiber-Konto unter `/_/`. Niemand sonst bekommt es.
- Updates einspielen und Backups gelegentlich probeweise wiederherstellen (README, „Wiederherstellen“).

## 7. Weitere Pflichten prüfen

Je nach Umfang kommen weitere Pflichten dazu. Prüfe sie mit einer Fachperson:

- Verzeichnis von Verarbeitungstätigkeiten (Art. 30)
- Datenschutz-Folgenabschätzung bei umfangreicher Verarbeitung von Gesundheitsdaten (Art. 35)
- Meldung von Datenpannen an die Aufsichtsbehörde innerhalb von 72 Stunden (Art. 33)
