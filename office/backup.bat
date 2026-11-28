@echo off
REM Copies the database to the backups folder (or to the folder you pass in), keeping the newest 14 copies.
cd /d "%~dp0\.."
if not defined WH_DATA_DIR set WH_DATA_DIR=%CD%\data
set DEST=%~1
if "%DEST%"=="" set DEST=%CD%\backups
node scripts\backup.mjs "%WH_DATA_DIR%" "%DEST%"
if errorlevel 1 ( echo Backup failed. & exit /b 1 )
