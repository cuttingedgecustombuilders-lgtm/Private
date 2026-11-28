@echo off
REM Makes Weekly Horse start by itself when the PC starts. Right-click, "Run as administrator".
schtasks /create /tn "Weekly Horse" /tr "\"%~dp0start-quiet.bat\"" /sc onstart /ru SYSTEM /rl HIGHEST /f
echo.
echo Done. Weekly Horse will start whenever this PC starts. To stop that, run:  schtasks /delete /tn "Weekly Horse" /f
pause
