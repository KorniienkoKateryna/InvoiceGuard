@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ================================================
echo    InvoiceGuard - System Startup
echo ================================================
echo.

REM --- Check Node.js ---
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js not found!
    echo         Download from https://nodejs.org
    pause
    exit /b 1
)
for /f "tokens=*" %%i in ('node -v') do set NODE_VER=%%i
echo [OK] Node.js %NODE_VER%

REM --- Create .env if missing (must exist before the DB check) ---
if not exist server\.env (
    echo [INFO] Creating default server\.env ...
    (
        echo PORT=5000
        echo NODE_ENV=development
        echo SESSION_SECRET=invoiceguard-local-secret-2026
        echo MONGODB_URI=mongodb://localhost:27017/invoiceguard
    ) > server\.env
)

REM --- Check MongoDB (uses real URI from server\.env; non-blocking) ---
echo [..] Checking MongoDB connection...
node -e "let m;try{require('./server/node_modules/dotenv').config({path:'./server/.env'});m=require('./server/node_modules/mongoose')}catch(e){console.log('[INFO] Skipping DB check (dependencies not installed yet)');process.exit(0)};const uri=process.env.MONGODB_URI||'mongodb://localhost:27017/invoiceguard';m.connect(uri,{serverSelectionTimeoutMS:5000}).then(()=>{console.log('[OK] MongoDB connected');return m.disconnect()}).then(()=>process.exit(0)).catch(e=>{console.log('[WARN] MongoDB: '+e.message);process.exit(1)})"
if %errorlevel% neq 0 (
    echo.
    echo [WARN] Could not confirm a MongoDB connection.
    echo        - Local MongoDB: make sure the service is running:
    echo            net start MongoDB   ^(run as Administrator^)
    echo        - MongoDB Atlas: check MONGODB_URI in server\.env
    echo.
    echo        Startup will CONTINUE anyway - the server window below
    echo        will show the real connection result.
    echo.
)

REM --- Sync server dependencies (npm install is idempotent: fast if nothing missing, ---
REM --- and self-heals any packages that were added to package.json later) ---
echo [1/2] Syncing server dependencies...
cd /d "%~dp0server"
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Server npm install failed
    cd /d "%~dp0"
    pause
    exit /b 1
)
cd /d "%~dp0"

REM --- Sync client dependencies ---
echo [2/2] Syncing client dependencies...
cd /d "%~dp0client"
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Client npm install failed
    cd /d "%~dp0"
    pause
    exit /b 1
)
cd /d "%~dp0"

REM --- Check if seed data exists ---
echo [..] Checking database...
node -e "try{require('./server/node_modules/dotenv').config({path:'./server/.env'})}catch(e){};const m=require('./server/node_modules/mongoose');m.connect(process.env.MONGODB_URI||'mongodb://localhost:27017/invoiceguard',{serverSelectionTimeoutMS:5000}).then(async()=>{const c=await m.connection.db.collection('users').countDocuments();console.log(c>0?'[OK] Database has data':'[INFO] Database is empty - run seed.bat to add test data');await m.disconnect()}).catch(()=>{}).finally(()=>process.exit())"

echo.
echo ================================================
echo  Server API:  http://localhost:5000
echo  Client UI:   http://localhost:3000
echo  Login:       demo@invoiceguard.ua / demo123
echo ================================================
echo.
echo  Ctrl+C in each window to stop
echo ================================================
echo.

REM --- Launch server ---
start "InvoiceGuard-Server" cmd /k "cd /d "%~dp0server" && node index.js"
echo [OK] Server starting...

REM --- Wait for server ---
timeout /t 3 /nobreak >nul

REM --- Launch client (Vite) ---
start "InvoiceGuard-Client" cmd /k "cd /d "%~dp0client" && node node_modules\vite\bin\vite.js --port 3000 --open"
echo [OK] Client starting...

echo.
echo Both services launched. Browser will open automatically.
echo.
pause
