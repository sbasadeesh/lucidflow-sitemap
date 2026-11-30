@echo off
cd /d "%~dp0"
start "Backend" node src/server.js
timeout /t 2 /nobreak
node test-api.js
taskkill /IM node.exe /F >nul 2>&1
