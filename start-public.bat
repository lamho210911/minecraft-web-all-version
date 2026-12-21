@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Khong tim thay Node.js. Hay cai Node.js roi chay lai.
  pause
  exit /b 1
)
node server.mjs --public
if errorlevel 1 pause
