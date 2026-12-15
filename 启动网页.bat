@echo off
setlocal
cd /d "%~dp0"

set "PYTHON=py"
where py >nul 2>nul
if errorlevel 1 (
  where python >nul 2>nul
  if errorlevel 1 (
    echo Python was not found. Install Python, then double-click this file again.
    pause
    exit /b 1
  )
  set "PYTHON=python"
)

start "" powershell.exe -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:8000'"
%PYTHON% -m http.server 8000

echo.
echo The local web server has stopped.
pause
