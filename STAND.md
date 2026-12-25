# Projektstand SamuelJo

Diese Datei ist das gemeinsame Gedächtnis zwischen Windows-PC und MacBook.
Claude: zu Beginn lesen, nach jedem Arbeitsschritt aktualisieren und mit hochladen.

## Stand (17.12.2026)
- **Online-Verbindung repariert (Windows-PC, 17.12.):** Zwischen zwei Laptops bzw. Laptop und iPhone kam keine Verbindung
  zustande. Ursache: PeerJS/WebRTC braucht eine Direktverbindung; in Schul-WLANs und im Mobilfunk ist die blockiert, und die
  kostenlosen Relay-Server (TURN von PeerJS, Open Relay, freestun) lieferten im Test keine Relay-Kandidaten.
  Lösung: `net.js` schickt jetzt alles über öffentliche MQTT-Dienste per `wss://` (HiveMQ, Ersatz EMQX), mit eigenem
  Mini-MQTT-Client; PeerJS ist entfernt. Schnittstelle zu ui.js unverändert. Getestet lokal mit zwei Tabs (getrennte
  Speicher): Raum erstellen, Beitreten per Link, Lobby, Start, Aufdecken, Züge synchron, falscher Code → „Raum nicht gefunden“.
  **Noch zu testen:** echte Geräte (Laptop ↔ Laptop, Laptop ↔ iPhone im Mobilfunk) über die Live-URL.
- Windows-PC ist auf dem neuen Git-Stand (nach dem Umschreiben der Geschichte; der einmalige Hinweis dazu ist erledigt).
- **iPhone / Safari:** eigenes Hochformat-Layout (≤ 600 px): `fitPhone()` in ui.js berechnet die Kartengrössen aus der
  sichtbaren Höhe, damit Gegner, Stapel und eigenes Raster ohne Scrollen passen (getestet 390×664 mit 3 Gegnern,
  375×548 = iPhone SE mit 1 Gegner). Gegner nebeneinander, Hinweis neben der Hand-Karte. Notch/Home-Balken (safe-area),
  Ziehen mit dem Finger scrollt nicht, Querformat-Hinweis. Home-Bildschirm-App: `manifest.webmanifest`, `icons/`
  (Icon mit Swift gezeichnet). „Einladung teilen“ öffnet auf Handys das Teilen-Menü. Nach kurzem App-Wechsel
  verbindet sich ein Mitspieler automatisch neu (höchstens 2-mal), Abbruch-Erkennung 12 s.
- Verbindungsabbruch: Das Spiel **wartet** auf getrennte Spieler (Wunsch Nutzer 17.12.), kein Computer-Ersatz mehr.
  Noch nicht auf einem echten iPhone getestet (nur Browser-Emulation).
- **Live:** https://manuel-the-dev.github.io/samueljo/ (GitHub Pages aus `main`, Repo öffentlich).
  Jeder Push auf `main` ist nach ca. 1 Minute online. Live-Test mit zwei Tabs: Beitreten per Link, Start, Züge ok.
  Kartenfotos (Bild 2/3) wurden vorher aus der ganzen Git-Geschichte entfernt (liegen lokal in `samueljo-referenz-privat/`).
- **Online-Multiplayer** (`net.js`, seit 17.12. über MQTT statt PeerJS): Raum erstellen → 4-stelliger Code (ohne I/O/0/1) und Einladungslink `?raum=CODE`.
  Lobby zeigt beitretende Freunde, Host kann freie Plätze mit Computer füllen und startet (2–4 Spieler).
  Host hält den Zustand, prüft jeden Zug und schickt nur sichtbare Werte. Getrennte Spieler: Spiel wartet,
  Wiederverbinden über denselben Link (gleicher Tab). Meldungen bei Raum nicht gefunden / voll / läuft schon / Host weg.
  Im Hintergrund-Tab werden Animationen übersprungen, damit das Spiel nicht hängt.
  Getestet mit zwei Tabs (lokal): Lobby, Code + Link, ganze Partie synchron, Nochmal spielen, Abbruch + Wiederverbinden, Handy-Lobby.
- Spielbare Version **gegen den Computer** (1–3 KI-Gegner, Leicht/Mittel/Schwer, auch während des Spiels umstellbar).
- Startbildschirm mit Namenseingabe (max. 16 Zeichen, in localStorage gespeichert), Menü mit „Name ändern“.
- Alle Regeln aus AUFTRAG.md Abschnitt 4: 150 Karten, 3×4-Raster, 2 Karten aufdecken, höhere Summe beginnt,
  Stapel ziehen / Ablage nehmen, Linien (Spalte 3 gleiche, Reihe 4 gleiche, auch mehrere), Spielende sobald
  einer alles aufgedeckt hat, Neumischen der Ablage, Ergebnis-Bildschirm mit Rangliste und „Nochmal spielen“.
- Bedienung: Antippen und Drag & Drop (Pointer Events), gültige Ziele hellgrün.
- Animationen: sauberer 3D-Flip beim Aufdecken und beim Tauschen; beim Tauschen dreht sich die alte Karte
  zuerst um und fliegt dann auf die Ablage, die neue fliegt gleichzeitig an ihren Platz. Auch bei KI-Zügen.
- Layout: Karten skalieren mit der Fensterhöhe; auf breiten Bildschirmen (16:9) liegen Ablage/Stapel/Hand
  links neben dem eigenen Raster, alles ohne Scrollen. Handy: Seitenleiste unter dem Tisch.
- Geprüft: Kartenzahlen (150, −2×5, −1×10, 0×15, 1–12 je ×10) und Mischen (Fisher-Yates, 100 000 Durchläufe gleichverteilt).
- Tests: `node tests/run.mjs` (Linien, Neumischen, je 20 KI-Spiele pro Stufe) laufen fehlerfrei.

## Offen / nächste Schritte
1. Online-Test über die Live-URL mit zwei Geräten (anderes Netz, z. B. iPhone im Mobilfunk), auch als Home-Bildschirm-App.
2. Headless-Browser-Tests (Namenseingabe, Drag & Drop, 390 px) automatisieren.

## Wünsche des Nutzers (immer beachten)
- Regeln ähnlich Skyjo, Grafik komplett eigen.
- Optimiert für 16:9-Bildschirm in Chrome, aber auch Handy.
- Saubere Umdreh- und Flug-Animationen.
- Berichte auf Deutsch, kurz: was neu ist, was testen.

## Katzen-Design (Dezember 2026)
- Kartenvorderseite: oben grosse Zahl, unten eine freigestellte Katze je Kartenfarbe (`katzen/karte-<farbe>.png`).
  Kein Schriftzug auf der Vorderseite (Wunsch Nutzer). Rückseite unverändert.
- Tisch-Hintergrund: dicht gefüllt mit allen 10 Katzen (`katzen/deko-1..10.png`), Raster mit Zufallsversatz und Drehung,
  blass (`placeDeko()` in ui.js, legt neu bei grösserem Tisch).
- Text „ist am Zug“ heisst jetzt „ist dran“ (Hinweis und Spielerliste).
- Katzen per macOS-Vision freigestellt; Originalbilder aus `~/Downloads/katzen_bilder.zip` (nicht im Repo).
- Texte: Untertitel Startbildschirm „Skyjo von Samuel Harisch Manuel“, Menü-Knopf „Raum verlassen“.
  Weitere Text-Wünsche sammelt das Formular „SamuelJo – Texte bearbeiten“ (claude.ai-Artifact).

## App-Gefühl (Dezember 2026)
- Handy: kein Scrollen mehr, Seitenleiste ausgeblendet. Verlauf, Raum-Code und Einladungslink stehen im Menü.
- Menü während eines Spiels: oben „Zurück zum Tisch“, dann Verlauf, Raum-Code, darunter „Neues Spiel“.
- Verlauf nicht mehr in der Seitenleiste (auch am Computer), nur noch im Menü.
- Schwierigkeit in der Seitenleiste nur, wenn ein Computer mitspielt oder mitspielen kann (`updDiff()` in ui.js);
  in Räumen ohne Computer und für Gäste ausgeblendet.

## Fehler behoben: Online-Start hing (Dezember 2026)
- Ursache: Browser-Zwischenspeicher (GitHub Pages, 10 Minuten) mischte alte Seite mit neuem Code → Absturz beim Start,
  Gast blieb in der Lobby, aufgedeckte Karten hingen.
- Lösung: Versionsnummer in Seite und allen Skripten (`scripts/neue-version.mjs` vor jedem Push), Selbstprüfung in ui.js
  mit einmaligem Neuladen, Test für gleiche Nummern.

## Regel + App-Design (Dezember 2026)
- Regel: Linie = Spalte/Reihe, deren noch liegende Karten (mind. 3) alle offen und gleich sind. Nach einer weggeräumten
  Spalte reichen in einer Reihe also 3 gleiche (`findLines` in game.js, Tests in run.mjs).
- Design: Glas-Kopfleiste mit App-Icon, Status-Chip (grün, wenn man dran ist), runder Menü-Knopf (drei Striche),
  Hinweis als Sprechblase, Seitenleiste als Karten, Dialoge mit Unschärfe dahinter; am Handy als Blatt von unten.
  Im Menü während eines Spiels nur „Zurück zum Tisch“ grün, Tippen daneben schliesst das Menü. Block „App-Design“ am Ende von style.css.

## Logo + sabbernde Katze (Dezember 2026)
- Neues App-Icon (`icons/`): alle 10 Katzen als Gruppenfoto, die sabbernde vorne in der Mitte (Swift-Skript, nicht im Repo).
- Grüne Karten (1–4): sabbernde Katze, zugeschnitten auf Kopf und Speichelfaden (`katzen/karte-gruen-sabber.png`).
- Hintergrund: die sabbernde Katze kommt doppelt so oft vor.
- Icons in index.html mit `?v=` versioniert (neue-version.mjs setzt die Nummer mit).

## Computer-Gegner überarbeitet (Dezember 2026)
- Leicht = Anfänger (`easyPlacement` in ai.js): plant keine Linien, tauscht oft blind gegen verdeckte Karten,
  legt hohe Karten meist ab, macht ab und zu einen unachtsamen Zug, nimmt fast nur Karten ≤ 1 von der Ablage.
- Mittel: gut überlegt, aber etwa jeder dritte Zug ist ein Anfängerzug (`MID_EASY = 0.35`), nie ein Zug,
  der das Spiel beendet, obwohl es hinten liegt.
- Schwer: zählt Karten, deckt etwas lieber auf, nimmt nur sehr gute Karten von der Ablage.
- Messung mit `node tests/duell.mjs 1500` (1 gegen 1): Leicht gegen Mittel 25 %, Mittel gegen Schwer 37 %,
  Leicht gegen Schwer 17 % gewonnen (vorher Leicht gegen Schwer 43 %).

## Spielende + weniger Aufdecken (Dezember 2026)
- Nach dem Umdrehen am Ende werden Linien weiterhin abgeräumt und zählen nicht (`finish` in game.js, `s.endLines`).
  Anzeige: Linie bleibt nach dem Umdrehen gut 1 s sichtbar, blendet aus, danach Ergebnis (`endLinesStep` in ui.js).
- Bots decken seltener auf: Aufdecken kostet in der Bewertung (`REVEAL` in ai.js), offene hohe Karten werden lieber
  verbessert. Aufdecken pro Zug vorher 67–77 %, jetzt Mittel/Schwer etwa 53–57 %; ein Spiel dauert ~16 statt ~13 Züge.
  Ablegen + Aufdecken bleibt Regel (wer eine gezogene Karte ablegt, deckt auf).
- Messung: `node tests/zuege.mjs` (Zugarten), `node tests/duell.mjs 1500` (Leicht/Mittel 28 %, Mittel/Schwer 42 %, Leicht/Schwer 26 %).

## Wer ist online + Reihen-Regel (25. Dezember 2026)
- Regel: Reihe/Spalte verschwindet, wenn alle noch liegenden Karten offen und gleich sind, egal wie viele (mindestens 2).
- „Wer ist online“ im Menü, auf der Online-Seite und in der Seitenleiste: Name und Status aller Spieler mit offener Seite
  (Menü, gegen Computer, Raum offen, wartet, spielt online mit …). Zahl der anderen als Punkt am Menü-Knopf.
- „Anfragen“/„Beitreten“ schickt eine Anfrage, die andere Person kann annehmen oder ablehnen (45 s Zeit). Annehmen erstellt bei
  Bedarf einen Raum (ein Computer-Spiel endet dann) und holt die anfragende Person herein. Laufende Online-Spiele: kein Beitritt.
- Namen und Status laufen über den öffentlichen Nachrichten-Dienst, sind also für alle auf der Seite sichtbar (so gewünscht).
- Getestet mit 3 Tabs: ablehnen, annehmen, dritter tritt bei, Spielstart, Seite schliessen.
- style.css hat jetzt auch eine Versionsnummer in index.html.
- Der eigene Name wird in der Liste nie angezeigt (auch nicht vom zweiten Tab oder eigenen Handy); Vergleich über den Namen.
- Geister-Einträge behoben: „sarsel“ blieb nach dem Schliessen stehen. Jetzt ohne Lebenszeichen nach 50 s weg, alte Einträge
  werden nicht gezeigt und gelöscht, und wer die Seite über 1 Minute im Hintergrund hat, gilt nicht mehr als online.
