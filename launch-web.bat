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

"%PYTHON_EXE%" -c "import fastapi, uvicorn" >nul 2>&1
if errorlevel 1 (
    echo.
    echo [Web] Missing Web Workstation dependencies ^(fastapi, uvicorn^).
    set "INSTALL_WEB=Y"
    set /p "INSTALL_WEB=Install them now? [Y/n]: "
    if /i "%INSTALL_WEB%"=="Y" (
        "%PYTHON_EXE%" -m pip install --retries 5 --timeout 30 fastapi "uvicorn[standard]"
        if errorlevel 1 (
            echo [Error] Failed to install web dependencies.
            pause
            popd
            exit /b 1
        )
    ) else (
        echo [Error] Cannot start Web Workstation without fastapi and uvicorn.
        pause
        popd
        exit /b 1
    )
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
