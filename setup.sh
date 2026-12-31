#!/usr/bin/env bash
set -e
printf '\033]0;%s\007' "Installing ASMR.ONE Downloader..."
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1

PYTHON_BIN="$(command -v python3 || command -v python)"
if [[ -z "$PYTHON_BIN" ]] || ! "$PYTHON_BIN" -c 'import sys; sys.exit(sys.version_info < (3, 10))'; then
    echo "[Error] Python 3.10+ not found. Please install Python 3.10 or newer." >&2
    exit 1
fi

echo "Creating Virtual Environment..."
"$PYTHON_BIN" -m venv "$PWD/venv"

echo ""
echo "Installing Requirements (This might take a minute)..."
"$PWD/venv/bin/pip" install -r "$PWD/requirements.txt"

echo ""
echo "Installation Complete!"
echo "You can now run ./asmr or ./launch-web.sh"
if [[ -t 0 ]]; then
    read -n 1 -s -r -p "Press any key to continue..."
    echo
fi
