@echo off
setlocal
chcp 65001 >nul 2>&1
pushd "%~dp0"

set "PYTHON_EXE=%CD%\venv\Scripts\python.exe"
if not exist "%PYTHON_EXE%" (
    where python >nul 2>&1
    if errorlevel 1 (
        echo [Error] Python 3.10+ not found and venv\ does not exist. Run setup.bat first.
        pause
        popd
        exit /b 1
    )
    set "PYTHON_EXE=python"
)

if not exist "web\dist\index.html" if exist "web\package.json" (
    where npm >nul 2>&1
    if not errorlevel 1 (
        echo [Web] First-time web bundle missing; building web\dist\ ...
        pushd web
        call npm ci --no-audit --no-fund
        if errorlevel 1 call npm install --no-audit --no-fund
        call npm run build
        popd
    )
)

echo Launching ASMR.ONE Downloader Web Workstation...
"%PYTHON_EXE%" main.py web %*
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
    echo.
    echo [Error] Web Workstation exited with code %EXIT_CODE%.
    pause
)

popd
exit /b %EXIT_CODE%
