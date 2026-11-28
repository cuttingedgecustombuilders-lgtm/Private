@echo off
REM Lets other computers on the office network reach Weekly Horse (private networks only). Right-click, "Run as administrator".
netsh advfirewall firewall add rule name="Weekly Horse" dir=in action=allow protocol=TCP localport=3000 profile=private
echo.
echo Done. Other computers can now open http://%COMPUTERNAME%:3000
pause
