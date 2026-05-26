@echo off
echo ================================================
echo  InvoiceGuard - Stop All Services
echo ================================================
echo.

taskkill /FI "WINDOWTITLE eq InvoiceGuard-Server" /T /F >nul 2>nul
taskkill /FI "WINDOWTITLE eq InvoiceGuard-Client" /T /F >nul 2>nul

REM Also kill any orphan node processes on our ports
for /f "tokens=5" %%p in ('netstat -aon ^| findstr ":5000" ^| findstr "LISTENING"') do (
    taskkill /PID %%p /F >nul 2>nul
)
for /f "tokens=5" %%p in ('netstat -aon ^| findstr ":3000" ^| findstr "LISTENING"') do (
    taskkill /PID %%p /F >nul 2>nul
)

echo [OK] All InvoiceGuard services stopped.
echo.
pause
