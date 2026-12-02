@echo off
echo Adding firewall rules for AR Interior Designer dev server...
netsh advfirewall firewall add rule name="Vite Dev 5173" dir=in action=allow protocol=TCP localport=5173
netsh advfirewall firewall add rule name="Backend Dev 5000" dir=in action=allow protocol=TCP localport=5000
echo.
echo Done! Both ports 5173 and 5000 are now open.
pause
