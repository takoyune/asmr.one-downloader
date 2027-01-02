@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul 2>&1
pushd "%~dp0"
title Installing ASMR.ONE Downloader...

where python >nul 2>&1
if errorlevel 1 (
    echo [Error] Python 3.10+ not found. Please install Python 3.10 or newer first.
    pause
    popd
    exit /b 1
)

python -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>&1
if errorlevel 1 (
    echo [Error] Python 3.10 or newer is required.
    pause
    popd
    exit /b 1
)

set "HAS_WEB=0"
if exist "server\main_server.py" if exist "web" set "HAS_WEB=1"

echo ========================================================
echo   ASMR.ONE Downloader - Setup
echo ========================================================
echo.

set "CHOICE=1"
if "%HAS_WEB%"=="1" (
    echo What do you want to install?
    echo   [1] Web Workstation + CLI  ^(recommended: includes fastapi, uvicorn + optional tools^)
    echo   [2] CLI / TUI only         ^(lightweight core downloader^)
    echo   [3] Custom optional        ^(choose optional features manually^)
    echo.
    set /p "CHOICE=Select option [1-3] (default 1): "
) else (
    echo Detected CLI-only package. What do you want to install?
    echo   [1] Core CLI / TUI only    ^(lightweight^)
    echo   [2] Core + all optional    ^(player, tagging, covers, proxies, DNS^)
    echo   [3] Custom optional        ^(choose optional features manually^)
    echo.
    set /p "CHOICE=Select option [1-3] (default 1): "
)

set "EXTRA_PKGS="
if "%HAS_WEB%"=="1" (
    if "%CHOICE%"=="1" set "EXTRA_PKGS=fastapi uvicorn[standard] pygame-ce mutagen pillow aiohttp_socks aiodns"
    if "%CHOICE%"=="3" call :select_custom
) else (
    if "%CHOICE%"=="2" set "EXTRA_PKGS=pygame-ce mutagen pillow aiohttp_socks aiodns"
    if "%CHOICE%"=="3" call :select_custom
)

echo.
echo [1/3] Creating virtual environment...
if not exist "venv\Scripts\python.exe" (
    python -m venv venv
    if errorlevel 1 (
        echo [Error] Failed to create virtual environment.
        pause
        popd
        exit /b 1
    )
) else (
    echo       Using existing venv\
)

set "PIP_EXE=%CD%\venv\Scripts\python.exe"
echo.
echo [2/3] Installing core dependencies (requirements.txt)...
"%PIP_EXE%" -m pip install --retries 5 --timeout 30 -r requirements.txt
if errorlevel 1 (
    echo [Error] Failed to install core dependencies. Check your network and try again.
    pause
    popd
    exit /b 1
)

if defined EXTRA_PKGS (
    echo.
    echo [3/3] Installing selected optional dependencies...
    echo       !EXTRA_PKGS!
    "%PIP_EXE%" -m pip install --retries 5 --timeout 30 !EXTRA_PKGS!
    if errorlevel 1 (
        echo [Warning] Some optional dependencies failed to install. You can retry later.
    )
) else (
    echo.
    echo [3/3] Skipping optional dependencies.
)

echo.
echo ========================================================
echo   Installation Complete!
echo ========================================================
if "%HAS_WEB%"=="1" (
    echo   Web UI:  double-click launch-web.bat
)
echo   CLI/TUI: run asmr.bat  ^(or .\asmr.ps1 in PowerShell^)
echo.
pause
popd
exit /b 0

:select_custom
echo.
echo Choose optional packages (Y = install, N = skip):
if "%HAS_WEB%"=="1" (
    set "ANS=Y"
    set /p "ANS=  - Web server (fastapi, uvicorn[standard]) [Y/n]: "
    if /i "!ANS!"=="Y" set "EXTRA_PKGS=!EXTRA_PKGS! fastapi uvicorn[standard]"
)
set "ANS=N"
set /p "ANS=  - Terminal audio player (pygame-ce) [y/N]: "
if /i "!ANS!"=="Y" set "EXTRA_PKGS=!EXTRA_PKGS! pygame-ce"
set "ANS=N"
set /p "ANS=  - Audio tagging & cover art (mutagen, pillow) [y/N]: "
if /i "!ANS!"=="Y" set "EXTRA_PKGS=!EXTRA_PKGS! mutagen pillow"
set "ANS=N"
set /p "ANS=  - SOCKS proxy & async DNS (aiohttp_socks, aiodns) [y/N]: "
if /i "!ANS!"=="Y" set "EXTRA_PKGS=!EXTRA_PKGS! aiohttp_socks aiodns"
exit /b 0
