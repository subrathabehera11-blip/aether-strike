@echo off
title AETHER STRIKE - Local Flight Server
cd /d "%~dp0"
echo.
echo  ============================================================
echo   AETHER STRIKE - 3D Starfighter Combat Server
echo   Local Play : http://127.0.0.1:5000
echo   Showcase   : http://127.0.0.1:5000/website
echo   Live Board : http://127.0.0.1:5000/display
echo   Admin PIN  : 2026
echo  ============================================================
echo.
start "" http://127.0.0.1:5000
python app.py
pause
