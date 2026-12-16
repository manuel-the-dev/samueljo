@echo off
rem SamuelJo starten: lokaler Server auf Port 8123 und Browser oeffnen
cd /d "%~dp0"
start "" http://localhost:8123
python -m http.server 8123
