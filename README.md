# SamuelJo

Browser-Kartenspiel mit eigener Grafik (Regeln ähnlich wie Skyjo). Reines HTML/CSS/JS, kein Build-Step.

**Spielen:** https://manuel-the-dev.github.io/samueljo/ · Einladungslink-Beispiel: `https://manuel-the-dev.github.io/samueljo/?raum=K7QF`

## Regeln
- 150 Karten: −2 ×5, −1 ×10, 0 ×15, 1 bis 12 je ×10.
- Jeder hat 12 verdeckte Karten (3 Reihen × 4 Spalten) und deckt zu Beginn 2 auf. Die höhere Summe beginnt.
- Ein Zug: Karte vom Stapel ziehen und mit einer eigenen tauschen **oder** ablegen und eine verdeckte Karte aufdecken.
  Oder die oberste Ablagekarte nehmen und zwingend tauschen.
- Linien: Eine Spalte mit 3 gleichen offenen Karten oder eine Reihe mit 4 gleichen verschwindet.
  Fehlen in einer Reihe oder Spalte schon Karten, reicht es, wenn alle übrigen (mindestens 2) gleich sind.
- Sobald jemand alle Karten aufgedeckt hat, ist das Spiel vorbei. Die niedrigste Summe gewinnt.
- Ist der Stapel leer, wird die Ablage (ausser der obersten Karte) neu gemischt.

## Auf dem iPhone
1. In Safari https://manuel-the-dev.github.io/samueljo/ öffnen.
2. Teilen-Knopf → „Zum Home-Bildschirm“. SamuelJo startet dann wie eine App, im Vollbild mit eigenem Icon.
3. Hochformat verwenden; der ganze Tisch passt ohne Scrollen auf den Bildschirm. Schwierigkeit, Online und Verlauf liegen darunter.
Hinweis: Die Home-Bildschirm-App hat einen eigenen Speicher; der Name muss dort einmal neu eingegeben werden.

## Mit Freunden spielen (online)
1. Menü → „Online mit Freunden“ → „Raum erstellen“. Du bekommst einen 4-stelligen Code.
2. Schick deinen Freunden den Code oder den Einladungslink (am Computer „Einladungslink kopieren“, auf dem Handy „Einladung teilen“ → WhatsApp, Nachrichten …).
3. Freunde öffnen den Link (oder geben den Code ein) und tippen ihren Namen ein – sie erscheinen in deiner Lobby.
4. Freie Plätze kannst du mit Computer-Gegnern füllen, dann „Spiel starten“. Zu zweit ohne Computer geht auch (2–4 Spieler).

Die Verbindung läuft über einen kostenlosen öffentlichen Nachrichten-Dienst (MQTT über eine sichere WebSocket-Verbindung,
HiveMQ, als Ersatz EMQX). Das klappt in jedem WLAN und im Mobilfunk; es braucht keinen eigenen Server.
Verliert jemand die Verbindung, wartet das Spiel, bis er über denselben Link zurückkommt.

## Starten
ES-Module brauchen einen kleinen lokalen Server (Doppelklick auf `index.html` reicht nicht).

### Windows
Doppelklick auf **SamuelJo starten.bat** (braucht Python). Öffnet http://localhost:8123.

### Mac
1. Projekt holen: in Claude Code (Desktop-App) dieses Repo öffnen, oder im Terminal:
   `git clone https://github.com/manuel-the-dev/samueljo.git`
2. Einmalig ausführbar machen: `chmod +x "SamuelJo starten.command"`
3. Doppelklick auf **SamuelJo starten.command** (nutzt `python3`, ist auf dem Mac vorhanden).
   Falls macOS meckert: Rechtsklick → Öffnen.

## Weiterarbeiten (PC und Mac)
Vor dem Arbeiten: neuesten Stand holen (`git pull`). Danach: Änderungen hochladen (`git add -A`, `git commit`, `git push`).
In Claude Code reicht: „hol den neuesten Stand“ bzw. „lade meine Änderungen hoch“.

## Tests
`node tests/run.mjs` – Linien, Neumischen, Kartenzahl und je 20 komplette KI-Spiele auf allen Stufen.

## Entscheidungen
- KI-Namen: „Computer“ (ein Gegner) bzw. „Computer“, „Robi“, „Kalkulus“.
- Die Schwierigkeit in der Seitenleiste gilt sofort für alle KI-Gegner.
- Bei Spielende werden die Karten aufgedeckt, Linien zählen dann nicht mehr nachträglich.
- Breitbild-Layout: Ablage/Stapel/Hand links neben dem eigenen Raster, damit auf 16:9 nichts gescrollt werden muss.
- Repo ist öffentlich, damit GitHub Pages kostenlos läuft (seit 17.12.2026). Fotos der Original-Karten sind bewusst nicht im Repo.
- Änderungen auf `main` sind nach ca. 1 Minute live.
- Online: Der Host hält den Spielzustand und prüft alle Züge; andere sehen keine verdeckten Werte.
- Raum-Codes ohne I, O, 0 und 1, damit nichts verwechselt wird.
- Online-Verbindung über MQTT statt PeerJS (17.12.2026): Direktverbindungen (WebRTC) scheiterten zwischen zwei Geräten
  (Schul-WLAN, Mobilfunk), und die kostenlosen Relay-Server (TURN) von PeerJS und anderen funktionieren nicht.
  Die öffentlichen Dienste sind ohne Konto nutzbar; wer den Raum-Code kennt, könnte mitlesen – gesendet wird aber nur,
  was die Spieler ohnehin sehen.
