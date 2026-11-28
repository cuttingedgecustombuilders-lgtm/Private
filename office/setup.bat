@echo off
REM Weekly Horse: one-time setup on the office PC. Double-click this file.
cd /d "%~dp0\.."
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version from https://nodejs.org then run this again.
  pause & exit /b 1
)
node -e "const[a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 (
  echo Your Node.js is too old. Weekly Horse needs Node.js 22.13 or newer. Install the current LTS from https://nodejs.org
  pause & exit /b 1
)
echo Installing...
call npm ci --no-audit --no-fund
if errorlevel 1 ( echo Install failed. & pause & exit /b 1 )
echo Building...
call npm run build:office
if errorlevel 1 ( echo Build failed. & pause & exit /b 1 )
echo.
echo Done. Run start.bat to start Weekly Horse, then open http://localhost:3000 in a browser.
echo The first person to open it creates the admin account.
pause
