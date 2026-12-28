@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul 2>&1
pushd "%~dp0"

set "AUTO_YES=0"
for %%A in (%*) do (
    if /i "%%~A"=="--yes" set "AUTO_YES=1"
    if /i "%%~A"=="-y" set "AUTO_YES=1"
    if /i "%%~A"=="/y" set "AUTO_YES=1"
    if /i "%%~A"=="--silent" set "AUTO_YES=1"
)

echo ========================================================
echo   ASMR.ONE Downloader - Auto Updater
echo ========================================================
echo.

set "PYTHON_EXE=%CD%\venv\Scripts\python.exe"
if not exist "%PYTHON_EXE%" (
    where python >nul 2>&1
    if errorlevel 1 (
        echo [Error] Python 3.10+ was not found in PATH and venv\ does not exist.
        if "!AUTO_YES!"=="0" pause
        popd
        exit /b 1
    )
    echo [Setup] Creating virtual environment in venv\ ...
    python -m venv venv
    if errorlevel 1 (
        echo [Error] Failed to create virtual environment.
        if "!AUTO_YES!"=="0" pause
        popd
        exit /b 1
    )
)

REM Parse update + post-update pipeline in one parenthesized block so overwriting
REM update.bat mid-run does not corrupt cmd.exe byte offsets.
(
    powershell -NoProfile -Command "$d = '.update_backup\' + (Get-Date -Format 'yyyyMMdd-HHmmss'); $created = $false; foreach ($f in 'config.json','history.db') { if (Test-Path $f) { if (-not $created) { New-Item -ItemType Directory -Force -Path $d | Out-Null; $created = $true }; Copy-Item $f $d -Force } }; if ($created) { Write-Host ('[Backup] Snapshot saved to ' + $d) } else { Write-Host '[Backup] No existing config.json or history.db to snapshot.' }"
    echo.

    set "UPDATE_FAILED=0"
    set "USE_GIT=0"
    if exist ".git" (
        where git >nul 2>&1
        if not errorlevel 1 set "USE_GIT=1"
    )

    if "!USE_GIT!"=="1" (
        echo [Mode] Git repository detected. Fetching tags and updates from origin...
        git fetch --tags --prune origin
        if errorlevel 1 (
            echo [Error] Failed to reach origin. Check your network/proxy settings.
            set "UPDATE_FAILED=1"
        ) else (
            set "LATEST_TAG="
            for /f "delims=" %%T in ('git tag -l "v*" --sort=-v:refname') do (
                if not defined LATEST_TAG set "LATEST_TAG=%%T"
            )
            if defined LATEST_TAG (
                echo [Info] Latest published release tag: !LATEST_TAG!
            )

            set "DIRTY_TREE="
            for /f "delims=" %%S in ('git status --porcelain --untracked-files=no') do set "DIRTY_TREE=1"

            if defined DIRTY_TREE (
                echo [Warn] Tracked local modifications detected in git working tree.
                echo [Warn] Skipping destructive pull. Commit or stash your edits before running git pull.
            ) else (
                set "CUR_BRANCH="
                for /f "delims=" %%B in ('git rev-parse --abbrev-ref HEAD') do set "CUR_BRANCH=%%B"
                if /i "!CUR_BRANCH!"=="HEAD" (
                    if defined LATEST_TAG (
                        echo [Update] Checking out newest published tag !LATEST_TAG! ...
                        git checkout "!LATEST_TAG!"
                    ) else (
                        echo [Update] Switching to origin/main ...
                        git checkout -B main origin/main
                    )
                ) else (
                    echo [Update] Pulling latest commits from origin/!CUR_BRANCH! ...
                    git pull --ff-only origin "!CUR_BRANCH!"
                    if errorlevel 1 (
                        if defined LATEST_TAG (
                            echo [Warn] Fast-forward pull failed; trying tag !LATEST_TAG! ...
                            git merge --ff-only "!LATEST_TAG!"
                        )
                    )
                )
            )
        )
    ) else (
        echo [Mode] Standalone release install detected. Checking GitHub Releases...
        if "!AUTO_YES!"=="1" (
            "!PYTHON_EXE!" main.py update --yes
        ) else (
            "!PYTHON_EXE!" main.py update
        )
        if errorlevel 1 (
            set "UPDATE_FAILED=1"
        )
    )

    if "!UPDATE_FAILED!"=="1" (
        echo.
        echo [Error] Update step failed. Backups remain intact in .update_backup\
        if "!AUTO_YES!"=="0" pause
        popd
        exit /b 1
    )

    echo.
    echo [Deps] Refreshing core Python packages...
    "!PYTHON_EXE!" -m pip install -r requirements.txt --upgrade-strategy only-if-needed --quiet
    if exist "requirements-optional.txt" (
        echo [Deps] Refreshing Web Workstation and optional media packages...
        "!PYTHON_EXE!" -m pip install -r requirements-optional.txt --upgrade-strategy only-if-needed --quiet
    )

    if "!USE_GIT!"=="1" if exist "web\package.json" (
        where npm >nul 2>&1
        if not errorlevel 1 (
            echo [Web] Rebuilding React Web UI bundle in web\dist\ ...
            pushd web
            call npm ci --no-audit --no-fund
            if errorlevel 1 call npm install --no-audit --no-fund
            call npm run build
            popd
        ) else (
            echo [Info] npm not found in PATH; skipping web UI build.
            echo [Info] Install Node.js or download the GitHub Release ZIP for pre-built web\dist\.
        )
    )

    echo.
    echo [Verify] Installed version:
    "!PYTHON_EXE!" main.py --version
    echo.
    echo ========================================================
    echo   Update complete! Backups stored in .update_backup\
    echo ========================================================

    if "!AUTO_YES!"=="0" (
        echo.
        set /p "LAUNCH_CHOICE=Launch Web Workstation now? [y/N]: "
        if /i "!LAUNCH_CHOICE!"=="y" (
            call "%~dp0launch-web.bat"
        )
    )

    popd
    exit /b 0
)
