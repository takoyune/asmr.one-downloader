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

"%PYTHON_EXE%" "%~dp0main.py" %*
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" if "%~1"=="" (
    echo.
    echo [Error] ASMR.ONE Downloader exited with code %EXIT_CODE%.
    pause
)

popd
exit /b %EXIT_CODE%
