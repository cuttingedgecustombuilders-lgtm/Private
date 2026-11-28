@echo off
cd /d "%~dp0\.."
if not defined WH_DATA_DIR set WH_DATA_DIR=%CD%\data
call npm run start:office >> "%CD%\weekly-horse.log" 2>&1
