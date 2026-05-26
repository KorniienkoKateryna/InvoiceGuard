@echo off
setlocal
cd /d "%~dp0"
echo ================================================
echo  InvoiceGuard - Clear Database
echo ================================================
echo.
echo  WARNING: this permanently deletes ALL data from the database:
echo    users, vendors, invoices and audit logs.
echo  After clearing you can run seed.bat to add fresh test data.
echo.
set /p confirm="Type YES to confirm: "
if /i not "%confirm%"=="YES" goto cancel

echo.
echo [..] Clearing database...
node -e "require('./server/node_modules/dotenv').config({path:'./server/.env'});const m=require('./server/node_modules/mongoose');m.connect(process.env.MONGODB_URI||'mongodb://localhost:27017/invoiceguard').then(async()=>{const c=['users','vendors','invoices','auditlogs'];let total=0;for(const n of c){try{const r=await m.connection.db.collection(n).deleteMany({});total+=r.deletedCount||0}catch(e){}}console.log('[OK] Database cleared ('+total+' documents removed)');await m.disconnect();process.exit(0)}).catch(e=>{console.log('[ERROR] '+e.message);process.exit(1)})"
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to clear database. Is MongoDB running?
    pause
    exit /b 1
)

REM --- clear log files ---
del /q "server\logs\*.log" 2>nul

echo.
echo [OK] Done. Run seed.bat to populate fresh test data.
echo.
pause
exit /b 0

:cancel
echo.
echo Cancelled - no data was deleted.
echo.
pause
