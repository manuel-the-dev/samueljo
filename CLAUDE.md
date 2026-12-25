# SamuelJo – Hinweise für Claude

Browser-Kartenspiel „SamuelJo“: Regeln ähnlich wie Skyjo, aber komplett eigene Grafik.
Reines HTML/CSS/JS mit ES-Modulen, kein Build-Step, kein eigener Server, keine Secrets.
Keine Original-Muster, kein Logo und kein Schriftzug „Skyjo“ übernehmen.

## Kontext
- **Zuerst `STAND.md` lesen** (Projektstand, offene Punkte, Wünsche). Nach jedem Schritt dort aktualisieren.
- Der ursprüngliche, vollständige Auftrag steht in `AUFTRAG.md`. Vorlagen-Bilder in `referenz/`
  (Bild 1 = UI-Entwurf). Die Fotos der Original-Karten (Bild 2/3) sind bewusst nicht im öffentlichen Repo;
  der Nutzer hat sie lokal in `samueljo-referenz-privat/` neben dem Repo (nicht hochladen).
- Wo `AUFTRAG.md` und Bilder sich widersprechen, gilt Abschnitt 6 (Design) im Auftrag.

## Sync mit GitHub (wichtig)
- Repo: https://github.com/manuel-the-dev/samueljo (öffentlich). Live: https://manuel-the-dev.github.io/samueljo/
  Jeder Push auf `main` geht live – nur funktionierende Stände pushen (vorher `node tests/run.mjs`).
- **Vor jedem Push `node scripts/neue-version.mjs`** (setzt eine neue Versionsnummer in index.html, ui.js, ai.js).
  GitHub Pages lässt Dateien 10 Minuten im Browser-Zwischenspeicher; ohne neue Nummer mischt der Browser alte
  und neue Dateien, und z. B. der Online-Start hängt. Passen Seite und Code nicht zusammen, lädt ui.js einmal neu.
  Neue JS-Dateien immer mit `?v=<Nummer>` importieren (der Test prüft, dass alle Nummern gleich sind).
- Der Nutzer arbeitet auf Windows-PC **und** MacBook. Deshalb:
  - **Zu Beginn jeder Sitzung** `git pull` ausführen.
  - **Nach jedem abgeschlossenen Arbeitsschritt** ohne Nachfrage committen und `git push` –
    der Nutzer hat das ausdrücklich so gewünscht.
  - Commit-Nachrichten auf Deutsch, kurz.

## Dateien
- `game.js` – Regeln und Spielzustand (ohne DOM, in Node testbar).
- `ai.js` – KI-Gegner (leicht / mittel / schwer).
- `ui.js` – Darstellung, Animationen (3D-Flip, Flugkarten), Antippen + Drag & Drop, Bildschirme.
- `style.css` – Design; Kartengrösse skaliert mit der Fensterhöhe, eigenes Breitbild-Layout (16:9).
- `index.html` – Grundgerüst (inkl. iPhone-Meta-Tags). `manifest.webmanifest` + `icons/` – Home-Bildschirm-App.
- Handy-Layout: CSS-Block „iPhone / Handy“ in style.css + `fitPhone()` in ui.js (Kartengrössen aus der sichtbaren Höhe).
- `tests/run.mjs` – Node-Tests + KI-gegen-KI-Simulationen: `node tests/run.mjs`.
- `net.js` – Online-Verbindung über öffentliche MQTT-Dienste per WebSocket (eigener Mini-MQTT-Client, keine Bibliothek;
  HiveMQ, Ersatz EMQX). Raum-Code, Host/Client, Herzschlag. Nicht zurück auf PeerJS/WebRTC wechseln: Direktverbindungen
  scheitern zwischen Geräten (Schul-WLAN, Mobilfunk), kostenlose TURN-Server liefern keine Relay-Kandidaten (geprüft 17.12.2026). Spielablauf online steht in `ui.js` (Abschnitt „Online“).

- Anwesenheit („Wer ist online“): `presence()` in net.js (behaltene Nachrichten unter `samueljo/v2/_online/<id>`, Anfragen über
  `_post/<id>`), Oberfläche in ui.js (Abschnitt „Wer ist online“). Raum-Codes nie in die Liste schreiben.

## Konventionen
- Texte im Spiel und Kommentare auf Deutsch (Schweizer Schreibweise mit „ss“).
- Namen anderer Spieler immer per `textContent` einfügen, nie als HTML.
- Keine Emojis. Buttons mindestens 44 px hoch.
- Nach jedem Meilenstein kurzer Bericht auf Deutsch: was neu ist, was testen.

## Starten / Testen
- Windows: `SamuelJo starten.bat` · Mac: `SamuelJo starten.command` (startet lokalen Server auf Port 8123 und öffnet den Browser).
- In Claude Code: `.claude/launch.json` (Server „samueljo“, Port 8123). Auf dem Mac gibt es nur `python3`; zudem darf ein von der App
  gestarteter Server nicht in ~/Downloads lesen (macOS-Datenschutz). Dort Server per Terminal starten:
  `python3 -m http.server 8123 --directory <Repo-Pfad>` und die Vorschau mit http://localhost:8123 öffnen.
- Online testen: zwei Tabs, im einen „Raum erstellen“, im anderen `?raum=CODE` öffnen. Jeder Tab ist ein eigener Spieler.
- ES-Module brauchen einen Server; `index.html` per Doppelklick (file://) funktioniert nicht.
