@echo off
cd /d "%~dp0"
title PRIEVIDZA - server hry (nechaj otvorene)
where node >nul 2>nul || (echo Chyba program Node.js. Nainstaluj ho z https://nodejs.org a spusti hru znova. & pause & exit /b 1)
if not exist node_modules call npm install
if not exist dist\index.html call npx vite build
start "" /b cmd /c "%SystemRoot%\System32\timeout.exe /t 2 /nobreak >nul & start msedge --app=http://localhost:8090 --start-fullscreen"
node server\server.mjs
pause
