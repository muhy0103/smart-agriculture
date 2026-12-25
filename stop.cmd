@echo off
setlocal
set "PSModulePath="
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\farm.ps1" -Stop
if errorlevel 1 (
  pause
  exit /b 1
)
