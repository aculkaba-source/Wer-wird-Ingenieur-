# Wer wird Ingenieur?

Persönliche Lern-App im Stil einer Quiz-Show für das Maschinenbaustudium (Hochschule Landshut).
Läuft im Browser – gedacht vor allem für das iPad, funktioniert aber auch auf iPhone und PC.

**Stand: Phase 6** – Millionär, Lernmodus, Prüfungssimulation, Survival und Schwächen-Training, dazu Karteikasten,
Konto mit Zielen, Streak, Abzeichen, Prüfungs-Countdown, Einstellungen sowie Login und Sync zwischen deinen Geräten.
Die App lässt sich auf dem Home-Bildschirm installieren und funktioniert offline. Freunde können ohne Anmeldung, nur
mit Spitznamen und Beitrittscode, in der Bestenliste mitmachen.
Die vollständige Planung steht in [`CLAUDE.md`](CLAUDE.md).

| Phase | Inhalt | Status |
| --- | --- | --- |
| 1 | Grundgerüst, Fragenformat, Fragen-Check, Millionär-Modus, lokaler Speicher | ✅ |
| 2 | Karteikasten (Leitner) und Lernmodus | ✅ |
| 3 | Login und Sync zwischen Geräten | ✅ |
| 4 | Prüfungssimulation, Survival, Schwächen-Training, Streak, Abzeichen | ✅ |
| 5 | Installierbare Web-App (offline), Animationen, Sounds | ✅ |
| 6 | Bestenliste mit Freunden | ✅ |

---

## Inhalt

1. [Was die App kann](#was-die-app-kann)
   - [So funktioniert der Karteikasten](#so-funktioniert-der-karteikasten)
   - [Konto, Streak und Abzeichen](#konto-streak-und-abzeichen)
2. [Auf dem eigenen PC starten](#auf-dem-eigenen-pc-starten)
3. [Befehle](#befehle)
4. [Fragen hinzufügen](#fragen-hinzufügen)
5. [Online stellen mit Vercel](#online-stellen-mit-vercel)
6. [Als App installieren und offline lernen](#als-app-installieren-und-offline-lernen)
7. [Login und Sync einrichten](#login-und-sync-einrichten)
   - [So funktioniert der Sync](#so-funktioniert-der-sync)
   - [Wenn etwas nicht klappt](#wenn-etwas-nicht-klappt)
8. [Bestenliste mit Freunden](#bestenliste-mit-freunden)
   - [Bestenliste einrichten](#bestenliste-einrichten)
   - [Gesamtwertung einrichten](#gesamtwertung-einrichten)
   - [Wertung nach Fächern einrichten](#wertung-nach-fächern-einrichten)
   - [Freunde einladen](#freunde-einladen)
   - [Verwalten und aufräumen](#verwalten-und-aufräumen)
9. [Wo der Lernstand gespeichert wird](#wo-der-lernstand-gespeichert-wird)
10. [Projektstruktur](#projektstruktur)

---

## Was die App kann

- **Design im Stil des Apple TV**, immer dunkel: große Titelbilder, Reihen aus farbigen Kacheln zum Wischen und eine
  Leiste aus Glas mit **Übersicht**, **Bestenliste**, **Abzeichen** und **Einstellungen** (auf iPad und PC oben, auf
  dem iPhone unten). Jedes Fach hat eine eigene Farbe und eine eigene Strichzeichnung. Die Show-Optik mit Rauten und
  Gewinnleiter gibt es nur im Millionär-Spiel; sie ist unverändert geblieben.
- **Übersicht (Startseite)**: oben das große Titelbild „Millionär – Alle Fächer“, darunter **Deine Fächer** als Reihe
  von Kacheln (auf dem iPhone seitlich wischen). Pro Fach: Fortschrittsbalken, „X von Y gemeistert“, wie viele Fragen
  heute fällig sind („… fällig“ oben rechts auf der Kachel) und der Countdown bis zur Prüfung (sobald ein Termin eingetragen
  ist; in der letzten Woche rot). Unter **Dein Stand** stehen Konto mit dem „Weg zur Million“, Streak, Abzeichen und
  Bestenliste, darunter die letzten Runden.
- **Fachseite** mit großem Titelbild in der Farbe des Fachs, „Lernen“ und „Millionär“ direkt darunter, den Kapiteln
  als Kachelreihe (antippen filtert, mehrere Kapitel wählbar), dem Karteikasten und allen Spielarten.
- **Millionär-Modus**
  - 15 Fragen mit steigender Schwierigkeit (Stufe 1–3: Schwierigkeit 1, … Stufe 13–15: Schwierigkeit 5).
    Fehlt ein Schwierigkeitsgrad, nimmt die App den nächstgelegenen. Fragen, die du länger nicht hattest, kommen bevorzugt.
  - Gewinnleiter von 50 € bis 1.000.000 € mit Sicherheitsstufen bei 500 € und 16.000 €.
  - Joker (je einmal pro Spiel): **50:50**, **Publikum** (Balkendiagramm bzw. Schätzbereich bei Rechenaufgaben), **Telefon** (zeigt den Tipp).
    50:50 ist bei Rechenaufgaben ausgegraut und bleibt für später erhalten.
  - Antwort antippen → **„Antwort einloggen“** → Feld wird orange → nach 1,5 s grün oder rot, dazu die Erklärung.
  - Aussteigen ist jederzeit möglich, der aktuelle Gewinn bleibt.
  - Hat die Auswahl weniger als 15 Fragen (z. B. nur ein Kapitel), wird das Spiel entsprechend kürzer.
  - Am Ende eine Auswertung mit der falsch beantworteten Frage, der Frage beim Aussteigen und allen Fragen der Runde.
  - Jede beantwortete Frage zählt auch für den Karteikasten (siehe unten).
  - **Millionär – alle Fächer** (großes Titelbild oben in der Übersicht): 15 Fragen quer durch alle Fächer mit Fragen,
    gleichmäßig gemischt – bei 5 Fächern 3 Fragen pro Fach, jeweils in verschiedenen Schwierigkeitsgraden. So drängt
    ein Fach mit vielen Fragen (z. B. BWL) die anderen nicht weg. Über jeder Frage steht, aus welchem Fach sie kommt.
    Jede Antwort zählt für den Karteikasten ihres Fachs; der Gewinn geht wie immer aufs Konto und in die Bestenliste.
    In den Fächern selbst gibt es den Millionär weiterhin, auch mit Kapitelfilter.
- **Lernmodus** (Karteikarten)
  - Fragt alle heute fälligen Fragen des Fachs ab, dazu neue Fragen bis zum Tageslimit (Standard 15 pro Fach und Tag,
    änderbar in den Einstellungen). Neue Fragen kommen in der Reihenfolge der Fragendatei, fällige Fragen gemischt.
  - Multiple Choice: Antippen wertet sofort aus. Rechenaufgaben: Zahl eingeben → „Prüfen“.
  - Nach jeder Antwort: richtig/falsch, die Lösung, die Erklärung und wohin die Frage im Karteikasten wandert.
  - Falsch beantwortete Fragen kommen am Ende noch einmal (zählt nicht mehr für den Karteikasten).
  - „Beenden“ ist jederzeit möglich – jede Antwort wird sofort gespeichert.
  - Pro richtiger Antwort gibt es Schwierigkeit × 100 € aufs Konto.
- **Prüfungssimulation**
  - 10, 20 oder 30 Fragen (bei kleineren Auswahlen: alle), gemischte Schwierigkeit: Die App nimmt reihum Fragen aus
    jedem Schwierigkeitsgrad, die Reihenfolge ist zufällig.
  - Zeitlimit: 2 Minuten pro Frage (einstellbar), die Uhr läuft oben mit und wird in den letzten 5 Minuten gelb,
    in der letzten Minute rot. Ist die Zeit um, wird automatisch abgegeben.
  - Kein Feedback während der Prüfung. Du kannst über „Zurück“, „Weiter“ und die Übersicht zwischen den Fragen springen
    und Antworten ändern; eine angetippte Antwort noch einmal antippen nimmt sie zurück.
  - Am Ende: Note, Prozent, Bearbeitungszeit, alle falschen und unbeantworteten Fragen mit Erklärung und die Liste
    aller Fragen. Unbeantwortete Fragen zählen als falsch.
  - Notenschlüssel (einstellbar): ≥ 95 % 1,0 · ≥ 90 % 1,3 · ≥ 85 % 1,7 · ≥ 80 % 2,0 · ≥ 75 % 2,3 · ≥ 70 % 2,7 ·
    ≥ 65 % 3,0 · ≥ 60 % 3,3 · ≥ 55 % 3,7 · ≥ 50 % 4,0 · darunter 5,0.
  - Wird die App während der Prüfung geschlossen (z. B. weil das iPad sie im Hintergrund beendet), geht es beim
    nächsten Öffnen der Prüfung genau dort weiter – die Uhr läuft in der Zwischenzeit weiter.
  - „Abbrechen“ verwirft die Prüfung: keine Wertung, der Karteikasten bleibt unverändert. Beim Abgeben wandern die
    beantworteten Fragen wie gewohnt im Karteikasten, unbeantwortete bleiben, wo sie sind.
- **Survival**
  - Zufällige Fragen, bis zum ersten Fehler. Die Schwierigkeit steigt langsam: alle 3 richtigen Antworten eine Stufe
    (Stufe 5 ab 12 richtigen). Keine Frage kommt in einem Durchgang doppelt.
  - Nach jeder Antwort Lösung und Erklärung. Rekord pro Fach, „Neuer Rekord!“ in der Auswertung.
- **Schwächen-Training**
  - Bis zu 20 Fragen: zuerst alle aus Fach 1 und 2 des Karteikastens, dann andere Fragen, die du schon einmal falsch
    hattest – jeweils mit der höchsten Fehlerquote zuerst. Abläufe wie im Lernmodus (sofortiges Feedback,
    Wiederholung der falschen Fragen am Ende).
- **Einstellungen** (in der Leiste): neue Fragen pro Tag, Prüfungstermine pro Fach, Zeit pro Frage und
  Notenschlüssel der Prüfungssimulation. Mit Anmeldung werden sie mit deinen anderen Geräten synchronisiert.
- **Alle Modi** zählen für den Karteikasten und geben pro richtiger Antwort Schwierigkeit × 100 € aufs Konto
  (im Millionär zählt stattdessen der Gewinn).
- **Rechenaufgaben**: Komma und Punkt werden akzeptiert, die Einheit steht neben dem Feld, auf iPad/iPhone erscheint die
  Zifferntastatur. Die **±-Taste** wechselt das Vorzeichen (die iPhone-Zifferntastatur hat kein Minus).
  Tausenderpunkte gehen auch: „21.153.100“ und „1.234,5“ werden richtig gelesen. Ein einzelner Punkt wie in „2.718“
  bleibt ein Dezimalpunkt; die App zeigt dann unter dem Feld „Erkannt als 2,718“.
- **Bilder zum Vergrößern**: Ein Bild in der Frage (z. B. eine Bilanz) antippen → Vollbild mit Zoom (+/−) und Wischen.
  „Schließen“ oder die Escape-Taste führt zurück zur Frage.
- **Formeln** in Fragen, Antworten, Tipps und Erklärungen (KaTeX), auch chemische Formeln mit `\ce{…}`.
- **Login und Sync** (Wolke oben rechts in der Übersicht oder Einstellungen → „Konto und Synchronisierung“):
  Anmeldung mit E-Mail-Adresse und Passwort, danach ist der Lernstand auf iPad, iPhone und PC gleich. Ohne Anmeldung funktioniert alles wie bisher, nur eben pro Gerät.
  Einrichtung: siehe [Login und Sync einrichten](#login-und-sync-einrichten).
- **Bestenliste** (in der Leiste, sobald der Sync eingerichtet ist): Wochenliga und Gesamtwertung – jeweils für alle
  Punkte, für den Millionär mit allen Fächern und für jedes einzelne Fach (Auswahl über das Feld neben den Wertungen) –,
  dazu Streak und „% gemeistert“ pro Fach. Die ersten drei stehen auf dem Treppchen. Sichtbar sind nur Spitznamen und
  Punkte. Freunde machen ohne E-Mail-Adresse und Passwort mit, nur mit Spitznamen und Beitrittscode.
  Einrichtung: siehe [Bestenliste mit Freunden](#bestenliste-mit-freunden).
- **Fragen-Check** (Knopf ganz unten in der Übersicht): zeigt fehlerhafte Fragen, statt die App abstürzen zu lassen.
- **Installierbar und offline nutzbar** (siehe [Als App installieren](#als-app-installieren-und-offline-lernen)).
- **Animationen:** Seiten blenden weich ein, Balken wachsen, das Konto zählt nach einer Runde hoch, falsche Antworten
  wackeln kurz, auf der Gewinnleiter leuchtet die erreichte Stufe auf. Konfetti gibt es für die Million, neue
  Abzeichen, einen neuen Survival-Rekord und eine Prüfung mit 1,0 oder 1,3. Ist auf dem Gerät „Bewegung reduzieren“
  eingeschaltet, bleiben die Animationen aus.
- **Töne** (optional, standardmäßig aus): eigene, dezente Klänge beim Einloggen, bei richtigen und falschen Antworten,
  Jokern, Gewinnen und Abzeichen. Einschalten unter Einstellungen → Töne; die Einstellung gilt pro Gerät.
- Am PC: Tasten **A–D** (oder 1–4) wählen eine Antwort, **Enter** loggt ein bzw. geht weiter.

**Fragenstand:**

| Fach | Fragen | Kapitel |
|---|---|---|
| Statik | 190 (138 Multiple Choice, 52 Rechenaufgaben) | Grundbegriffe · Lösungsweg und Freischneiden · Moment und Kraftwinder · Kräftesysteme und Gleichgewicht · Lager und Bauelemente · Statische Bestimmtheit · Fachwerke · Schwerpunkt · Schnittgrößen am Balken · Reibung |
| Werkstofftechnik | 310 (257 Multiple Choice, 53 Rechenaufgaben) | Grundlagen & Zugversuch · Bindung & Kristallgitter · Gitterfehler & Verfestigung · Erholung & Rekristallisation · Erstarrung & Phasendiagramme · Eisen-Kohlenstoff-Diagramm · Wärmebehandlung · Werkstoffprüfung · Stähle & Bezeichnungen · Gusseisen · Leichtmetalle (Al, Mg, Ti) · Ni-Legierungen & Kriechen |
| Chemie | 437 (355 Multiple Choice, 82 Rechenaufgaben) | Stoffe & Grundbegriffe · Atombau & Orbitale · Periodensystem · Chemische Bindung · Formeln & Stöchiometrie · Gase & Aggregatzustände · Energie & Kinetik · Lösungen, Säuren & Basen · Redoxreaktionen · Chemisches Gleichgewicht · Elektrochemie · Korrosion · Erdöl & Kraftstoffe · Organische Chemie · Polymere |
| BWL im Ingenieurwesen | 661 (514 Multiple Choice, 147 Rechenaufgaben) | Grundlagen der BWL · Geschäftsmodelle und Start-ups · Strategisches Management · Marketing und Vertrieb · Materialwirtschaft und Logistik · Produktion · Finanzwirtschaft · Externes Rechnungswesen · Kostenrechnung und Controlling · Organisation · Personal und Führung · Geschäftsbericht lesen · PM: Grundlagen und Ziele · PM: Organisation und Phasen · PM: Methoden und Netzplan · PM: Risiko und Reporting |
| DG/Konstruktion I | 384 (308 Multiple Choice, 76 Rechenaufgaben) | Darstellende Geometrie · Technisches Zeichnen · Bemaßung · Maßtoleranzen und Passungen · Form- und Lagetoleranzen · Oberflächen · Schweißnähte · Normteile und Maschinenelemente |

Die Statik-Fragen sind aus dem Skript und der Formelsammlung erstellt. Schwerpunkt sind Begriffe, Zusammenhänge und das
Vorgehen beim Lösen; die Rechenaufgaben sind kurz und lassen sich im Kopf oder mit dem Taschenrechner lösen. Unter jeder
Erklärung steht die Stelle im Skript (Abschnitt und Seite).

Die Werkstofftechnik-Fragen sind aus dem Skript „Metalle“, einer Zusammenfassung davon und drei alten Klausuren (2009,
2010, 2015) erstellt. Themen, die in den Klausuren immer wieder vorkamen (Stahlecke und Hebelgesetz, Stahlbezeichnungen,
Wärmebehandlung, Wöhler- und Kerbschlagversuch, Ausscheidungshärtung), sind besonders gut abgedeckt. Unter jeder
Erklärung steht das Kapitel im Skript und, falls die Frage an eine Klausuraufgabe angelehnt ist, Jahr und Aufgabe.

Die Chemie-Fragen sind aus dem Skript, den Übungsblättern, der Formelsammlung und der Probeklausur (WS 2014/15)
erstellt. Stellen, die im Skript als prüfungsrelevant markiert sind, und Aufgabentypen aus den Übungen (Stöchiometrie,
Gasgesetze, pH-Wert, Oxidationszahlen, Zellspannung, Elektrolyse) sind besonders gut abgedeckt. Reaktionsgleichungen
stehen als normaler Text (z. B. 2 H₂ + O₂ → 2 H₂O), damit sie auch auf dem iPhone umbrechen. Unter jeder Erklärung steht
das Kapitel und die Seite im Skript, die Übung und Aufgabe oder die Aufgabe der Probeklausur.

Die BWL-Fragen sind aus dem BWL-Skript (13 Kapitel), dem Skript „Grundlagen Projektmanagement“ und der Altklausur
WS 2025/26 erstellt. Weil beide Teile in einer gemeinsamen Prüfung (120 Minuten) abgefragt werden, ist
Projektmanagement kein eigenes Fach, sondern steckt mit vier Kapiteln „PM: …“ im Fach BWL. Das Kapitel
**„Geschäftsbericht lesen“** übt Aufgabe 1 der Altklausur: Zu jeder Frage gibt es eine Tabelle als Bild
(antippen zum Vergrößern), aus der Werte abgelesen, in T€ umgerechnet und Kennzahlen berechnet werden (Veränderung in %,
EBIT-Marge, Eigenkapitalquote, Liquiditätsgrade, Free Cashflow …). Die Tabellen gehören zu drei erfundenen
Beispielfirmen (im Bild als „Fiktives Beispielunternehmen“ markiert) und zur BayWa-GuV 2020–2024 aus dem Anhang der
Altklausur. Die Tabellen liegen als SVG unter `public/data/images/bwl/`. Unter jeder Erklärung steht das Kapitel und die
Seite im Skript oder die Aufgabe der Altklausur.

Die Fragen zu DG/Konstruktion I sind aus dem Skript „Darstellende Geometrie und Konstruktion 1“ (Kapitel 2 bis 8) und den Musterlösungen
der Übungen zu Kapitel 6 und 7 erstellt. Viele Fragen orientieren sich an den Aufgaben 1 bis 30 im Skript, weil die
Prüfung ähnlich aufgebaut sein soll. Alle Zeichnungen sind selbst erstellte SVG-Bilder unter `public/data/images/konstruktion/`
(antippen zum Vergrößern): Raumbilder mit der Frage „Welche Ansicht passt?“, Ansichten nach Projektionsmethode 1,
Toleranzrahmen, Form- und Lagetoleranzen an Beispielteilen, Oberflächen- und Schweißsymbole sowie eine Platte mit
Bemaßungsfehlern. Unter jeder Erklärung steht das Kapitel und die Seite im Skript oder die Aufgabe.

Die übrigen Fächer folgen.

### So funktioniert der Karteikasten

Der Karteikasten hat 5 Fächer. Je weiter hinten eine Frage liegt, desto seltener kommt sie dran:

| Fach | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Wieder fällig nach | 1 Tag | 2 Tagen | 4 Tagen | 8 Tagen | 15 Tagen |

- Neue Fragen liegen noch in keinem Fach („Neu“).
- **Richtig:** ein Fach weiter (höchstens Fach 5), fällig nach dem Abstand des neuen Fachs.
- **Falsch:** zurück in Fach 1, fällig morgen.
- **Richtig mit Joker** (Millionär): Fach und Fälligkeit bleiben, wie sie sind.
- Eine Frage in Fach 5 gilt als **gemeistert**.
- Ein Lerntag endet erst um **4:00 Uhr nachts** – wer nach Mitternacht lernt, lernt noch für den Vortag.
- Der Fortschrittsbalken gewichtet nach Fach: Neu zählt 0, Fach 1 zählt 1 … Fach 5 zählt 5 (100 % = alles in Fach 5).
- Das Tageslimit für neue Fragen zählt nur Fragen, die der Lernmodus neu einführt. Neue Fragen, die du in den anderen
  Modi beantwortest, kommen ohne Limit in den Karteikasten.

### Konto, Streak und Abzeichen

- **Konto:** alle Millionär-Gewinne plus Schwierigkeit × 100 € pro richtiger Antwort in den anderen Modi. Die
  Übersicht zeigt den **Weg zur Million**; danach geht es weiter mit 2 Mio., 5 Mio., 10 Mio. € …
- **Streak:** Lerntage am Stück mit mindestens **10 beantworteten Fragen** (alle Modi zählen, Wiederholungen auch).
  Der heutige Tag hält die Serie auch dann, wenn du die 10 Fragen erst später am Tag schaffst. Ein Lerntag endet um 4:00 Uhr.
- **Abzeichen** (Seite „Abzeichen“ in der Leiste): erste Runde, 100 und 1.000
  beantwortete Fragen, 3-, 7- und 30-Tage-Streak, erste Million auf dem Konto, die Million in einer Millionär-Runde,
  fehlerfreie Prüfungssimulation (mindestens 10 Fragen), 10 richtige am Stück im Survival und pro Fach „Halbzeit“
  (50 % gemeistert) und „gemeistert“ (100 %). Ein neues Abzeichen wird unten kurz eingeblendet. Einmal erreicht,
  bleibt es – auch wenn Fragen später wieder in ein vorderes Fach rutschen.
- **Prüfungs-Countdown:** Den Termin trägst du in den Einstellungen ein. Alternativ kann er als `examDate` in
  `subjects.json` stehen; der Wert aus der App hat Vorrang.

---

## Auf dem eigenen PC starten

Das brauchst du nur, wenn du die App lokal ausprobieren oder Fragen vor dem Hochladen prüfen willst.
Zum Benutzen reicht die Vercel-Adresse (siehe unten).

1. **Node.js installieren** (Version 22 oder neuer): <https://nodejs.org> → „LTS“ herunterladen und installieren.
2. **Repository herunterladen** – entweder mit Git:
   ```bash
   git clone https://github.com/aculkaba-source/Wer-wird-Ingenieur-.git
   cd Wer-wird-Ingenieur-
   ```
   oder auf GitHub über **Code → Download ZIP** und den Ordner entpacken.
3. Im Projektordner ein Terminal öffnen und die Abhängigkeiten installieren (nur einmal nötig):
   ```bash
   npm install
   ```
4. App starten:
   ```bash
   npm run dev
   ```
   Dann im Browser <http://localhost:5173> öffnen.
5. Nur falls du Login und Sync auch lokal brauchst: `.env.example` nach `.env.local` kopieren und dort die beiden
   Supabase-Werte eintragen (siehe [Login und Sync einrichten](#login-und-sync-einrichten), Schritt 4).
   `.env.local` wird nie hochgeladen.

**Auf dem iPad im selben WLAN testen:** `npm run dev -- --host` starten. Im Terminal steht dann eine Adresse wie
`http://192.168.178.23:5173` – diese auf dem iPad in Safari öffnen.

---

## Befehle

| Befehl | Was er macht |
| --- | --- |
| `npm run dev` | Startet die App lokal mit automatischem Neuladen bei Änderungen. |
| `npm run build` | Prüft den Code (TypeScript) und baut die fertige App in den Ordner `dist/`. |
| `npm run preview` | Startet die gebaute App aus `dist/` (so wie sie online läuft). |
| `npm test` | Führt die automatischen Tests der Kernlogik aus. |
| `npm run validate-questions` | Prüft alle Fragendateien und erklärt gefundene Fehler. |
| `npm run lint` | Sucht nach typischen Programmierfehlern. |
| `npm run format` | Formatiert den Code einheitlich. |

---

## Fragen hinzufügen

### Wo die Dateien liegen

```
public/data/subjects.json                 ← Liste der Fächer
public/data/questions/<fach-id>.json      ← Fragen eines Fachs, z. B. statik.json
public/data/images/<fach-id>/<datei>      ← Bilder, z. B. images/statik/balken1.png
```

Für alle sechs Fächer liegen schon leere Dateien bereit (`"questions": []`). Du ersetzt sie einfach durch deine Fragen.

### Aufbau einer Fragendatei

```json
{
  "subject": "statik",
  "version": 1,
  "questions": [
    {
      "id": "statik-001",
      "type": "mc",
      "chapter": "Lagerreaktionen",
      "difficulty": 1,
      "question": "Wie viele Lagerreaktionen überträgt ein Festlager in der Ebene?",
      "answers": ["1", "2", "3", "0"],
      "correct": 1,
      "hint": "Überlege, welche Verschiebungen und Verdrehungen das Lager verhindert.",
      "explanation": "Ein Festlager verhindert Verschiebungen in x- und y-Richtung, lässt aber Verdrehung zu: 2 Lagerreaktionen.",
      "image": null,
      "source": "Skript Kap. 2"
    },
    {
      "id": "statik-002",
      "type": "numeric",
      "chapter": "Lagerreaktionen",
      "difficulty": 2,
      "question": "Ein Einfeldträger ($l = 4\\,\\text{m}$) trägt in Feldmitte die Einzelkraft $F = 10\\,\\text{kN}$. Wie groß ist die Auflagerkraft $A$?",
      "solution": 5,
      "unit": "kN",
      "tolerance": 0.01,
      "hint": "Symmetrie!",
      "explanation": "Wegen der Symmetrie gilt $A = B = F/2 = 5\\,\\text{kN}$.",
      "image": null,
      "source": "Übung 1, Aufgabe 3"
    }
  ]
}
```

| Feld | Pflicht? | Bedeutung |
| --- | --- | --- |
| `id` | ja | Eindeutig und **für immer gleich**: `<fach-id>-<Nummer>`, z. B. `statik-001`. Der Lernstand hängt an der ID – eine ID nie ändern oder für eine andere Frage wiederverwenden. Neue Fragen bekommen einfach die nächste freie Nummer. |
| `type` | ja | `"mc"` (Multiple Choice) oder `"numeric"` (Rechenaufgabe). |
| `chapter` | ja | Kapitelname, wird für den Kapitelfilter verwendet. Immer gleich schreiben! |
| `difficulty` | ja | 1 (leicht) bis 5 (schwer). |
| `question` | ja | Fragetext. |
| `answers` | bei `mc` | Genau 4 unterschiedliche Antworten. Die App mischt sie bei jeder Anzeige. |
| `correct` | bei `mc` | Position der richtigen Antwort: **0** = erste, 1 = zweite, 2 = dritte, 3 = vierte. |
| `solution` | bei `numeric` | Die Lösung als Zahl, **mit Punkt** und ohne Einheit, z. B. `26.57`. |
| `unit` | nein | Einheit neben dem Eingabefeld, z. B. `"kN"` oder `"$\\text{mm}^2$"`. |
| `tolerance` | nein | Erlaubte relative Abweichung, Standard `0.01` (±1 %). Ist die Lösung 0, gilt ±0,001. |
| `hint` | ja | Tipp für den Telefonjoker. Er sollte helfen, aber die Lösung nicht verraten. |
| `explanation` | ja | Erklärung, die nach der Antwort erscheint. |
| `image` | nein | Bildpfad relativ zu `public/data/images/`, z. B. `"statik/balken1.png"`, sonst `null`. |
| `source` | nein | Fundstelle, z. B. `"Skript Kap. 2"` – wird klein unter der Erklärung angezeigt. |

### Formeln

- `$…$` für Formeln im Text, `$$…$$` für abgesetzte Formeln in einer eigenen Zeile.
- In JSON muss jeder Backslash **doppelt** geschrieben werden: `$\\frac{F}{2}$` statt `$\frac{F}{2}$`.
- Chemische Formeln: `$\\ce{H2SO4 -> 2H+ + SO4^2-}$`.
- Ein echtes Dollarzeichen schreibst du als `\\$`.
- Dezimalkomma in Formeln: `$0{,}5$` (die geschweiften Klammern verhindern eine Lücke nach dem Komma).

### Bilder

Bild (PNG, JPG oder SVG) nach `public/data/images/<fach-id>/` legen und in der Frage z. B.
`"image": "statik/balken1.png"` eintragen. Bilder stehen auf einer weißen Fläche, Skizzen mit weißem Hintergrund passen also gut.
Alle Bilder werden für den Offline-Modus auf dem Gerät gespeichert. Halte sie deshalb klein (unter 2 MB pro Bild;
größere Bilder funktionieren nur online).

### Fragen prüfen

- **Am PC:** `npm run validate-questions` prüft alle Dateien (Aufbau, doppelte IDs, Bildpfade, Formeln, Verteilung der
  Schwierigkeitsgrade) und erklärt jeden Fehler mit Fragenummer.
- **In der App:** Seite **Fragen-Check** (Knopf ganz unten in der Übersicht). Fehlerhafte Fragen werden im Spiel übersprungen
  und dort aufgelistet. Die App stürzt also nicht ab, wenn eine Frage kaputt ist.

Für ein volles Millionär-Spiel braucht ein Fach mindestens 15 Fragen, ideal sind mindestens 3 pro Schwierigkeitsgrad.

### Ein neues Fach anlegen

1. In `public/data/subjects.json` einen Eintrag ergänzen:
   ```json
   { "id": "thermodynamik", "name": "Thermodynamik", "examThisTerm": false, "examDate": null }
   ```
   `id`: nur Kleinbuchstaben, Ziffern und Bindestriche. `examDate` ist optional, z. B. `"2027-02-10"`.
2. Die Datei `public/data/questions/thermodynamik.json` anlegen (Aufbau wie oben, `"subject": "thermodynamik"`).

Mehr ist nicht nötig – der Code muss nicht geändert werden. Das neue Fach bekommt automatisch eine Farbe und eine
Zeichnung (Karteikarten). Wer eine eigene Farbe oder Zeichnung möchte, trägt sie in `src/lib/subjectTheme.ts` bzw.
`src/components/SubjectArt.tsx` ein – das ist freiwillig.

### Vorlage für den Claude-Chat

Diesen Text kannst du zusammen mit deinen Unterlagen (Skript, Übungsblätter) in den Claude-Chat geben:

````text
Erstelle aus den angehängten Unterlagen Prüfungsfragen für meine Lern-App als JSON-Datei.

Fach-ID: statik            (für die Datei public/data/questions/statik.json)
Erste freie ID: statik-001  (danach fortlaufend: statik-002, statik-003, …)

Format:
{
  "subject": "statik",
  "version": 1,
  "questions": [ … ]
}

Jede Frage hat diese Felder:
- "id": "<fach-id>-<dreistellige Nummer>", fortlaufend
- "type": "mc" (Multiple Choice) oder "numeric" (Rechenaufgabe)
- "chapter": Kapitelname aus dem Skript, immer gleich geschrieben
- "difficulty": 1 (leicht) bis 5 (schwer), gut verteilt, mindestens 3 Fragen je Stufe
- "question": Fragetext
- bei "mc": "answers" (genau 4 verschiedene, plausible Antworten) und "correct" (Index 0–3 der richtigen)
- bei "numeric": "solution" (Zahl mit Punkt, ohne Einheit), "unit" (z. B. "kN"), optional "tolerance" (Standard 0.01 = ±1 %)
- "hint": Tipp, der hilft, aber die Lösung nicht verrät
- "explanation": Erklärung bzw. Rechenweg
- "image": null
- "source": Fundstelle, z. B. "Skript Kap. 3.2" oder "Übung 4, Aufgabe 2"

Formeln mit KaTeX: $…$ im Text, $$…$$ abgesetzt. In JSON jeden Backslash doppelt schreiben (\\frac, \\text, \\,).
Dezimalkomma in Formeln als {,} schreiben, z. B. $0{,}5$. Chemische Formeln mit \\ce{…}.
Ungefähr die Hälfte Rechenaufgaben, wo der Stoff das hergibt. Gib nur das JSON aus.
````

Danach die Datei ins Repo legen (auf GitHub: Ordner `public/data/questions` öffnen → **Add file → Upload files**),
und im Fragen-Check bzw. mit `npm run validate-questions` prüfen.

---

## Online stellen mit Vercel

Vercel baut die App automatisch aus dem GitHub-Repository und stellt sie unter einer festen Adresse bereit – kostenlos
(Hobby-Plan). Jede Änderung auf `main` wird automatisch veröffentlicht. Für jeden anderen Branch und jeden Pull Request
gibt es eine eigene **Vorschau-Adresse**, damit du Änderungen vor dem Übernehmen auf dem iPad testen kannst.

### Einmalig einrichten (ca. 5 Minuten)

1. Öffne <https://vercel.com/signup> und wähle **Hobby** und dann **Continue with GitHub**. Melde dich mit deinem
   GitHub-Konto an und erlaube Vercel den Zugriff.
2. Öffne <https://vercel.com/new>.
3. Unter **Import Git Repository** auf den Button **GitHub** tippen.
   **Nicht** die Repository-Adresse in das Feld „Enter a git repository URL…“ einfügen – das legt eine *Kopie* des
   Repositorys an, und Vercel würde dann die Kopie statt deines Repositorys bauen.
4. GitHub fragt nach dem Zugriff: Konto **aculkaba-source** wählen, **Only select repositories** →
   `Wer-wird-Ingenieur-` auswählen, mit **Install** bestätigen.
5. Zurück bei Vercel steht `Wer-wird-Ingenieur-` in der Liste → **Import**.
6. Einstellungen:
   - **Project Name:** `wer-wird-ingenieur` (daraus wird die Adresse, z. B. `wer-wird-ingenieur.vercel.app`)
   - **Application Preset:** **Vite** – steht dort „Other“, Vite aus der Liste auswählen. (Das passiert, solange die
     App noch nicht auf `main` liegt, also vor dem ersten Merge.)
   - **Build and Output Settings:** Build Command `npm run build`, Output Directory `dist`
   - **Environment Variables:** hier erst mal nichts eintragen. Die Supabase-Werte für Login und Sync kommen später
     dazu (siehe [Login und Sync einrichten](#login-und-sync-einrichten), Schritt 4).
7. Auf **Deploy** tippen. Beim ersten Mal schickt Vercel eventuell einen **Bestätigungscode per E-Mail**, den du
   eingibst. Ist das Eingabefeld versehentlich verschwunden und meldet Vercel beim erneuten „Deploy“, dass das Projekt
   schon existiert: Das Projekt ist angelegt – einfach <https://vercel.com/dashboard> öffnen und dort weitermachen.
8. Ist `main` noch leer, schlägt der erste Aufbau fehl („Error“) oder es gibt noch keinen. Das ist normal und erledigt
   sich mit dem Merge des ersten Pull Requests.
9. Die Adresse auf dem iPad in Safari öffnen und die App auf den Home-Bildschirm legen (siehe
   [Als App installieren](#als-app-installieren-und-offline-lernen)).

### Vorschau eines Pull Requests auf dem iPad öffnen

Sobald Vercel verbunden ist, schreibt es in jeden Pull Request auf GitHub einen Kommentar mit einem **Preview**-Link.
Diesen Link auf dem iPad öffnen. Wenn alles passt, den Pull Request auf GitHub mit **Merge pull request** übernehmen –
dann wird die Hauptadresse automatisch aktualisiert.

---

## Als App installieren und offline lernen

**iPad und iPhone (Safari):**

1. Die App-Adresse in Safari öffnen.
2. Auf **Teilen** tippen (Quadrat mit Pfeil nach oben) und **„Zum Home-Bildschirm“** wählen. Den Namen
   („Ingenieur“) kannst du dabei ändern. Dann **Hinzufügen**.
3. Die App über das neue Symbol starten. Sie läuft im Vollbild ohne Safari-Leiste.
4. **Einmal anmelden** (Übersicht → oben rechts „Anmelden“): Die installierte App hat ihren eigenen Speicher, getrennt
   von Safari. Nach der Anmeldung ist dein Lernstand sofort wieder da.

Hattest du schon ein altes Symbol auf dem Home-Bildschirm, lösche es (lange drücken → entfernen) und lege es wie oben
neu an. Erst dann bekommt es das neue Icon und den Vollbild-Modus.

**PC (Chrome oder Edge):** In der Adressleiste erscheint ein Installieren-Symbol, oder du nutzt den Knopf
„App installieren“ in der Übersicht.

**Offline:** Nach dem ersten Start speichert die App sich selbst, alle Fragen und Bilder auf dem Gerät. Ohne Internet
funktioniert dann alles – nur der Sync wartet, bis du wieder online bist. Die Meldung „Die App funktioniert jetzt auch
offline.“ zeigt an, dass das Speichern geklappt hat.

**Updates:** Gibt es eine neue Version (z. B. nach einem Merge), erscheint oben **„Neue Version verfügbar“**. Mit
**Aktualisieren** lädt die App neu; mit **Später** kommt die neue Version beim nächsten Start der App. Eine laufende
Runde wird also nie mitten im Spiel unterbrochen. Welche Version gerade läuft, steht ganz unten in den Einstellungen.
Neue Fragen erscheinen online auch ohne Aktualisieren: Die App lädt die Fragendateien bei jedem Start frisch und nimmt
nur offline die zuletzt geladene Version.

**Wenn die App nach einem Update nicht startet:** Die App merkt das selbst, leert einmal ihren Offline-Speicher und lädt
neu (der Lernstand bleibt erhalten). Klappt auch das nicht, erscheint „Die App konnte nicht gestartet werden.“ mit dem
Knopf **App neu laden**. Hilft auch der nicht: App ganz schließen (in der App-Übersicht nach oben wischen) und wieder
öffnen. Hintergrund (Dezember 2026): Kam ein Update genau in dem Moment, in dem Vercel die neue Version freischaltet,
konnte sich die App eine falsche Datei merken und blieb dunkelblau. Dagegen helfen jetzt drei Dinge: Fehlende Dateien
liefern einen Fehler statt der Startseite (`vercel.json`), beim Update lädt die App die Programmdateien vor der
Startseite (`vite.config.ts`), und eine Startsicherung in `index.html` greift ein, falls die App trotzdem nicht startet.

**App-Icon ändern:** Die Vorlage ist `public/icons/app-icon.svg`. Die PNG-Dateien daneben (`pwa-192.png`,
`pwa-512.png`, `apple-touch-icon.png`, `favicon-32.png`) sind daraus erzeugt und müssen bei einer Änderung neu
erzeugt werden (z. B. Claude Code darum bitten).

---

## Login und Sync einrichten

Damit iPad, iPhone und PC denselben Lernstand haben, braucht die App ein kostenloses **Supabase**-Projekt (Datenbank und
Login). Ohne diese Einrichtung läuft die App ganz normal weiter, nur ohne Sync. Du machst das **einmal**, Dauer etwa
15 Minuten. Es werden dabei keine E-Mails verschickt: Deine E-Mail-Adresse dient nur als Benutzername.

> **Wichtig:** Schlüssel und Passwörter nie in den Chat, in eine Datei im Repository oder in ein Issue kopieren.
> Nur an den Stellen eintragen, die hier beschrieben sind.

### Schritt 1: Supabase-Projekt anlegen

Falls du das schon gemacht hast: weiter mit Schritt 2.

1. <https://supabase.com/dashboard> öffnen und mit **Continue with GitHub** anmelden.
2. **New project**:
   - **Organization:** deine (Plan **Free**)
   - **Project name:** `wer-wird-ingenieur`
   - **Database Password:** auf **Generate a password** tippen und das Passwort in deinem Passwort-Manager speichern.
     Die App braucht es nicht, aber Supabase fragt manchmal danach.
   - **Region:** **Central EU (Frankfurt)**
   - Alles andere so lassen. Die Verbindung zu GitHub brauchst du nicht. → **Create new project**. Das Einrichten
     dauert ein paar Minuten.

### Schritt 2: Tabellen anlegen

1. Die Datei [`supabase/migrations/20261215120000_learning_state.sql`](supabase/migrations/20261215120000_learning_state.sql)
   auf GitHub öffnen und oben rechts über dem Code auf **Copy raw file** tippen (Symbol mit zwei Rechtecken).
2. In Supabase links **SQL Editor** öffnen → **New query** (bzw. „+“) → den Text einfügen → **Run**.
3. Unten erscheint „Success. No rows returned“. Unter **Table Editor** gibt es jetzt `card_progress`, `game_results` und
   `user_stats`.

Das ist nur einmal nötig. Kommt beim Ausführen die Meldung `relation "card_progress" already exists`, wurde der Text
schon einmal ausgeführt – dann ist alles fertig. Die Tabellen sind so eingestellt (Row Level Security), dass jeder
Nutzer nur seine eigenen Zeilen lesen und schreiben kann.

### Schritt 3: Dein Konto anlegen und Registrierungen sperren

1. In Supabase links **Authentication** → **Users** → **Add user** → **Create new user**.
2. Eintragen:
   - **Email address:** deine E-Mail-Adresse (nur als Benutzername, es kommt keine Mail)
   - **User Password:** ein langes Passwort – am besten von deinem Passwort-Manager erzeugen lassen und dort speichern
   - Haken bei **Auto Confirm User** setzen
3. **Create user**. In der Liste steht jetzt genau ein Nutzer mit deiner E-Mail-Adresse.
4. Links **Authentication** → **Sign In / Providers** → bei „User Signups“ **Allow new users to sign up** ausschalten →
   **Save changes**.

Dein Konto funktioniert auf allen Geräten, aber niemand sonst kann sich ein Konto anlegen. Für die Bestenliste
(Phase 6) wird der Schalter wieder eingeschaltet – den Schutz übernimmt dann der Beitrittscode (siehe
[Bestenliste einrichten](#bestenliste-einrichten)).

### Schritt 4: Die beiden Werte in Vercel eintragen

1. In Supabase oben auf **Connect** tippen (oder **Project Settings → API Keys**). Du brauchst zwei Werte:
   - die **Project URL**, z. B. `https://abcdefghijklmnop.supabase.co`
   - den **Publishable key** (beginnt mit `sb_publishable_`). Steht dort nur ein „anon“-Key, geht auch der.

   **Niemals** den **Secret key** (`sb_secret_…`) oder den **service_role**-Key verwenden – mit diesen Schlüsseln
   kommt man an alle Daten vorbei an den Sicherheitsregeln.
2. Bei Vercel das Projekt `wer-wird-ingenieur` öffnen → **Settings** → **Environment Variables**. Zwei Einträge anlegen:

   | Key | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | die Project URL |
   | `VITE_SUPABASE_ANON_KEY` | der Publishable key |

   Bei **Environments** jeweils **Production** und **Preview** anhaken → **Save**.
3. Die Werte gelten erst für den **nächsten** Build. Deshalb einmal neu bauen: **Deployments** → beim obersten Eintrag
   auf **⋯** → **Redeploy**. Für die Vorschau eines Pull Requests den obersten Eintrag mit dem Branch des Pull Requests
   neu bauen. Nach dem Merge baut Vercel die Hauptadresse ohnehin neu.

Der Publishable key darf in der App stehen: Er ist öffentlich, die Daten schützen die Sicherheitsregeln aus Schritt 2.

### Schritt 5: Anmelden

1. Die App auf dem iPad öffnen (am besten über das Symbol auf dem Homescreen) → oben rechts **Anmelden**.
2. E-Mail-Adresse und Passwort eingeben → **Anmelden**. Oben rechts steht jetzt eine Wolke mit Haken (synchronisiert).
   Fragt das iPad, ob es das Passwort sichern soll: **Ja**.
3. Auf iPhone und PC genauso anmelden.

Gut zu wissen: Auf iPad und iPhone haben die Homescreen-App und Safari getrennte Speicher. Melde dich dort an, wo du
lernst – am besten in der Homescreen-App.

### Schritt 6: Supabase wach halten

Supabase pausiert kostenlose Projekte, wenn eine Woche lang niemand auf die Datenbank zugreift (z. B. in den
Semesterferien). Dagegen ruft eine GitHub Action ([`.github/workflows/keep-alive.yml`](.github/workflows/keep-alive.yml))
alle 3 Tage eine kleine Funktion in der Datenbank auf. Dafür braucht sie die beiden Werte aus Schritt 4 als
**GitHub-Secrets**:

1. Auf GitHub im Repository **Settings** → links **Secrets and variables** → **Actions** → **New repository secret**:
   - Name `SUPABASE_URL`, Secret: die Project URL → **Add secret**
   - Name `SUPABASE_ANON_KEY`, Secret: der Publishable key → **Add secret**
2. Testen: Reiter **Actions** → links **Supabase keep-alive** →
   **Run workflow** → **Run workflow**. Nach etwa einer halben Minute erscheint ein grüner Haken.

Wenn im Repository 60 Tage lang nichts passiert, schaltet GitHub geplante Actions ab und schickt dir vorher eine E-Mail.
Dann unter **Actions → Supabase keep-alive** auf **Enable workflow** tippen. Sollte das Projekt trotzdem pausiert
werden, kannst du es im Supabase-Dashboard wieder starten (**Restore project**). Die Daten bleiben dabei erhalten.

### So funktioniert der Sync

- **Wann:** beim Start der App, ein paar Sekunden nach jeder Antwort bzw. Runde, sobald das Gerät wieder online ist, und
  wenn du die App nach mehr als einer Minute wieder öffnest. Auf der Seite **Geräte synchronisieren** (Wolke oben rechts
  in der Übersicht oder Einstellungen → „Konto und Synchronisierung“) gibt es zusätzlich **Jetzt synchronisieren**.
- **Offline** wird alles wie gewohnt auf dem Gerät gespeichert und später hochgeladen.
- **Erste Anmeldung auf einem Gerät:** Der bisherige Lernstand dieses Geräts wird in dein Konto übernommen. Hast du
  auf mehreren Geräten ohne Anmeldung gelernt, werden die Stände zusammengeführt.
- **Wenn zwei Geräte dieselbe Frage geändert haben**, gilt der zuletzt geänderte Stand.
- **Konto:** Der Kontostand ist die Summe aller gespielten Runden – von allen Geräten. So geht beim Zusammenführen kein
  Gewinn verloren.
- **Abmelden** (auf der Seite „Geräte synchronisieren“) entfernt den Lernstand von diesem Gerät; im Konto bleibt er.
  Ist noch nicht alles hochgeladen, warnt die App vorher.
- **Angemeldet bleiben:** Die Anmeldung gilt dauerhaft, du gibst das Passwort nur einmal pro Gerät ein.
- **Gespeichert** werden nur deine E-Mail-Adresse und dein Lernstand, auf Servern in Frankfurt.

### Wenn etwas nicht klappt

| Problem | Lösung |
| --- | --- |
| „E-Mail-Adresse oder Passwort stimmt nicht“ | Tippfehler? In Supabase unter **Authentication → Users** nachsehen, wie die Adresse genau lautet. Sonst das Passwort neu setzen (siehe unten). |
| „Das Konto ist noch nicht bestätigt“ | Beim Anlegen fehlte der Haken **Auto Confirm User**. Solange du noch nie angemeldet warst: Nutzer unter **Authentication → Users** löschen und mit Haken neu anlegen (Schritt 3). |
| „Zu viele Versuche“ | Ein paar Minuten warten. |
| Oben rechts steht **Sync-Fehler** | Darauf tippen, die Meldung lesen. Häufig fehlen die Tabellen (Schritt 2) oder ein Wert in Vercel ist falsch (Schritt 4). |
| Der Knopf **Anmelden** fehlt | Die Werte in Vercel fehlen oder es wurde danach nicht neu gebaut (Schritt 4). |

**Passwort vergessen?** In Supabase im **SQL Editor** eine neue Abfrage öffnen, das hier einfügen, Passwort und
E-Mail-Adresse ersetzen und **Run** tippen:

```sql
update auth.users
set encrypted_password = extensions.crypt('DEIN-NEUES-PASSWORT', extensions.gen_salt('bf'))
where email = 'deine@adresse.de';
```

Danach die Abfrage links unter „Private“ löschen (**⋯ → Delete query**), damit das Passwort dort nicht gespeichert
bleibt. Dein Lernstand bleibt erhalten. Auf Geräten, auf denen du angemeldet bist, bleibst du angemeldet.

---

## Bestenliste mit Freunden

Freunde aus dem Semester lernen mit derselben App und spornen sich gegenseitig an. Wer mitmacht, wählt einen
**Spitznamen** und gibt einmal den **Beitrittscode** ein. Freunde brauchen dafür kein Konto, keine E-Mail-Adresse und
kein Passwort: Die App legt im Hintergrund ein anonymes **Gastkonto** an. Es kostet nichts, und es werden keine E-Mails
verschickt.

### So funktioniert die Bestenliste

- **Wochenliga** (Hauptwertung): die Punkte seit Montag, 4:00 Uhr (deutsche Zeit) – gezählt wie beim Konto, also
  Millionär-Gewinne plus Schwierigkeit × 100 € pro richtiger Antwort in den anderen Modi. Jeden Montag um 4:00 Uhr
  beginnt eine neue Woche. In der Liste stehen alle, die diese Woche Punkte haben, und immer du selbst.
- **Gesamt:** alle Punkte seit dem Beitritt – gezählt wie in der Wochenliga, aber ohne Neustart. So gibt es am Ende
  einen Gesamtsieger. Gezählt wird ab Montag, 4:00 Uhr der Woche, in der jemand beigetreten ist; dadurch sind alle
  Punkte aus der Wochenliga immer auch in der Gesamtwertung enthalten. Wer einmal Punkte hat, bleibt in der Liste.
  Einrichtung: siehe [Gesamtwertung einrichten](#gesamtwertung-einrichten).
- **Bereich** (Auswahl unter den Reitern Wochenliga und Gesamt):
  - **Alle Punkte:** alles zusammen – wer insgesamt am besten ist.
  - **Alle Fächer gemischt:** nur die Gewinne aus „Millionär – alle Fächer“.
  - **Ein Fach** (z. B. Statik): die Punkte aus allen Modi in diesem Fach, also Millionär, Lernmodus,
    Prüfungssimulation, Survival und Schwächen-Training. Runden aus „Millionär – alle Fächer“ zählen hier nicht,
    sondern bei „Alle Fächer gemischt“.

  Jede gespeicherte Runde kennt ihr Fach. Deshalb sind auch alle Punkte von vor dieser Erweiterung richtig zugeordnet,
  und die Bereiche zusammen ergeben genau „Alle Punkte“. Runden aus dem früheren Fach „Demo“ zählen nur bei „Alle
  Punkte“. Einrichtung: siehe [Wertung nach Fächern einrichten](#wertung-nach-fächern-einrichten).
- **Streak:** Lerntage am Stück. Er zählt nur, solange er noch läuft (heute oder gestern gelernt).
- **Gemeistert:** wie viel Prozent der Fragen eines Fachs im Karteikasten in Fach 5 liegen, pro Fach wählbar.
- **Dein Eintrag** ist farbig umrandet und mit „(du)“ markiert. Bei Gleichstand teilen sich mehrere einen Platz.
- **Sichtbar** sind nur Spitznamen und diese Zahlen – nie E-Mail-Adressen oder der Lernstand der anderen.
- **Die Punkte (Woche und Gesamt) berechnet die Datenbank** aus den hochgeladenen Runden. Unmögliche Werte zählen nicht
  (im Millionär nur Beträge der Gewinnleiter, in den anderen Modi nur Vielfache von 100 € bis 250.000 € pro Runde;
  mehr als 1.000.000 € in einer Runde lehnt die Datenbank ganz ab). Einen vollständigen Schutz vor Schummeln gibt es
  nicht – das ist auch nicht das Ziel.
- **Streak und „% gemeistert“** schickt die App nach jeder Runde mit. „% gemeistert“ wird nur gezeigt, wenn jemand in
  den letzten vier Wochen aktiv war.
- **Runden von vor dem Beitritt** werden beim Mitmachen hochgeladen und zählen mit, sofern sie aus dieser Woche sind.

**Du (mit E-Mail und Passwort)** machst ganz normal mit: einmal Spitzname und Code eingeben, fertig. Dein Sync über
alle Geräte bleibt, wie er ist. **Austreten** entfernt nur deinen Eintrag; Konto und Lernstand bleiben.

**Freunde (Gastkonto)**

- Das Gastkonto gilt **nur in dieser App auf diesem Gerät**. Ein Wechsel auf ein anderes Gerät ist nicht möglich.
- Auf iPad und iPhone haben Safari und die App auf dem Home-Bildschirm getrennte Speicher. Deshalb erst die App
  installieren, dann darin mitmachen – die App weist in Safari selbst darauf hin.
- Löscht jemand die App oder die Website-Daten, fängt er als neuer Spieler an. Der alte Eintrag fällt aus der
  Wochenliga, sobald er in einer Woche keine Punkte mehr hat.
- **Austreten** löscht das Gastkonto samt Daten auf dem Server; der Spielstand auf dem Gerät bleibt, und man kann
  später wieder mitmachen (dann als neuer Eintrag).
- **Konto löschen** löscht alles, auf dem Server und auf dem Gerät.
- Ein Gastkonto kann sich nicht abmelden (es gibt ja kein Passwort, mit dem man zurückkäme).

Ohne Beitrittscode funktioniert die App für alle weiter wie bisher, nur lokal und ohne Bestenliste.

### Bestenliste einrichten

Du machst das **einmal**, Dauer etwa 10 Minuten. Voraussetzung: Login und Sync sind eingerichtet (siehe oben) und
dein Konto existiert schon.

**Schritt 1: Datenbank erweitern**

1. Die Datei [`supabase/migrations/20261216120000_leaderboard.sql`](supabase/migrations/20261216120000_leaderboard.sql)
   auf GitHub öffnen und oben rechts über dem Code auf **Copy raw file** tippen.
2. In Supabase links **SQL Editor** → **New query** → den Text einfügen → **Run**.
3. Unten erscheint „Success. No rows returned“. Zeigt Supabase vorher eine Warnung (z. B. „destructive operation“),
   mit **Run this query** bestätigen: Die Datei legt nur Neues an. Die `delete`-Befehle darin stecken in Funktionen,
   die später nur den eigenen Eintrag bzw. das eigene Konto löschen, wenn jemand in der App darauf tippt.

Kommt die Meldung `relation "leaderboard_config" already exists`, wurde der Text schon einmal ausgeführt – dann ist
dieser Schritt fertig.

Dabei wird dein Konto als **vertrauenswürdig** eingetragen (Tabelle `trusted_accounts`). Das ist wichtig für
Schritt 3: Konten, die nicht in dieser Tabelle stehen, können nur dann etwas speichern, wenn sie mit dem
Beitrittscode in der Bestenliste sind.

**Schritt 2: Beitrittscode festlegen**

1. Im **SQL Editor** eine neue Abfrage öffnen, das hier einfügen und `DEIN-CODE` durch deinen Code ersetzen:

   ```sql
   insert into public.leaderboard_config (id, join_code)
   values (true, 'DEIN-CODE')
   on conflict (id) do update set join_code = excluded.join_code;
   ```

2. **Run**. Unten steht „Success. No rows returned“.

Der Code muss mindestens 6 Zeichen lang sein; besser sind 8 oder mehr, die man nicht erraten kann (z. B.
`Statik-Kaffee-27`). Groß- und Kleinschreibung spielt beim Eingeben keine Rolle. **Code ändern:** dieselbe Abfrage
mit einem neuen Code noch einmal ausführen. Wer schon mitmacht, bleibt drin; nur neue Spieler brauchen den neuen Code.

**Schritt 3: Gastkonten erlauben**

1. Links **Authentication** → **Sign In / Providers**.
2. Bei „User Signups“:
   - **Allow new users to sign up:** einschalten
   - **Allow anonymous sign-ins:** einschalten
   - **Confirm email:** eingeschaltet lassen
3. **Save changes**.

Warum das sicher ist: Ohne „Allow new users to sign up“ gibt es auch keine Gastkonten, deshalb muss der Schalter
wieder an. Theoretisch könnte sich jetzt jemand mit einer E-Mail-Adresse registrieren. Weil die Adresse aber bestätigt
werden müsste, kann er sich nicht anmelden – und selbst dann könnte er ohne Beitrittscode nichts speichern und die
Bestenliste nicht sehen. Ein CAPTCHA ist nicht eingebaut (Entscheidung: nur Beitrittscode).

Legst du später noch ein weiteres Konto mit E-Mail-Adresse an (Authentication → Users → Add user), trage es danach
im SQL Editor als vertrauenswürdig ein – sonst kann es nur mit dem Beitrittscode etwas speichern:

```sql
insert into public.trusted_accounts (user_id)
select id from auth.users where email = 'neue@adresse.de';
```

**Schritt 4: Selbst mitmachen**

1. Die App auf dem iPad öffnen (angemeldet, über das Symbol auf dem Home-Bildschirm).
2. In der Leiste **Bestenliste** antippen → Spitzname und Beitrittscode eingeben → **Mitmachen**.
3. Du stehst jetzt in der Liste. Spielst du eine Runde, steigen deine Punkte der Woche.

Fehlt **Bestenliste** in der Leiste, fehlen der App die Supabase-Werte (siehe
[Schritt 4 von „Login und Sync einrichten“](#schritt-4-die-beiden-werte-in-vercel-eintragen)). Für die Vorschau eines
Pull Requests müssen die Werte bei Vercel für **alle** Preview-Branches gelten (bei **Environments** → **Preview**
kein einzelner Branch ausgewählt), sonst fehlt die Bestenliste nur in der Vorschau.

### Gesamtwertung einrichten

Die Gesamtwertung (Reiter **Gesamt** in der Bestenliste) braucht eine kleine Erweiterung der Datenbank. Du machst das
**einmal**, Dauer etwa 2 Minuten. Voraussetzung: Die Bestenliste ist eingerichtet (siehe oben). Am besten **vor** dem
Merge des Pull Requests – die bisherige App funktioniert mit der erweiterten Datenbank ganz normal weiter.

1. Die Datei
   [`supabase/migrations/20261216200000_leaderboard_total.sql`](supabase/migrations/20261216200000_leaderboard_total.sql)
   auf GitHub öffnen und oben rechts über dem Code auf **Copy raw file** tippen.
2. In Supabase links **SQL Editor** → **New query** → den Text einfügen → **Run**.
3. Supabase warnt vermutlich vor einer „destructive operation“: mit **Run this query** bestätigen. Die Datei ersetzt
   nur die Funktion, die die Bestenliste ausliest (`drop function` … `create function`); Daten werden dabei weder
   gelöscht noch geändert.
4. Unten erscheint „Success. No rows returned“. Fertig – die Datei darf auch ein zweites Mal ausgeführt werden.

Solange dieser Schritt fehlt, steht im Reiter **Gesamt** „Die Gesamtwertung wird gerade eingerichtet und erscheint hier
bald.“ Alles andere funktioniert trotzdem.

### Wertung nach Fächern einrichten

Die Auswahl **Alle Fächer gemischt** und die einzelnen Fächer in der Wochenliga und der Gesamtwertung brauchen noch
eine Erweiterung der Datenbank. Genauso wie eben: **einmal**, etwa 2 Minuten, am besten **vor** dem Merge.
Voraussetzung: Die Gesamtwertung ist eingerichtet (siehe oben).

1. Die Datei
   [`supabase/migrations/20261221120000_leaderboard_by_subject.sql`](supabase/migrations/20261221120000_leaderboard_by_subject.sql)
   auf GitHub öffnen und oben rechts über dem Code auf **Copy raw file** tippen.
2. In Supabase links **SQL Editor** → **New query** → den Text einfügen → **Run**.
3. Die Warnung vor einer „destructive operation“ mit **Run this query** bestätigen. Auch diese Datei ersetzt nur die
   Funktion, die die Bestenliste ausliest; Daten werden weder gelöscht noch geändert.
4. Unten erscheint „Success. No rows returned“. Fertig – auch diese Datei darf ein zweites Mal ausgeführt werden.

Die Datenbank ordnet dabei alle bisherigen Runden aller Mitspieler ihrem Fach zu (oder „Alle Fächer gemischt“); niemand
verliert Punkte. Solange dieser Schritt fehlt, steht bei einem Fach „Die Wertung nach Fächern wird gerade eingerichtet
und erscheint hier bald.“ „Alle Punkte“ funktioniert trotzdem.

### Freunde einladen

Auf der Seite **Bestenliste** gibt es den Knopf **Freunde einladen**. Er teilt die Adresse der Bestenliste (z. B. per
WhatsApp); den Beitrittscode schickst du selbst dazu. Bequemer ist ein Link, der den Code gleich mitbringt – dann ist
das Feld schon ausgefüllt:

```
https://DEINE-ADRESSE.vercel.app/bestenliste?code=DEIN-CODE
```

Den Link nur an Leute schicken, die mitmachen sollen: Wer ihn hat, kann beitreten. Immer die **Hauptadresse** der
App verwenden, nicht den Link einer Vorschau: Vorschauen sind bei Vercel geschützt und öffnen sich nur für dich.

Text zum Weiterschicken:

> Lern mit mir für die Prüfungen! So machst du mit (dauert 1 Minute, ohne Anmeldung):
> 1. Den Link in Safari öffnen.
> 2. Auf **Teilen** tippen → **Zum Home-Bildschirm** → **Hinzufügen**.
> 3. Die App über das neue Symbol öffnen → **Bestenliste** → Spitzname wählen (bitte nicht dein voller Name), Code
>    eingeben → **Mitmachen**.
>
> Dein Spielstand gilt nur in dieser App auf diesem Gerät.

Am PC (Chrome oder Edge) reicht es, den Link zu öffnen und dort mitzumachen.

### Verwalten und aufräumen

Alles im Supabase-Dashboard:

| Was | Wie |
| --- | --- |
| Spitznamen ändern | **Table Editor** → `leaderboard_members` → Zelle `nickname` anklicken, ändern, speichern. |
| Jemanden aus der Bestenliste nehmen | **Table Editor** → `leaderboard_members` → Zeile auswählen → **Delete**. Ein Gast kann danach nichts mehr speichern, bis er wieder mit Code beitritt. |
| Jemanden ganz löschen | In `leaderboard_members` die `user_id` des Spitznamens kopieren → **Authentication** → **Users** → nach dieser ID suchen (Gastkonten haben keine E-Mail-Adresse) → Nutzer anklicken → **Delete user**. Eintrag und Lernstand werden mitgelöscht. |
| Beitrittscode ändern | Schritt 2 noch einmal. |
| Keine neuen Spieler mehr | Unter **Sign In / Providers** **Allow anonymous sign-ins** ausschalten. Wer schon mitmacht, bleibt drin. |
| Gastkonten ohne Eintrag aufräumen (selten nötig) | Im SQL Editor: `delete from auth.users u where u.is_anonymous and not exists (select 1 from public.leaderboard_members m where m.user_id = u.id);` |

**Datenschutz:** In der App gibt es auf der Seite Bestenliste einen kurzen Hinweis (aufklappbar unter
„Datenschutz“). Gespeichert werden der freiwillige Spitzname und der Lernstand, bei Freunden keine E-Mail-Adresse.
Jeder kann sein Konto samt aller Daten selbst löschen: Freunde auf der Seite Bestenliste, du zusätzlich auf der Seite
**Geräte synchronisieren** (**Konto löschen …**).

**Wenn etwas nicht klappt**

| Meldung in der App | Lösung |
| --- | --- |
| „Die Bestenliste ist auf dem Server noch nicht eingerichtet.“ | Schritt 1 fehlt. |
| „Die Bestenliste ist noch nicht eingerichtet: Es gibt noch keinen Beitrittscode.“ | Schritt 2 fehlt. |
| „Mitmachen ist gerade nicht möglich: Neue Spieler sind auf dem Server noch nicht freigeschaltet.“ | Schritt 3: beide Schalter einschalten und speichern. |
| „Der Beitrittscode stimmt nicht.“ | Tippfehler? Groß- und Kleinschreibung ist egal. Oder der Code wurde geändert. |
| „Zu viele Versuche …“ beim Mitmachen | Supabase erlaubt pro Stunde nur eine begrenzte Zahl neuer Gastkonten pro Internetanschluss (z. B. alle im selben Uni-WLAN). Etwas später noch einmal versuchen oder kurz das mobile Netz nehmen. Die Grenze lässt sich unter **Authentication** → **Rate Limits** erhöhen. |
| Bei dir: Sync-Fehler „… Du bist nicht (mehr) in der Bestenliste …“ | Dein Konto steht nicht in `trusted_accounts` (z. B. weil es nach Schritt 1 angelegt wurde). Mit der Abfrage aus Schritt 3 eintragen. |
| Bei einem Freund: derselbe Sync-Fehler | Er wurde aus der Bestenliste genommen. Auf der Seite Bestenliste wieder mitmachen. |

---

## Wo der Lernstand gespeichert wird

Die App speichert alles zuerst **im Browser des Geräts** (IndexedDB): Spielergebnisse, den Karteikasten (Fach,
Fälligkeit und Statistik jeder Frage), die Einstellungen und die erreichten Abzeichen. Deshalb funktioniert sie auch
offline. Kontostand, Streak und Rekorde werden aus den Spielergebnissen berechnet. Für Phase 4 musst du in Supabase
nichts ändern: Die Einstellungen liegen in `user_stats.settings`, Abzeichen als eigene Zeilen in `game_results`.

Bist du angemeldet, liegt eine Kopie davon in deinem Supabase-Konto, und alle Geräte gleichen sich darüber ab
(siehe [So funktioniert der Sync](#so-funktioniert-der-sync)). Ohne Anmeldung hat jedes Gerät seinen eigenen Stand.

Gut zu wissen: Safari kann gespeicherte Website-Daten löschen, wenn du die Seite mehrere Wochen nicht öffnest. Mit
Anmeldung ist das kein Problem – einfach wieder anmelden, und der Lernstand ist zurück.

Freunde mit Gastkonto (Bestenliste) haben ebenfalls eine Kopie auf dem Server, kommen aber nur auf diesem einen Gerät
an sie heran. Die Bestenliste selbst liest nie den Lernstand, sondern nur Spitznamen und Punkte (siehe
[Bestenliste mit Freunden](#bestenliste-mit-freunden)).

Die Fragen selbst liegen als Dateien im Repository. Die App lädt sie bei jedem Start frisch und hält eine Kopie für
den Offline-Modus bereit.

---

## Projektstruktur

```
public/data/                 Fächer, Fragen und Bilder (siehe „Fragen hinzufügen“)
public/icons/                App-Icon (Vorlage app-icon.svg und daraus erzeugte PNG-Dateien)
scripts/validate-questions.ts  Prüfskript für die Fragendateien
scripts/migrations.test.ts   Tests der Datenbank-Dateien (laufen mit PGlite, einem Postgres im Test)
src/
  lib/                       Kernlogik ohne Oberfläche (mit Tests *.test.ts)
    schema.ts                  Fragenformat (zod)
    validate.ts                Prüfung der Dateien, verständliche Fehlermeldungen
    leitner.ts                 Karteikasten: Fächer, Fälligkeit, Lerntag, Fortschritt
    learn.ts                   Lernmodus: welche Fragen heute drankommen
    millionaire.ts             Gewinnleiter, Sicherheitsstufen, Fragenauswahl
    exam.ts                    Prüfungssimulation: Fragenauswahl, Zeit, Notenschlüssel
    survival.ts                Survival: Schwierigkeit und nächste Frage
    weakness.ts                Schwächen-Training: Auswahl nach Fach und Fehlerquote
    motivation.ts              Streak, Ziele fürs Konto, Prüfungs-Countdown
    badges.ts                  Abzeichen
    settings.ts                Einstellungen mit Standardwerten
    jokers.ts                  50:50, Publikum, Schätzbereich
    numbers.ts                 Zahleneingabe, Toleranz, deutsche Zahlenformate
    math.ts                    Formeln (KaTeX)
    sound.ts                   Optionale Töne (Web Audio, ohne Audiodateien)
    confetti.ts                Konfetti für große Momente
    install.ts                 Installiert? Wie installieren (iPad/iPhone, PC)?
    leaderboard.ts             Bestenliste: Spitzname, Ranglisten, Streak und „% gemeistert“ zum Veröffentlichen
    subjectTheme.ts            Farbe pro Fach (mit Ersatzfarbe für neue Fächer)
  db/                        Lokaler Speicher (Dexie/IndexedDB)
  sync/                      Login und Sync mit Supabase (Abgleich mit Tests, Anmeldung, Status), Bestenliste
  data/                      Laden der Fragendateien, Hooks für den Lernstand
  components/                Wiederverwendbare Bausteine (Leiste, Zeichnungen der Fächer, Formeltext, Bild, Dialog …)
  pages/                     Seiten: Start, Fach, Fragen-Check, Millionär, Lernmodus, Prüfung, Survival,
                             Schwächen-Training, Einstellungen, Abzeichen, Sync, Bestenliste
supabase/migrations/         Datenbank-Tabellen und Sicherheitsregeln (SQL, siehe „Login und Sync einrichten“
                             und „Bestenliste einrichten“)
.github/workflows/           GitHub Action, die Supabase wach hält
.env.example                 Vorlage für die Umgebungsvariablen (echte Werte nur in .env.local bzw. bei Vercel)
vercel.json                  Weiterleitung der App-Seiten auf die App (für Vercel); fehlende Dateien → 404
```

Technik: Vite, React, TypeScript, Tailwind CSS, KaTeX, Dexie, Supabase, zod, Vitest, vite-plugin-pwa (Workbox).
