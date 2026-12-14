@echo off
cd /d "%~dp0"
".venv\Scripts\python.exe" scripts\export_project.py "FuelScope-review-%RANDOM%-%RANDOM%.zip"
if errorlevel 1 echo No verified export. Check the source and setup before sharing.
pause
