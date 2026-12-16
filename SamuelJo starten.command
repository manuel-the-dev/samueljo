#!/bin/bash
# SamuelJo auf dem Mac starten (Doppelklick im Finder).
# Startet einen lokalen Server auf Port 8123 und oeffnet den Browser. Fenster offen lassen, solange gespielt wird.
cd "$(dirname "$0")"
(sleep 1; open "http://localhost:8123") &
python3 -m http.server 8123
