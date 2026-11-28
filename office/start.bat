@echo off
REM Starts Weekly Horse. Leave this window open; closing it stops the app.
cd /d "%~dp0\.."
if not defined WH_DATA_DIR set WH_DATA_DIR=%CD%\data
echo Weekly Horse is starting. Your data lives in %WH_DATA_DIR%
echo Open http://localhost:3000 here, or http://%COMPUTERNAME%:3000 from other computers in the office.
call npm run start:office
pause
