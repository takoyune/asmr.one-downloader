#!/usr/bin/env bash
set -e
printf '\033]0;%s\007' "Installing ASMR.ONE Downloader..."
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1

PYTHON_BIN="$(command -v python3 || command -v python)"
if [[ -z "$PYTHON_BIN" ]] || ! "$PYTHON_BIN" -c 'import sys; sys.exit(sys.version_info < (3, 10))'; then
    echo "[Error] Python 3.10+ not found. Please install Python 3.10 or newer." >&2
    exit 1
fi

HAS_WEB=0
if [[ -f "$PWD/server/main_server.py" && -d "$PWD/web" ]]; then
    HAS_WEB=1
fi

echo "========================================================"
echo "  ASMR.ONE Downloader - Setup"
echo "========================================================"
echo ""

EXTRA_PKGS=()
CHOICE="1"

ask_custom() {
    echo ""
    echo "Choose optional packages (y = install, n = skip):"
    if [[ "$HAS_WEB" -eq 1 ]]; then
        read -r -p "  - Web server (fastapi, uvicorn[standard]) [Y/n]: " ans
        if [[ -z "$ans" || "$ans" =~ ^[Yy]$ ]]; then
            EXTRA_PKGS+=("fastapi" "uvicorn[standard]")
        fi
    fi
    read -r -p "  - Terminal audio player (pygame-ce) [y/N]: " ans
    [[ "$ans" =~ ^[Yy]$ ]] && EXTRA_PKGS+=("pygame-ce")
    read -r -p "  - Audio tagging & cover art (mutagen, pillow) [y/N]: " ans
    [[ "$ans" =~ ^[Yy]$ ]] && EXTRA_PKGS+=("mutagen" "pillow")
    read -r -p "  - SOCKS proxy & async DNS (aiohttp_socks, aiodns) [y/N]: " ans
    [[ "$ans" =~ ^[Yy]$ ]] && EXTRA_PKGS+=("aiohttp_socks" "aiodns")
}

if [[ -t 0 ]]; then
    if [[ "$HAS_WEB" -eq 1 ]]; then
        echo "What do you want to install?"
        echo "  [1] Web Workstation + CLI  (recommended: includes fastapi, uvicorn + optional tools)"
        echo "  [2] CLI / TUI only         (lightweight core downloader)"
        echo "  [3] Custom optional        (choose optional features manually)"
        echo ""
        read -r -p "Select option [1-3] (default 1): " CHOICE
        CHOICE="${CHOICE:-1}"
        case "$CHOICE" in
            1) EXTRA_PKGS=("fastapi" "uvicorn[standard]" "pygame-ce" "mutagen" "pillow" "aiohttp_socks" "aiodns") ;;
            2) EXTRA_PKGS=() ;;
            3) ask_custom ;;
        esac
    else
        echo "Detected CLI-only package. What do you want to install?"
        echo "  [1] Core CLI / TUI only    (lightweight)"
        echo "  [2] Core + all optional    (player, tagging, covers, proxies, DNS)"
        echo "  [3] Custom optional        (choose optional features manually)"
        echo ""
        read -r -p "Select option [1-3] (default 1): " CHOICE
        CHOICE="${CHOICE:-1}"
        case "$CHOICE" in
            2) EXTRA_PKGS=("pygame-ce" "mutagen" "pillow" "aiohttp_socks" "aiodns") ;;
            3) ask_custom ;;
            *) EXTRA_PKGS=() ;;
        esac
    fi
elif [[ "$HAS_WEB" -eq 1 ]]; then
    EXTRA_PKGS=("fastapi" "uvicorn[standard]")
fi

echo ""
echo "[1/3] Creating virtual environment..."
if [[ ! -x "$PWD/venv/bin/python" ]]; then
    "$PYTHON_BIN" -m venv "$PWD/venv"
else
    echo "      Using existing venv/"
fi

echo ""
echo "[2/3] Installing core dependencies (requirements.txt)..."
"$PWD/venv/bin/python" -m pip install --retries 5 --timeout 30 -r "$PWD/requirements.txt"

if [[ ${#EXTRA_PKGS[@]} -gt 0 ]]; then
    echo ""
    echo "[3/3] Installing selected optional dependencies..."
    echo "      ${EXTRA_PKGS[*]}"
    "$PWD/venv/bin/python" -m pip install --retries 5 --timeout 30 "${EXTRA_PKGS[@]}" || \
        echo "[Warning] Some optional dependencies failed to install. You can retry later."
else
    echo ""
    echo "[3/3] Skipping optional dependencies."
fi

echo ""
echo "========================================================"
echo "  Installation Complete!"
echo "========================================================"
if [[ "$HAS_WEB" -eq 1 ]]; then
    echo "  Web UI:  ./launch-web.sh"
fi
echo "  CLI/TUI: ./asmr"
if [[ -t 0 ]]; then
    read -n 1 -s -r -p "Press any key to continue..."
    echo
fi
