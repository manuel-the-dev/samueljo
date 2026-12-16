# SamuelJo – Hinweise für Claude

Browser-Kartenspiel „SamuelJo“: Regeln ähnlich wie Skyjo, aber komplett eigene Grafik.
Reines HTML/CSS/JS mit ES-Modulen, kein Build-Step, kein eigener Server, keine Secrets.
Keine Original-Muster, kein Logo und kein Schriftzug „Skyjo“ übernehmen.

## Kontext
- **Zuerst `STAND.md` lesen** (Projektstand, offene Punkte, Wünsche). Nach jedem Schritt dort aktualisieren.
- Der ursprüngliche, vollständige Auftrag steht in `AUFTRAG.md`. Vorlagen-Bilder in `referenz/`
  (Bild 1 = UI-Entwurf, Bild 2/3 = Fotos der Original-Karten, nur als Gefühl für Proportionen).
- Wo `AUFTRAG.md` und Bilder sich widersprechen, gilt Abschnitt 6 (Design) im Auftrag.

## Sync mit GitHub (wichtig)
- Repo: https://github.com/manuel-the-dev/samueljo (privat).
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
- `index.html` – Grundgerüst.
- `tests/run.mjs` – Node-Tests + KI-gegen-KI-Simulationen: `node tests/run.mjs`.
- `net.js` – fehlt noch (Online-Multiplayer per PeerJS, siehe AUFTRAG.md Abschnitt 8).

## Konventionen
- Texte im Spiel und Kommentare auf Deutsch (Schweizer Schreibweise mit „ss“).
- Namen anderer Spieler immer per `textContent` einfügen, nie als HTML.
- Keine Emojis. Buttons mindestens 44 px hoch.
- Nach jedem Meilenstein kurzer Bericht auf Deutsch: was neu ist, was testen.

## Starten / Testen
- Windows: `SamuelJo starten.bat` · Mac: `SamuelJo starten.command` (startet lokalen Server auf Port 8123 und öffnet den Browser).
- In Claude Code: `.claude/launch.json` (Server „samueljo“, Port 8123). Auf dem Mac ggf. `python3` statt `python` eintragen.
- ES-Module brauchen einen Server; `index.html` per Doppelklick (file://) funktioniert nicht.
