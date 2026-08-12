@echo off
title Bambi's Big Heist
cd /d "%~dp0"
echo Starting Bambi's Big Heist...
echo Your browser will open automatically once the server is ready.
echo Close this window to stop the game.
echo.

where node >nul 2>nul
if %errorlevel%==0 (
    node "node_modules\vite\bin\vite.js" --open
) else (
    "C:\Program Files\nodejs\node.exe" "node_modules\vite\bin\vite.js" --open
)

pause
