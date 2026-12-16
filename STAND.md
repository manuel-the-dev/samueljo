# Projektstand SamuelJo

Diese Datei ist das gemeinsame Gedächtnis zwischen Windows-PC und MacBook.
Claude: zu Beginn lesen, nach jedem Arbeitsschritt aktualisieren und mit hochladen.

## Stand (17.12.2026)
- **Online-Multiplayer** (`net.js`, PeerJS): Raum erstellen → 4-stelliger Code (ohne I/O/0/1) und Einladungslink `?raum=CODE`.
  Lobby zeigt beitretende Freunde, Host kann freie Plätze mit Computer füllen und startet (2–4 Spieler).
  Host hält den Zustand, prüft jeden Zug und schickt nur sichtbare Werte. Getrennte Spieler: Computer (Mittel)
  spielt weiter, Wiederverbinden über denselben Link (gleicher Tab). Meldungen bei Raum nicht gefunden / voll / läuft schon / Host weg.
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
1. GitHub Pages, damit Freunde den Link öffnen können: Repo ist privat; Pages ist bei privaten Repos im
   Gratis-Konto nicht verfügbar. Repo öffentlich machen (Nutzer fragen) und Pages aktivieren:
   `gh api -X POST repos/manuel-the-dev/samueljo/pages -f "source[branch]=main" -f "source[path]=/"`
   → https://manuel-the-dev.github.io/samueljo/
2. Online-Test über die Live-URL mit zwei Geräten (anderes Netz, z. B. Handy im Mobilfunk).
3. Headless-Browser-Tests (Namenseingabe, Drag & Drop, 390 px) automatisieren.

## Wünsche des Nutzers (immer beachten)
- Regeln ähnlich Skyjo, Grafik komplett eigen.
- Optimiert für 16:9-Bildschirm in Chrome, aber auch Handy.
- Saubere Umdreh- und Flug-Animationen.
- Berichte auf Deutsch, kurz: was neu ist, was testen.
