@echo off
rem Start CyberKavach AI
rem Usage: start.bat          (port 5000, default)
rem        start.bat 5001     (use any other port)

setlocal
cd /d "%~dp0"

rem Pick the port: first argument, otherwise 5000
set PORT=5000
if not "%~1"=="" set PORT=%~1

echo ============================================
echo   CyberKavach AI
echo   Folder : %CD%
echo   Port   : %PORT%
echo   URL    : http://127.0.0.1:%PORT%
echo ============================================
echo.

if not exist ".venv\Scripts\python.exe" (
    echo [SETUP] Creating virtual environment ...
    python -m venv .venv
    if not exist ".venv\Scripts\python.exe" (
        echo [ERROR] Could not create .venv. Is Python installed and on PATH?
        echo         Install from https://www.python.org/downloads/ ^(tick "Add to PATH"^)
        pause
        exit /b 1
    )
)

if not exist ".venv\Scripts\flask" (
    echo [SETUP] Installing requirements ...
    ".venv\Scripts\python.exe" -m pip install -q -r requirements.txt
)

if not exist "frontend\dist\index.html" (
    echo [WARN] Frontend not built. Building now...
    cd frontend
    if not exist "node_modules" call npm install
    call npm run build
    cd ..
)

echo Starting server on http://127.0.0.1:%PORT% ...
echo (It will open in your browser in a few seconds.)
echo.

rem Give the server time to start, then open the browser
start "" /min cmd /c "timeout /t 6 /nobreak >nul & start http://127.0.0.1:%PORT%"

".venv\Scripts\python.exe" run.py

endlocal
