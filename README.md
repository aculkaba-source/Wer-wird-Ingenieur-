# Wer wird Ingenieur?

Persönliche Lern-App im Stil einer Quiz-Show für das Maschinenbaustudium (Hochschule Landshut).
Läuft im Browser – gedacht vor allem für das iPad, funktioniert aber auch auf iPhone und PC.

**Stand: Phase 3** – Millionär-Modus, Karteikasten, Lernmodus sowie Login und Sync zwischen deinen Geräten.
Die vollständige Planung steht in [`CLAUDE.md`](CLAUDE.md).

| Phase | Inhalt | Status |
| --- | --- | --- |
| 1 | Grundgerüst, Fragenformat, Fragen-Check, Millionär-Modus, lokaler Speicher | ✅ |
| 2 | Karteikasten (Leitner) und Lernmodus | ✅ |
| 3 | Login per E-Mail-Code und Sync zwischen Geräten | ✅ |
| 4 | Prüfungssimulation, Survival, Schwächen-Training, Streak, Abzeichen | offen |
| 5 | Installierbare Web-App (offline), Animationen, Sounds | offen |
| 6 | Bestenliste mit Freunden | offen |

---

## Inhalt

1. [Was die App kann](#was-die-app-kann)
   - [So funktioniert der Karteikasten](#so-funktioniert-der-karteikasten)
2. [Auf dem eigenen PC starten](#auf-dem-eigenen-pc-starten)
3. [Befehle](#befehle)
4. [Fragen hinzufügen](#fragen-hinzufügen)
5. [Online stellen mit Vercel](#online-stellen-mit-vercel)
6. [Login und Sync einrichten](#login-und-sync-einrichten)
   - [So funktioniert der Sync](#so-funktioniert-der-sync)
   - [Wenn etwas nicht klappt](#wenn-etwas-nicht-klappt)
7. [Wo der Lernstand gespeichert wird](#wo-der-lernstand-gespeichert-wird)
8. [Projektstruktur](#projektstruktur)

---

## Was die App kann

- **Startseite** mit allen Fächern, dem Kontostand und den letzten Runden. Pro Fach: Fortschrittsbalken,
  „X von Y gemeistert“ und wie viele Fragen heute fällig sind.
- **Fachseite** mit Fortschritt (Fragen pro Fach im Karteikasten), Kapitelfilter (mehrere Kapitel wählbar) und Modusauswahl.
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
- **Lernmodus** (Karteikarten)
  - Fragt alle heute fälligen Fragen des Fachs ab, dazu neue Fragen bis zum Tageslimit (15 pro Fach und Tag; einstellbar
    ab Phase 4). Neue Fragen kommen in der Reihenfolge der Fragendatei, fällige Fragen gemischt.
  - Multiple Choice: Antippen wertet sofort aus. Rechenaufgaben: Zahl eingeben → „Prüfen“.
  - Nach jeder Antwort: richtig/falsch, die Lösung, die Erklärung und wohin die Frage im Karteikasten wandert.
  - Falsch beantwortete Fragen kommen am Ende noch einmal (zählt nicht mehr für den Karteikasten).
  - „Beenden“ ist jederzeit möglich – jede Antwort wird sofort gespeichert.
  - Pro richtiger Antwort gibt es Schwierigkeit × 100 € aufs Konto.
- **Rechenaufgaben**: Komma und Punkt werden akzeptiert, die Einheit steht neben dem Feld, auf iPad/iPhone erscheint die
  Zifferntastatur. Die **±-Taste** wechselt das Vorzeichen (die iPhone-Zifferntastatur hat kein Minus).
- **Formeln** in Fragen, Antworten, Tipps und Erklärungen (KaTeX), auch chemische Formeln mit `\ce{…}`.
- **Login und Sync** (Knopf oben rechts auf der Startseite): Anmeldung mit einem Code per E-Mail, danach ist der
  Lernstand auf iPad, iPhone und PC gleich. Ohne Anmeldung funktioniert alles wie bisher, nur eben pro Gerät.
  Einrichtung: siehe [Login und Sync einrichten](#login-und-sync-einrichten).
- **Fragen-Check** (Link unten auf der Startseite): zeigt fehlerhafte Fragen, statt die App abstürzen zu lassen.
- **Hell- und Dunkelmodus** folgen der Systemeinstellung; die Show-Optik gibt es nur im Millionär-Modus.
- Am PC: Tasten **A–D** (oder 1–4) wählen eine Antwort, **Enter** loggt ein bzw. geht weiter.

Für Tests gibt es das **Demo-Fach** mit 40 Fragen in 5 Kapiteln (beide Fragetypen, alle Schwierigkeitsgrade).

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
- Das Tageslimit für neue Fragen zählt nur Fragen, die der Lernmodus neu einführt. Neue Fragen, die du im Millionär
  beantwortest, kommen ohne Limit in den Karteikasten.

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
`"image": "statik/balken1.png"` eintragen. Skizzen mit weißem Hintergrund sehen auch im Dunkelmodus gut aus.

### Fragen prüfen

- **Am PC:** `npm run validate-questions` prüft alle Dateien (Aufbau, doppelte IDs, Bildpfade, Formeln, Verteilung der
  Schwierigkeitsgrade) und erklärt jeden Fehler mit Fragenummer.
- **In der App:** Seite **Fragen-Check** (Link unten auf der Startseite). Fehlerhafte Fragen werden im Spiel übersprungen
  und dort aufgelistet. Die App stürzt also nicht ab, wenn eine Frage kaputt ist.

Für ein volles Millionär-Spiel braucht ein Fach mindestens 15 Fragen, ideal sind mindestens 3 pro Schwierigkeitsgrad.

### Ein neues Fach anlegen

1. In `public/data/subjects.json` einen Eintrag ergänzen:
   ```json
   { "id": "thermodynamik", "name": "Thermodynamik", "examThisTerm": false, "examDate": null }
   ```
   `id`: nur Kleinbuchstaben, Ziffern und Bindestriche. `examDate` ist optional, z. B. `"2027-02-10"`.
2. Die Datei `public/data/questions/thermodynamik.json` anlegen (Aufbau wie oben, `"subject": "thermodynamik"`).

Mehr ist nicht nötig – der Code muss nicht geändert werden.
**Demo-Fach entfernen:** den Eintrag `demo` aus `subjects.json` löschen.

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
9. Die Adresse auf dem iPad in Safari öffnen. Tipp: Über **Teilen → Zum Home-Bildschirm** bekommst du schon jetzt ein
   Symbol. Als richtige, offline-fähige App mit eigenem Icon lässt sie sich ab Phase 5 installieren.

### Vorschau eines Pull Requests auf dem iPad öffnen

Sobald Vercel verbunden ist, schreibt es in jeden Pull Request auf GitHub einen Kommentar mit einem **Preview**-Link.
Diesen Link auf dem iPad öffnen. Wenn alles passt, den Pull Request auf GitHub mit **Merge pull request** übernehmen –
dann wird die Hauptadresse automatisch aktualisiert.

## Login und Sync einrichten

Damit iPad, iPhone und PC denselben Lernstand haben, braucht die App ein kostenloses **Supabase**-Projekt (Datenbank und
Login). Ohne diese Einrichtung läuft die App ganz normal weiter, nur ohne Sync. Du machst das **einmal**, Dauer etwa
30 Minuten.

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
   - Alles andere so lassen → **Create new project**. Das Einrichten dauert ein paar Minuten.

### Schritt 2: Tabellen anlegen

1. Die Datei [`supabase/migrations/20261215120000_learning_state.sql`](supabase/migrations/20261215120000_learning_state.sql)
   auf GitHub öffnen und oben rechts über dem Code auf **Copy raw file** tippen (Symbol mit zwei Rechtecken).
2. In Supabase links **SQL Editor** öffnen → **New query** (bzw. „+“) → den Text einfügen → **Run**.
3. Unten erscheint „Success. No rows returned“. Unter **Table Editor** gibt es jetzt `card_progress`, `game_results` und
   `user_stats`.

Das ist nur einmal nötig. Die Tabellen sind so eingestellt (Row Level Security), dass jeder Nutzer nur seine eigenen
Zeilen lesen und schreiben kann.

### Schritt 3: E-Mail-Versand für den Code einrichten

Die App meldet dich mit einem **Code** an, nicht mit einem Link: Ein Link aus der E-Mail würde auf dem iPad Safari
öffnen statt der App auf dem Homescreen, und die Anmeldung käme dort nie an. Supabase verschickt von sich aus aber
einen Link. Die E-Mail-Vorlage lässt sich bei neuen kostenlosen Projekten nur ändern, wenn die E-Mails über einen
eigenen Versanddienst laufen. Dafür nimmst du **Resend** (kostenlos). Ohne eigene Domain schickt Resend nur an deine
eigene Adresse – das reicht, weil du der einzige Nutzer bist.

**a) Resend-Konto und Schlüssel**

1. <https://resend.com/signup> öffnen und ein Konto anlegen. Nimm dabei **dieselbe E-Mail-Adresse, mit der du dich
   später in der App anmeldest** – nur an diese Adresse darf Resend ohne eigene Domain schicken.
2. Links **API Keys** → **Create API Key**: Name `supabase`, Permission **Sending access** → **Add**.
3. Den Schlüssel (beginnt mit `re_`) kopieren. Er wird nur einmal angezeigt – gleich im nächsten Schritt einfügen.

**b) Resend in Supabase eintragen**

1. In Supabase links **Authentication** → **Emails** → Reiter **SMTP Settings** → **Enable custom SMTP** einschalten.
2. Eintragen:

   | Feld | Wert |
   | --- | --- |
   | Sender email | `onboarding@resend.dev` |
   | Sender name | `Wer wird Ingenieur` |
   | Host | `smtp.resend.com` |
   | Port number | `465` |
   | Username | `resend` |
   | Password | dein `re_…`-Schlüssel |

3. **Save changes**.

**c) E-Mail-Vorlagen auf Code umstellen**

1. **Authentication** → **Emails** → Reiter **Templates** → **Magic link or OTP** (heißt manchmal „Magic Link“).
2. **Subject:** `Dein Code: {{ .Token }}`
3. **Body** (bzw. „Source“): alles löschen und das hier einfügen:
   ```html
   <h2>Dein Anmeldecode</h2>
   <p>Gib diesen Code in der App „Wer wird Ingenieur?“ ein:</p>
   <p style="font-size: 28px; font-weight: bold; letter-spacing: 4px">{{ .Token }}</p>
   <p>Der Code gilt nur kurz und nur einmal. Hast du ihn nicht angefordert, ignoriere diese E-Mail.</p>
   ```
4. **Save changes**.
5. Dasselbe für die Vorlage **Confirm sign up** (die bekommst du bei der allerersten Anmeldung).

In beiden Vorlagen darf **kein Link** mehr stehen, nur der Code.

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
2. E-Mail-Adresse eingeben → **Code anfordern**.
3. Den Code aus der E-Mail eingeben → **Anmelden**. Oben rechts steht jetzt **Synchronisiert**.
4. Auf iPhone und PC genauso anmelden, mit derselben E-Mail-Adresse.

Gut zu wissen: Auf iPad und iPhone haben die Homescreen-App und Safari getrennte Speicher. Melde dich dort an, wo du
lernst – am besten in der Homescreen-App.

### Schritt 6: Neue Registrierungen sperren

Erst **nach** deiner ersten Anmeldung:

1. In Supabase **Authentication** → **Users**: Dort steht genau ein Nutzer mit deiner E-Mail-Adresse.
2. **Authentication** → **Sign In / Providers** → bei „User Signups“ **Allow new users to sign up** ausschalten →
   **Save changes**.

Dein Konto funktioniert weiter auf allen Geräten, aber niemand sonst kann sich ein Konto anlegen.

### Schritt 7: Supabase wach halten

Supabase pausiert kostenlose Projekte, wenn eine Woche lang niemand auf die Datenbank zugreift (z. B. in den
Semesterferien). Dagegen ruft eine GitHub Action ([`.github/workflows/keep-alive.yml`](.github/workflows/keep-alive.yml))
alle 3 Tage eine kleine Funktion in der Datenbank auf. Dafür braucht sie die beiden Werte aus Schritt 4 als
**GitHub-Secrets**:

1. Auf GitHub im Repository **Settings** → links **Secrets and variables** → **Actions** → **New repository secret**:
   - Name `SUPABASE_URL`, Secret: die Project URL → **Add secret**
   - Name `SUPABASE_ANON_KEY`, Secret: der Publishable key → **Add secret**
2. Testen (geht erst, wenn der Pull Request gemergt ist): Reiter **Actions** → links **Supabase keep-alive** →
   **Run workflow** → **Run workflow**. Nach etwa einer halben Minute erscheint ein grüner Haken.

Wenn im Repository 60 Tage lang nichts passiert, schaltet GitHub geplante Actions ab und schickt dir vorher eine E-Mail.
Dann unter **Actions → Supabase keep-alive** auf **Enable workflow** tippen. Sollte das Projekt trotzdem pausiert
werden, kannst du es im Supabase-Dashboard wieder starten (**Restore project**). Die Daten bleiben dabei erhalten.

### So funktioniert der Sync

- **Wann:** beim Start der App, ein paar Sekunden nach jeder Antwort bzw. Runde, sobald das Gerät wieder online ist, und
  wenn du die App nach mehr als einer Minute wieder öffnest. Auf der Seite **Geräte synchronisieren** (Knopf oben rechts
  auf der Startseite) gibt es zusätzlich **Jetzt synchronisieren**.
- **Offline** wird alles wie gewohnt auf dem Gerät gespeichert und später hochgeladen.
- **Erste Anmeldung auf einem Gerät:** Der bisherige Lernstand dieses Geräts wird in dein Konto übernommen. Hast du
  auf mehreren Geräten ohne Anmeldung gelernt, werden die Stände zusammengeführt.
- **Wenn zwei Geräte dieselbe Frage geändert haben**, gilt der zuletzt geänderte Stand.
- **Konto:** Der Kontostand ist die Summe aller gespielten Runden – von allen Geräten. So geht beim Zusammenführen kein
  Gewinn verloren.
- **Abmelden** (auf der Seite „Geräte synchronisieren“) entfernt den Lernstand von diesem Gerät; im Konto bleibt er.
  Ist noch nicht alles hochgeladen, warnt die App vorher.
- **Angemeldet bleiben:** Die Anmeldung gilt dauerhaft, du musst den Code nur einmal pro Gerät eingeben.
- **Gespeichert** werden nur deine E-Mail-Adresse und dein Lernstand, auf Servern in Frankfurt.

### Wenn etwas nicht klappt

| Problem | Lösung |
| --- | --- |
| In der E-Mail steht ein Link statt eines Codes | Schritt 3c: beide Vorlagen ändern. |
| Es kommt keine E-Mail | Spam-Ordner prüfen. Bei Resend unter **Emails** nachsehen, ob die Mail verschickt wurde. Die Adresse muss die deines Resend-Kontos sein. |
| „Gerade wurden zu viele Codes angefordert“ | Ein paar Minuten warten. Neue Codes gibt es höchstens etwa einmal pro Minute. |
| „Keine Anmeldung möglich (neue Registrierungen sind gesperrt)“ | Die E-Mail-Adresse ist eine andere als bei deiner ersten Anmeldung. Tippfehler? |
| Oben rechts steht **Sync-Fehler** | Darauf tippen, die Meldung lesen. Häufig fehlen die Tabellen (Schritt 2) oder ein Wert in Vercel ist falsch (Schritt 4). |
| Der Knopf **Anmelden** fehlt | Die Werte in Vercel fehlen oder es wurde danach nicht neu gebaut (Schritt 4). |

---

## Wo der Lernstand gespeichert wird

Die App speichert alles zuerst **im Browser des Geräts** (IndexedDB): Spielergebnisse und den Karteikasten (Fach,
Fälligkeit und Statistik jeder Frage). Deshalb funktioniert sie auch offline. Der Kontostand wird aus den
Spielergebnissen berechnet.

Bist du angemeldet, liegt eine Kopie davon in deinem Supabase-Konto, und alle Geräte gleichen sich darüber ab
(siehe [So funktioniert der Sync](#so-funktioniert-der-sync)). Ohne Anmeldung hat jedes Gerät seinen eigenen Stand.

Gut zu wissen: Safari kann gespeicherte Website-Daten löschen, wenn du die Seite mehrere Wochen nicht öffnest. Mit
Anmeldung ist das kein Problem – einfach wieder anmelden, und der Lernstand ist zurück.

Die Fragen selbst liegen als Dateien im Repository und werden bei jedem Start frisch geladen.

---

## Projektstruktur

```
public/data/                 Fächer, Fragen und Bilder (siehe „Fragen hinzufügen“)
scripts/validate-questions.ts  Prüfskript für die Fragendateien
src/
  lib/                       Kernlogik ohne Oberfläche (mit Tests *.test.ts)
    schema.ts                  Fragenformat (zod)
    validate.ts                Prüfung der Dateien, verständliche Fehlermeldungen
    leitner.ts                 Karteikasten: Fächer, Fälligkeit, Lerntag, Fortschritt
    learn.ts                   Lernmodus: welche Fragen heute drankommen
    millionaire.ts             Gewinnleiter, Sicherheitsstufen, Fragenauswahl
    jokers.ts                  50:50, Publikum, Schätzbereich
    numbers.ts                 Zahleneingabe, Toleranz, deutsche Zahlenformate
    math.ts                    Formeln (KaTeX)
  db/                        Lokaler Speicher (Dexie/IndexedDB)
  sync/                      Login und Sync mit Supabase (Abgleich mit Tests, Anmeldung, Status)
  data/                      Laden der Fragendateien, Hooks für den Lernstand
  components/                Wiederverwendbare Bausteine (Formeltext, Bild, Dialog …)
  pages/                     Seiten: Start, Fach, Fragen-Check, Millionär, Lernmodus, Sync
supabase/migrations/         Datenbank-Tabellen und Sicherheitsregeln (SQL, siehe „Login und Sync einrichten“)
.github/workflows/           GitHub Action, die Supabase wach hält
.env.example                 Vorlage für die Umgebungsvariablen (echte Werte nur in .env.local bzw. bei Vercel)
vercel.json                  Weiterleitung aller Seiten auf die App (für Vercel)
```

Technik: Vite, React, TypeScript, Tailwind CSS, KaTeX, Dexie, Supabase, zod, Vitest.
