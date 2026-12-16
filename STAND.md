# Projektstand SamuelJo

Diese Datei ist das gemeinsame Gedächtnis zwischen Windows-PC und MacBook.
Claude: zu Beginn lesen, nach jedem Arbeitsschritt aktualisieren und mit hochladen.

## Stand (16.12.2026)
- Spielbare Testversion **gegen den Computer** (1–3 KI-Gegner, Leicht/Mittel/Schwer, auch während des Spiels umstellbar).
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
1. Online-Multiplayer per Link (`net.js`, PeerJS) – AUFTRAG.md Abschnitt 8. Button im Menü ist noch deaktiviert.
2. Seitenleiste „Mit Freunden spielen“ (Raum-Code, „Einladungslink kopieren“) – gehört zu Punkt 1.
3. GitHub Pages: Repo ist privat; für eine kostenlose öffentliche Seite müsste es öffentlich werden (Nutzer fragen).
4. Headless-Browser-Tests (Namenseingabe, Drag & Drop, 390 px) automatisieren.

## Wünsche des Nutzers (immer beachten)
- Regeln ähnlich Skyjo, Grafik komplett eigen.
- Optimiert für 16:9-Bildschirm in Chrome, aber auch Handy.
- Saubere Umdreh- und Flug-Animationen.
- Berichte auf Deutsch, kurz: was neu ist, was testen.
