@echo off
setlocal
cd /d "%~dp0"
echo ================================================
echo  InvoiceGuard - Database Seeder
echo ================================================
echo.
echo  Creates a realistic dataset for the last 6 months:
echo    - 4 users with roles:
echo        demo@invoiceguard.ua  / demo123   (Administrator)
echo        chief@invoiceguard.ua / chief123  (Head accountant)
echo        buh@invoiceguard.ua   / buh123    (Accountant)
echo        buh2@invoiceguard.ua  / buh123    (Accountant)
echo    - 12 vendors (suppliers)
echo    - ~110 invoices spread over 6 months, WITH full change history
echo      (created - reviewed - approved - paid / rejected: who and when)
echo.
echo  NOTE: existing data will be replaced.
echo.

cd /d "%~dp0server"
node seed.js
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Seeding failed! Make sure MongoDB is running.
    cd /d "%~dp0"
    pause
    exit /b 1
)
cd /d "%~dp0"

echo.
echo [OK] Test data created. Open http://localhost:3000 and login as:
echo     Administrator:   demo@invoiceguard.ua  / demo123
echo     Head accountant: chief@invoiceguard.ua / chief123
echo     Accountant:      buh@invoiceguard.ua   / buh123
echo.
pause
