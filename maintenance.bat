@echo off
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" scripts\maintenance.py
) else (
  py -3 scripts\maintenance.py
)
pause
