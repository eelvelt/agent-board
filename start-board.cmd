@echo off
rem Double-click this file to start the agent board.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-board.ps1"
if errorlevel 1 pause
