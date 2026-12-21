# CLAUDE.md – Lernapp „Wer wird Ingenieur?“

Diese Datei ist die vollständige Spezifikation des Projekts. Lies sie zu Beginn jeder Sitzung.

## 1. Projektziel

Eine persönliche Lern-Web-App im Stil von „Wer wird Millionär?“ für Lucas Prüfungen im Maschinenbaustudium (Hochschule Landshut). Ziel: spielerisch lernen. Falsch beantwortete Fragen kommen nach einem Karteikasten-System (Leitner) wieder, bis der gesamte Stoff eines Fachs sitzt.

- Hauptgerät: **iPad** (Safari, auch als Web-App auf dem Homescreen). Außerdem iPhone und PC.
- Der Lernstand ist auf allen Geräten **synchron** (ab Phase 3).
- Vorerst nur ein Nutzer (Luca). Ab Phase 6 können Freunde über die Bestenliste mitmachen. Die Architektur lässt weitere Nutzer ohne Umbau zu.

## 2. Arbeitsweise für Claude Code

- Arbeite **Phase für Phase** (siehe Abschnitt 11). Beginne eine Phase nur, wenn Luca sie anstößt. Ziehe nichts aus späteren Phasen vor.
- Jede Phase auf einem eigenen Branch, am Ende ein Pull Request mit kurzer Beschreibung: Was ist neu, und was soll Luca auf dem iPad testen?
- **Bei Unklarheiten vorher fragen**, statt zu raten.
- Oberfläche komplett auf **Deutsch**. Code-Bezeichner und Commits auf Englisch.
- Keine Secrets committen. Schlüssel nur über Umgebungsvariablen (`.env.local`, in `.gitignore`; `.env.example` mit Platzhaltern pflegen).
- README nach jeder Phase aktualisieren (Setup, Befehle, wie man Fragen hinzufügt).
- Luca ist Einsteiger bei Git und Web-Entwicklung: Wenn er etwas selbst tun muss (z. B. Vercel- oder Supabase-Konto, Umgebungsvariablen), erkläre es Schritt für Schritt.

## 3. Tech-Stack

- **Vite + React + TypeScript**
- **Tailwind CSS**
- **KaTeX** für Formeln in Fragen, Antworten, Hinweisen und Erklärungen (`$...$` inline, `$$...$$` abgesetzt)
- **Dexie (IndexedDB)** für den lokalen Lernstand (offline-first)
- **Supabase** (ab Phase 3): Login und Postgres-Datenbank für den Sync
- **vite-plugin-pwa**: installierbar auf dem Homescreen, offline nutzbar
- **Vitest** für Tests der Kernlogik, **zod** für die Validierung der Fragendateien
- **Hosting: Vercel** (Hobby-Plan). Automatisches Deployment von `main`, Vorschau-Deployment für jeden Branch, damit Luca Änderungen vor dem Merge auf dem iPad testen kann.

## 4. Fächer

Fächer sind **datengetrieben**: Ein neues Fach entsteht durch einen Eintrag in `subjects.json` und eine neue Fragendatei, ohne Codeänderung.

| id | Name | Prüfung |
|---|---|---|
| `chemie` | Chemie | dieses Semester |
| `werkstofftechnik` | Werkstofftechnik | dieses Semester |
| `konstruktion` | DG/Konstruktion I | dieses Semester |
| `statik` | Statik | dieses Semester |
| `bwl` | BWL im Ingenieurwesen | dieses Semester |
| `mathe` | Ingenieurmathematik | erst im 2. Semester |

Für Phase 1 zusätzlich ein Fach `demo` mit Beispielfragen (siehe 5.4).

`public/data/subjects.json`:

```json
[
  { "id": "statik", "name": "Statik", "examThisTerm": true, "examDate": null }
]
```

`examDate` ist optional (ISO-Datum). Luca kann Prüfungstermine zusätzlich in den Einstellungen der App eintragen; der Wert aus der App hat Vorrang.

## 5. Fragen

### 5.1 Ablage

```
public/data/subjects.json
public/data/questions/<subjectId>.json
public/data/images/<subjectId>/<datei>
```

Die Fragen werden **nicht von Claude Code erstellt** (außer den Demo-Fragen). Luca erzeugt sie im Claude-Chat aus seinen Unterlagen und legt die fertigen JSON-Dateien ins Repo. Die App lädt sie zur Laufzeit.

Ausnahme (Entscheidung von Luca, Dezember 2026): Auf Lucas Wunsch erstellt Claude Code die Fragen eines Fachs aus seinen Unterlagen (Skript, Formelsammlung, Übungen). Die Unterlagen selbst kommen nicht ins Repo, nur die fertigen Fragen in eigenen Worten; `source` verweist auf Abschnitt und Seite im Skript.

### 5.2 Format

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

Regeln:

- `id`: eindeutig und **stabil**. Der Lernstand hängt an der ID. IDs werden nie geändert oder wiederverwendet. Muster `<subjectId>-<nnn>`.
- `type`: `"mc"` (Multiple Choice, genau 4 Antworten, `correct` = Index 0–3) oder `"numeric"` (Rechenaufgabe mit Zahleneingabe).
- `difficulty`: 1 (leicht) bis 5 (schwer).
- `tolerance` (nur numeric): relative Toleranz, Standard `0.01` (±1 %). Ist `solution` 0, gilt die absolute Toleranz 0,001.
- `hint`: Pflichtfeld (wird vom Telefonjoker genutzt).
- `image`: Pfad relativ zu `public/data/images/` oder `null`.
- `source`: optional, damit Luca Fragen gegen das Skript prüfen kann. Wird in der Erklärung klein angezeigt.

### 5.3 Darstellung und Bewertung

- Multiple-Choice-Antworten werden bei jeder Anzeige **zufällig gemischt**.
- Zahleneingabe: Komma und Punkt als Dezimaltrennzeichen akzeptieren, Einheit neben dem Eingabefeld anzeigen, Zifferntastatur auf iPad und iPhone (`inputmode="decimal"`).
- Richtig, wenn `|Eingabe − solution| ≤ tolerance · |solution|`.
- Nach jeder Antwort (außer in der Prüfungssimulation): richtige Lösung und Erklärung anzeigen.

### 5.4 Validierung und Demo-Daten

- zod-Schema für das Format. `npm run validate-questions` prüft alle Dateien (Schema, doppelte IDs, Bildpfade, Verteilung der Schwierigkeitsgrade) und gibt verständliche Fehlermeldungen aus.
- In der App: Fehlerhafte Fragen werden übersprungen und auf einer Seite „Fragen-Check“ aufgelistet, statt die App abstürzen zu lassen.
- Phase 1: Lege ein Fach `demo` mit ca. 40 einfachen Technik-Fragen an (beide Typen, alle Schwierigkeitsgrade), damit alle Modi testbar sind.
- Entscheidung von Luca, Dezember 2026: Das Fach `demo` ist entfernt, weil die echten Fächer genug Fragen haben.

## 6. Karteikasten (Leitner-System)

- 5 Fächer mit diesen Abständen bis zur nächsten Wiederholung:

| Fach | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Abstand | 1 Tag | 2 Tage | 4 Tage | 8 Tage | 15 Tage |

- Neue Fragen sind „neu“ und noch in keinem Fach.
- **Richtig:** ein Fach weiter (maximal Fach 5). Nächste Fälligkeit = heute + Abstand des neuen Fachs.
- **Falsch:** zurück in Fach 1, fällig morgen.
- **Richtig mit Joker:** Fach und Fälligkeit bleiben unverändert.
- Eine Frage gilt als **gemeistert**, wenn sie in Fach 5 liegt.
- **Alle Modi** aktualisieren den Karteikasten.
- Ein Lerntag endet um 4:00 Uhr nachts (Ortszeit), damit spätes Lernen noch zum Vortag zählt.
- Fortschritt pro Fach: „X von Y gemeistert“ plus Fortschrittsbalken (gewichtet nach Fach: neu = 0, Fach 1 = 1 … Fach 5 = 5, geteilt durch 5 · Anzahl Fragen).

## 7. Spielablauf und Modi

Startseite → Fach wählen → optional Kapitel filtern → Modus wählen → spielen. Am Ende jeder Runde eine Zusammenfassung mit den falsch beantworteten Fragen und ihren Erklärungen.

### 7.1 Millionär

- 15 Fragen mit steigender Schwierigkeit:
  - Stufen 1–3: difficulty 1
  - Stufen 4–6: difficulty 2
  - Stufen 7–9: difficulty 3
  - Stufen 10–12: difficulty 4
  - Stufen 13–15: difficulty 5
- Fehlen Fragen eines Grades, nimm den nächstgelegenen Grad. Bevorzuge Fragen, die länger nicht gestellt wurden.
- Gewinnleiter (€): 50 · 100 · 200 · 300 · **500** · 1.000 · 2.000 · 4.000 · 8.000 · **16.000** · 32.000 · 64.000 · 125.000 · 500.000 · 1.000.000. Sicherheitsstufen bei 500 und 16.000 €.
- Joker, jeweils einmal pro Spiel:
  - **50:50:** entfernt zwei falsche Antworten. Bei Rechenaufgaben ausgegraut, bleibt aber für spätere Fragen verfügbar.
  - **Publikum:** simulierte Abstimmung als Balkendiagramm. Die richtige Antwort bekommt den größten Anteil, mit steigender Schwierigkeit weniger deutlich. Bei Rechenaufgaben nennt das Publikum einen Schätzbereich, der die Lösung enthält.
  - **Telefon:** zeigt den `hint` der Frage.
- Aussteigen ist jederzeit möglich, der aktuelle Gewinn bleibt.
- Falsche Antwort: Spiel endet, Gewinn fällt auf die letzte Sicherheitsstufe. Richtige Lösung und Erklärung anzeigen.
- Spannungsmoment: Antwort einloggen → Feld wird orange → nach ca. 1,5 s grün oder rot.
- Der Gewinn wird dem Konto gutgeschrieben (Abschnitt 8).
- Entscheidung von Luca, Dezember 2026: Zusätzlich gibt es den Millionär mit Fragen **aus allen Fächern** (Startseite, Route `/millionaer`). Die Fächer kommen gleichmäßig dran (bei 5 Fächern je 3 Fragen), über jeder Frage steht ihr Fach. Jede Antwort zählt für den Karteikasten ihres Fachs; das Ergebnis wird mit `subject_id = 'alle'` gespeichert. Der Millionär pro Fach bleibt.

### 7.2 Lernmodus (Karteikarten)

- Nur fällige Fragen des Fachs, plus neue Fragen bis zu einem Tageslimit (Standard 15 pro Fach, in den Einstellungen änderbar).
- Sofortiges Feedback mit Erklärung, kein Zeitdruck.
- Falsch beantwortete Fragen kommen am Ende der Sitzung noch einmal (ohne zusätzliche Wirkung auf den Karteikasten).

### 7.3 Prüfungssimulation

- 10, 20 oder 30 Fragen, gemischte Schwierigkeit, mit Zeitlimit (Standard 2 Minuten pro Frage, einstellbar).
- Kein Feedback während der Prüfung. Am Ende: Prozent, Note und Durchsicht aller Fragen.
- Notenschlüssel (konfigurierbar): ≥95 % 1,0 · ≥90 % 1,3 · ≥85 % 1,7 · ≥80 % 2,0 · ≥75 % 2,3 · ≥70 % 2,7 · ≥65 % 3,0 · ≥60 % 3,3 · ≥55 % 3,7 · ≥50 % 4,0 · darunter 5,0.

### 7.4 Survival

- Zufällige Fragen mit langsam steigender Schwierigkeit, bis zum ersten Fehler.
- Highscore pro Fach.

### 7.5 Schwächen-Training

- 10–20 Fragen aus Fach 1–2 und mit der höchsten Fehlerquote.

## 8. Punkte und Motivation

- **Konto:** Summe aller Millionär-Gewinne plus Punkte aus den anderen Modi (pro richtiger Antwort difficulty × 100 €). Startseite zeigt den „Weg zur Million“ als Fortschrittsbalken. Nach der ersten Million gibt es ein neues Ziel (2 Mio., 5 Mio. …).
- **Streak:** Lerntage am Stück (mindestens 10 beantwortete Fragen pro Tag).
- **Abzeichen**, z. B. erste Million, 7-Tage-Streak, Fach zu 50 % / 100 % gemeistert, 100 / 1.000 beantwortete Fragen, fehlerfreie Prüfungssimulation.
- **Startseite (Dashboard):** pro Fach Fortschrittsbalken, Anzahl heute fälliger Fragen und Countdown bis zur Prüfung, dazu Konto und Streak.

### 8.1 Bestenliste (ab Phase 6)

Freunde (z. B. aus dem Semester) lernen mit derselben App und spornen sich gegenseitig an.

- **Freiwillig und nur mit Spitznamen:** Wer mitmachen will, wählt einen Spitznamen. In der Bestenliste stehen nur Spitzname und Punkte, nie E-Mail-Adresse oder Lernstand der anderen. Den Spitznamen ändern und aus der Bestenliste austreten geht jederzeit.
- **Wochenliga** als Hauptwertung: Punkte der laufenden Woche, gezählt wie beim Konto. Neustart jeden Montag um 4:00 Uhr deutscher Zeit (passend zum Lerntag). Dazu Ansichten für Streak und „% gemeistert“ pro Fach.
- Entscheidung von Luca, Dezember 2026: Zusätzlich gibt es eine **Gesamtwertung**, die nie neu beginnt, damit es am Ende einen Gesamtsieger gibt. Sie zählt ab dem Beitritt, genauer ab Montag 4:00 Uhr der Beitrittswoche, damit die Punkte aus der Wochenliga erhalten bleiben.
- Entscheidung von Luca, Dezember 2026: Wochenliga und Gesamtwertung gibt es zusätzlich **pro Fach** und für den **Millionär mit allen Fächern** (`subject_id = 'alle'`), damit man sieht, wer in einem Fach am besten ist. Ein Fach zählt die Punkte aus allen Modi dieses Fachs; die Runden mit allen Fächern zählen nur dort. Die Zuordnung ergibt sich aus der `subject_id` jeder Runde, gilt also auch für alle bisherigen Punkte.
- Eigene Seite „Bestenliste“, erreichbar von der Startseite. Der eigene Eintrag ist hervorgehoben.
- **Mitmachen ohne Anmeldung (entschieden):** Freunde bekommen im Hintergrund ein anonymes Supabase-Konto (Anonymous Sign-In). Sie sehen keinen Login, keine E-Mail und kein Passwort, sondern geben einmal Spitzname und Beitrittscode ein. Danach erscheinen sie automatisch in der Bestenliste.
- **Ein Gerät pro Freund:** Konto und Lernstand gelten nur in diesem Browser. Kein Wechsel auf andere Geräte; löscht Safari die Website-Daten, fangen sie als neuer Spieler an. Der alte Eintrag fällt aus der Wochenliga, sobald er in einer Woche keine Punkte mehr hat.
- Ohne Beitrittscode funktioniert die App für alle weiter wie bisher, nur lokal und ohne Bestenliste.
- **Beitrittscode:** Nur wer den Code kennt, erscheint in der Bestenliste. Die Datenbank prüft den Code, nicht die App. Luca legt den Code in Supabase fest und kann ihn ändern.
- Luca bleibt mit seinem normalen Konto (E-Mail und Passwort, Sync über alle seine Geräte) angemeldet und steht ganz normal in der Bestenliste.
- **Keine zusätzlichen Kosten und kein E-Mail-Versand an andere:** keine eigene Domain, kein Passwort-Login, keine Konten, die Luca von Hand anlegt.

## 9. Design: modern und clean

- Ruhige Oberfläche mit Karten, viel Weißraum und einer Akzentfarbe.
- Entscheidung von Luca, Dezember 2026: Die Oberfläche ist an den Stil des Apple TV angelehnt (Variante B des Design-Entwurfs) und **immer dunkel**, unabhängig von der Systemeinstellung; einen hellen Modus gibt es nicht. Große Titelbilder, Reihen aus Kacheln zum Wischen und eine Leiste aus Glas mit Übersicht, Bestenliste, Abzeichen und Einstellungen (iPad und PC oben, iPhone unten). Jedes Fach hat eine eigene Farbe und eine eigene Strichzeichnung; ein neues Fach bekommt automatisch eine Ersatzfarbe und eine allgemeine Zeichnung, damit Abschnitt 4 (keine Codeänderung) gilt. Apple ist nur Vorbild: keine Apple-Logos, -Icons oder -Grafiken. Der Millionär-Modus behält seine Show-Optik unverändert.
- Die **Show-Optik nur im Millionär-Modus:** dunkler Hintergrund, Antwortfelder in Rautenform, Gewinnleiter (iPad quer: rechts daneben; Hochformat und iPhone: einklappbar), dezente Animationen.
- Touch-optimiert: große Antwortflächen (mindestens 48 px hoch), iPad im Hoch- und Querformat als Hauptziel, Safe Areas beachten.
- Name und Optik sind nur an die TV-Sendung angelehnt: keine Original-Logos, -Grafiken, -Musik oder -Sounds verwenden. Eigene, dezente Sounds sind optional und standardmäßig aus.

## 10. Daten, Sync und Sicherheit

### 10.1 Lokal (ab Phase 1)

Der Lernstand liegt in IndexedDB (Dexie). Die App funktioniert vollständig offline.

### 10.2 Sync (ab Phase 3)

- **Login mit E-Mail-Adresse und Passwort** (Entscheidung von Luca, Dezember 2026). Es werden keine E-Mails verschickt; die E-Mail-Adresse ist nur der Benutzername. Gründe: Ein Magic Link öffnet auf dem iPad Safari statt der installierten Homescreen-App, und der Login käme dort nicht an. Ein Einmalcode per Mail bräuchte bei neuen kostenlosen Supabase-Projekten einen eigenen Mailversand (z. B. Resend), weil sich die E-Mail-Vorlagen sonst nicht ändern lassen. Luca legt sein Konto im Supabase-Dashboard an („Auto Confirm User“), danach sind Registrierungen gesperrt. Die Sitzung bleibt dauerhaft angemeldet.
- Tabellen (Vorschlag):
  - `card_progress`: user_id, question_id, subject_id, box, due_date, correct_count, wrong_count, last_answered_at, updated_at
  - `game_results`: id, user_id, mode, subject_id, score, details (jsonb), created_at
  - `user_stats`: user_id, konto, streak, last_active_date, highscores (jsonb), badges (jsonb), settings (jsonb), updated_at
- Sync beim App-Start, nach jeder Runde und wenn das Gerät wieder online ist. Konflikte pro Zeile: neuester `updated_at` gewinnt.
- Beim ersten Login wird der bisher lokal gespeicherte Lernstand ins Konto übernommen.
- Migrationen als SQL-Dateien unter `supabase/migrations/`.
- Fragen bleiben statische Dateien im Repo. In der Datenbank liegt nur der Lernstand.

### 10.3 Sicherheit

- Supabase-Projekt in der Region **EU (Frankfurt)**.
- **Row Level Security** auf allen Tabellen: Jeder Nutzer liest und schreibt nur Zeilen mit `user_id = auth.uid()`.
- Im Frontend nur der öffentliche Anon-Key (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), **niemals** der Service-Role-Key.
- Gespeichert werden nur die E-Mail-Adresse und der Lernstand (ab Phase 6 zusätzlich der freiwillige Spitzname; von Freunden nur Spitzname und Lernstand, keine E-Mail-Adresse), keine weiteren persönlichen Daten.
- Sobald Luca sein Konto angelegt hat, sind in Supabase neue Registrierungen deaktiviert (in Phase 6 wieder öffnen, siehe 10.5).

### 10.4 Pausieren verhindern

Supabase pausiert kostenlose Projekte nach einer Woche ohne Datenbankaktivität. Lege eine GitHub Action an, die alle 3 Tage eine leichte Anfrage an eine eigene `ping()`-Funktion schickt. Die Zugangsdaten liegen als GitHub-Secrets; erkläre Luca, wie er sie einträgt.

### 10.5 Bestenliste (ab Phase 6)

- Row Level Security auf den Lernstand-Tabellen bleibt unverändert. Die Bestenliste liest nur über eine eigene Tabelle bzw. Datenbankfunktion, die ausschließlich Spitzname und Punkte liefert.
- Anonyme Konten gibt es nur, solange in Supabase neue Registrierungen erlaubt sind (der Schalter „Allow new users to sign up“ sperrt auch anonyme Konten). Für Phase 6 werden Registrierungen deshalb wieder geöffnet. Den Schutz übernimmt der Beitrittscode, optional zusätzlich ein kostenloses CAPTCHA (z. B. Cloudflare Turnstile) gegen Bots.
- Plausibilitätsprüfung in der Datenbank: Unmögliche Punktzahlen werden abgelehnt (z. B. mehr als 1.000.000 € in einer Millionär-Runde). Vollständiger Schutz vor Schummeln ist nicht das Ziel.
- Luca kann Einträge und Spitznamen in Supabase löschen.
- Kurzer Datenschutzhinweis in der App. Jeder kann sein Konto samt aller Daten selbst löschen.

## 11. Phasen

**Phase 1 – Grundgerüst und Millionär**

- Projekt-Setup (Vite, React, TS, Tailwind, Vitest), README
- Fragenformat, zod-Schema, `validate-questions`, Fragen-Check-Seite, Demo-Fach
- Startseite mit Fachauswahl und Kapitelfilter
- Millionär-Modus komplett (alle Joker, Gewinnleiter, Aussteigen, Zusammenfassung), MC und Rechenaufgaben
- Lokaler Speicher (Dexie) für Konto und Spielergebnisse
- Anleitung für Luca: Repo bei Vercel importieren

**Phase 2 – Karteikasten und Lernmodus**

- Leitner-System (Abschnitt 6) inkl. Tests
- Lernmodus, Fortschrittsbalken pro Fach, fällige Fragen auf der Startseite
- Millionär-Modus aktualisiert den Karteikasten

**Phase 3 – Login und Sync**

- Supabase: Login mit E-Mail und Passwort, Tabellen, RLS, Sync, Übernahme des lokalen Lernstands
- Keep-alive-Action
- Anleitung für Luca: Supabase-Projekt anlegen, Konto anlegen, Registrierungen deaktivieren, Umgebungsvariablen in Vercel setzen

**Phase 4 – Weitere Modi und Motivation**

- Prüfungssimulation, Survival, Schwächen-Training
- Konto mit Zielen, Streak, Abzeichen, Prüfungs-Countdown, Einstellungen

**Phase 5 – Feinschliff**

- PWA (Homescreen-Icon, offline), Animationen, optionale Sounds
- Optional: Editor in der App für eigene Fragen (gespeichert in Supabase)

**Phase 6 – Bestenliste mit Freunden**

- Setzt Phase 4 voraus (Punkte aus allen Modi, Streak).
- Bestenliste nach Abschnitt 8.1 und 10.5: Spitzname, Wochenliga, Streak, „% gemeistert“ pro Fach
- Mitmachen ohne Anmeldung: anonymes Konto im Hintergrund, nur Spitzname und Beitrittscode, ein Gerät pro Freund, kein E-Mail-Versand, keine Kosten
- Plausibilitätsprüfung der Punkte, Datenschutzhinweis, Konto löschen
- Anleitung für Luca: anonyme Anmeldung aktivieren, Registrierungen wieder öffnen, Beitrittscode festlegen, Link an Freunde schicken

## 12. Fertig heißt (für jede Phase)

- `npm run build`, `npm test` und `npm run validate-questions` laufen ohne Fehler.
- Getestet in iPad-Größe (Hoch- und Querformat), iPhone-Größe und Desktop.
- README ist aktuell, der Pull Request beschreibt, was Luca testen soll.

## 13. Bewusst nicht enthalten (vorerst)

- Kein Mehrspieler-Modus (live gegeneinander spielen) und keine Teilen-Funktion für einzelne Ergebnisse. Freunde machen nur über die Bestenliste (Phase 6) mit.
- Keine Fragengenerierung per KI innerhalb der App
