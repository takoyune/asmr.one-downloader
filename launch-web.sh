#!/usr/bin/env bash
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1

PYTHON_BIN="$PWD/venv/bin/python"
if [[ ! -x "$PYTHON_BIN" ]]; then
    PYTHON_BIN="$(command -v python3 || command -v python)"
fi

if [[ -z "$PYTHON_BIN" ]] || ! "$PYTHON_BIN" -c 'import sys; sys.exit(sys.version_info < (3, 10))'; then
    echo "[Error] Python 3.10+ not found. Run ./setup.sh first." >&2
    exit 1
fi

if ! "$PYTHON_BIN" -c 'import fastapi, uvicorn' >/dev/null 2>&1; then
    echo "[Web] Missing Web Workstation dependencies (fastapi, uvicorn)."
    if [[ -t 0 ]]; then
        read -r -p "Install them now? [Y/n]: " ans
        if [[ -z "$ans" || "$ans" =~ ^[Yy]$ ]]; then
            "$PYTHON_BIN" -m pip install --retries 5 --timeout 30 fastapi "uvicorn[standard]" || exit 1
        else
            echo "[Error] Cannot start Web Workstation without fastapi and uvicorn." >&2
            exit 1
        fi
    else
        echo "Run: $PYTHON_BIN -m pip install fastapi 'uvicorn[standard]'" >&2
        exit 1
    fi
fi

if [[ ! -r "$PWD/web/dist/index.html" && -r "$PWD/web/package.json" ]] && command -v npm >/dev/null 2>&1; then
    (
        echo "[Web] First-time web bundle missing; building web/dist/ ..."
        cd "$PWD/web" || exit 1
        (npm ci --no-audit --no-fund || npm install --no-audit --no-fund) && npm run build
    )
fi

echo "Launching ASMR.ONE Downloader Web Workstation..."
"$PYTHON_BIN" "$PWD/main.py" web "$@"
code=$?
(( code != 0 )) && echo "Program exited with code $code." >&2
exit "$code"
