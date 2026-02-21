@echo off
title Claude Electron Agent & UI

:: Set the current directory to where this script is located
cd /d "%~dp0"

:: Add the bundled Node.js 18 to the path so it is definitely used
set PATH=%~dp0node-v18.20.5-win-x64;%PATH%

:: Execute the Node process manager (loads .env from project root)
node start.js

:: Keep window open if something crashes immediately
pause
