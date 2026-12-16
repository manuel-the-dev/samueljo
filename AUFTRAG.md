# Ursprünglicher Auftrag (15.12.2026)

Vollständiger Auftrag des Nutzers, so wie er zu Beginn gegeben wurde. Bilder: siehe `referenz/`.
Spätere Wünsche und der aktuelle Stand stehen in `STAND.md`.

---

Baue das Browser-Kartenspiel „SamuelJo“ (Regeln ähnlich wie Skyjo, aber mit komplett eigener Grafik) und veröffentliche es selbstständig auf GitHub Pages. Mein GitHub ist bereits verbunden. Kein Build-Step, kein eigener Server, keine Secrets.

## 0. Berechtigungen zuerst – danach ohne Unterbrechung arbeiten
Bevor du irgendetwas baust, frag mich in EINER Nachricht nach ALLEN Berechtigungen, die du für das komplette Projekt brauchst, damit du danach ohne Rückfragen durcharbeiten kannst. (Erledigt: OK am 15.12.2026.)

## 1. Bilder im Anhang
- Bild 1 (`referenz/1-ui-entwurf.png`, UI-Entwurf „SamuelJo Spieltisch“): Vorlage für Layout, Farben und Aufbau der Oberfläche. Setze Tisch, Seitenleiste, die Positionen von Stapel, Ablage, Hand-Karte und den beiden Rastern sowie die „Summe“-Pillen möglichst genau so um.
- Bild 2 und 3 (Fotos der originalen Karten; wegen der Bildrechte nicht im öffentlichen Repo, nur lokal beim Nutzer): Referenz für das Gefühl der Karten: Farbe pro Wertebereich, weisser Rand, kleine Zahlen in Ovalen oben links und unten rechts, grosse dunkle Zahl in der Mitte, glänzender, gedruckter Karton-Look, farbige Rückseite. Orientiere dich daran für Proportionen und Wirkung, aber zeichne alles selbst. Übernimm keine Original-Muster, kein Logo und keinen Schriftzug „Skyjo“.
- Wo die Bilder und Abschnitt 6 sich widersprechen, gilt Abschnitt 6.

## 2. Setup & Deployment
- Öffentliches GitHub-Repo „samueljo“ per gh CLI anlegen.
- Dateien: index.html, style.css, game.js (Regeln/Zustand), ai.js (KI), net.js (Multiplayer), ui.js (Darstellung + Drag & Drop), tests/ (Node-Tests), README.md.
- Reines HTML/CSS/JS mit ES-Modulen. Extern nur PeerJS (https://unpkg.com/peerjs@1/dist/peerjs.min.js) und Google Fonts (Zilla Slab 700, Space Grotesk 400–700).
- Auf main pushen und GitHub Pages aus main / aktivieren:
  gh api -X POST repos/OWNER/samueljo/pages -f "source[branch]=main" -f "source[path]=/"
- Warten, bis die Seite live ist (https://OWNER.github.io/samueljo/).
- Die README enthält die Regeln, eine Anleitung zum Einladen und die getroffenen Entscheidungen.

## 3. Start: Name eingeben
- Beim ersten Öffnen kommt ein Startbildschirm im SamuelJo-Look: Titel, Eingabefeld „Dein Name“ (sichtbares Label, max. 16 Zeichen, nicht leer), hellgrüner Button „Weiter“. Enter bestätigt ebenfalls.
- Der Name wird im localStorage gespeichert und beim nächsten Besuch vorausgefüllt. Im Menü gibt es „Name ändern“.
- Danach das Startmenü: „Gegen Computer“ oder „Online spielen“.
- Der Name erscheint überall statt „Du“: unter dem eigenen Raster, im Verlauf („Samuel zieht eine 9“) und im Ergebnis.
- Wer einen Einladungslink (?raum=CODE) öffnet, gibt zuerst den Namen ein und tritt dann direkt dem Raum bei.
- Namen anderer Spieler immer als Text einfügen (textContent), nie als HTML.

## 4. Regeln
- 150 Karten: −2 ×5, −1 ×10, 0 ×15, 1 bis 12 je ×10.
- Jeder Spieler hat 12 verdeckte Karten im Raster 3 Reihen × 4 Spalten und deckt zu Beginn 2 Karten auf. Wer die höhere Summe hat, beginnt.
- Mitte: rechts der verdeckte Nachziehstapel, links davon die offene Ablage (zu Beginn eine Karte aufgedeckt).
- Ein Zug:
  a) Vom Stapel ziehen. Dann mit einer eigenen Karte tauschen (die alte Karte geht offen auf die Ablage) ODER die gezogene Karte ablegen und eine eigene verdeckte Karte aufdecken.
  b) Oberste Ablagekarte nehmen und zwingend mit einer eigenen Karte tauschen.
- LINIEN: Eine Spalte mit 3 gleichen offenen Karten ODER eine Reihe mit 4 gleichen offenen Karten verschwindet auf die Ablage. Die Lücke bleibt als gestrichelter Platz sichtbar, das Raster verschiebt sich nicht. Danach erneut prüfen, auch mehrere Linien gleichzeitig.
- Ende: Sobald ein Spieler alle Karten aufgedeckt hat, ist das Spiel sofort vorbei. Alle verbleibenden Karten werden aufgedeckt und pro Spieler zusammengezählt. Die niedrigste Summe gewinnt. Danach kommt ein Ergebnis-Bildschirm mit Rangliste und Button „Nochmal spielen“. Keine Runden, keine Punktegrenze.
- Ist der Stapel leer, wird die Ablage ausser der obersten Karte gemischt und wird zum neuen Stapel.

## 5. Bedienung
- Drag & Drop mit Pointer Events (Maus + Touch): Karte vom Stapel oder von der Ablage auf eine eigene Karte ziehen = tauschen. Gezogene Karte auf die Ablage ziehen = ablegen, danach eine verdeckte Karte antippen.
- Alternativ per Antippen: Stapel → Karte „in der Hand“ → Ziel antippen.
- Gültige Ziele hellgrün hervorheben, ungültige Aktionen blockieren.
- Animationen: 3D-Flip beim Aufdecken (rotateY, ca. 350 ms), Karten fliegen zur Ablage, Linien blenden aus.
- Hinweiszeile („Samuel, du bist dran: Karte ziehen“) und Verlauf in der Seitenleiste.

## 6. Design
- Heller Look. Tisch hellblau (#cfe5f3 bis #e3f1fa) mit feiner Leinenstruktur aus zwei sehr dezenten Linienmustern. Kopfzeile und rechte Seitenleiste (320 px) fast weiss #f6fbfe, Rand #bcd7e8. Text #12324a, gedämpft #4f6f86.
- Akzente hellgrün: #a8e6bc mit Text #10381f für Buttons und den aktiven Schalter, #7fd99a als Leuchtrahmen für gültige Ziele, #4cc77a als Punkt „Du bist dran“.
- Layout: oben das Raster des Gegners (Karten 58×82), Mitte links die Ablage und rechts der Stapel, daneben die Karte „in der Hand“ (leicht schräg, grosser Schatten), unten das eigene Raster (Karten 84×118). Unter jedem Raster links der Name, rechts eine weisse Pille „Summe XX“ mit der Summe der offenen Karten, live aktualisiert. Bei mehreren Gegnern stehen deren Raster oben nebeneinander, kleiner.
- Seitenleiste: Schwierigkeit (Leicht/Mittel/Schwer), „Mit Freunden spielen“ mit Raum-Code und Button „Einladungslink kopieren“, Verlauf.
- Karten sollen wie echter Karton aussehen, nicht gezeichnet: weisser Rand (5 px) mit leichtem Verlauf #ffffff→#eef2f5, Ecken 8 px. Farbige Innenfläche mit weichem weissem Schein in der Mitte, Glanz von oben links und feiner diagonaler Kreuzstruktur. Doppelter Schatten (eng + weich). Jede Karte im Raster ist um −1,5° bis +1,5° zufällig gedreht.
- Grosse Zahl in der Mitte: Zilla Slab 700, #17191d, mit weissem Schein dahinter. Kleine weisse Ovale (26×18) oben links und unten rechts (180° gedreht) mit der Zahl. Negative Zahlen mit echtem Minuszeichen (−).
- Kartenfarben: −2/−1 violett #6e63c9 · 0 hellblau #3fb0e0 · 1–4 grün #5bb548 · 5–8 gelb #f3c623 · 9–12 rot #e2493f.
- Rückseite: schräger Regenbogen-Verlauf (violett → hellblau → grün → gelb → rot) mit Glanz und feiner Struktur, Schriftzug „SamuelJo“ in Weiss, schräg (−25°), mit leichtem Schatten.
- Keine Emojis. Buttons mindestens 44 px hoch. Auf dem Handy rutscht die Seitenleiste unter den Tisch, und die Karten werden kleiner.

## 7. KI-Gegner (ai.js)
- „Gegen Computer“: 1–3 KI-Gegner, Schwierigkeit wählbar.
- Leicht: zieht meist vom Stapel, tauscht nur bei grossen Verbesserungen, deckt zufällig auf.
- Mittel: nimmt die Ablage bei Werten ≤ 4 oder wenn eine Linie entsteht. Ersetzt die höchste offene Karte, legt Karten ≥ 9 ab. Deckt die letzte Karte nur auf, wenn sie wahrscheinlich die niedrigste Summe hat.
- Schwer: wie Mittel, zusätzlich merkt sie sich die Ablage, schätzt verdeckte Karten über den Erwartungswert der Restkarten, plant gezielt Linien und vermeidet es, Gegnern nützliche Karten auf die Ablage zu legen.
- KI-Züge mit 0,8–1,2 s Pause animieren.

## 8. Online-Multiplayer per Link (net.js, PeerJS)
- „Raum erstellen“ erzeugt einen 4-stelligen Code (A–Z, 2–9, ohne Verwechslungszeichen). Der Host registriert sich bei PeerJS mit der ID „samueljo-<CODE>“.
- Einladungslink: <Seiten-URL>?raum=<CODE>. Den Code kann man auch manuell eingeben.
- 2–4 Spieler, Lobby mit Namen, nur der Host startet. Freie Plätze kann der Host mit KI füllen.
- Der Host hält den gesamten Zustand und mischt. Clients senden nur Aktionen (drawDeck, takeDiscard, swap(index), discardAndFlip(index)). Der Host prüft jede Aktion und schickt jedem nur, was er sehen darf: keine Werte verdeckter Karten, keinen Stapelinhalt.
- Wiederverbinden über denselben Link. Verständliche Meldungen bei: Code nicht gefunden, Raum voll, Spiel läuft schon, Host hat das Spiel verlassen.

## 9. Prüfen, bevor du fertig bist
- Unit-Tests in Node ohne Abhängigkeiten: Linien (Spalten, Reihen, mehrere gleichzeitig), Spielende sobald alles aufgedeckt, Summen, Neumischen.
- Automatisch je ein komplettes Spiel KI gegen KI auf allen drei Stufen, ohne Fehler.
- Im Headless-Browser: Namenseingabe, ein Zug per Drag & Drop, Konsole ohne Fehler, Handy-Ansicht (390 px breit). Schau dir Screenshots an und vergleiche sie mit Bild 1.
- Multiplayer mit zwei Browserfenstern über die Live-URL testen.
- Zum Schluss: Spiel-URL, ein Beispiel-Einladungslink und eine kurze Liste, was getestet wurde.

---

## Spätere Wünsche (Verlauf)
- 15.12.: GitHub zunächst weglassen, erst lokal; dann schnelle Testversion nur gegen KI.
- 16.12.: Besser für 16:9-Bildschirm in Chrome.
- 16.12.: Saubere Umdreh-Animation beim Aufdecken und Tauschen; beim Tauschen erst umdrehen, dann auf die Ablage fliegen.
- 16.12.: Hand-Karte war grau bis zum Berühren – behoben.
- 16.12.: Projekt mit Kontext auf GitHub (privat, wie DRIFTSAMUEL), Sync zwischen Windows-PC und MacBook.
