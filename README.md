<div align="center">
  <h1>ASMR.ONE Downloader</h1>
  <p><strong>A local-first Web Workstation and async CLI/TUI downloader for <a href="https://asmr.one">ASMR.ONE</a> — resumable, multilingual, and auto-updatable.</strong></p>

  [![Version](https://img.shields.io/badge/version-2.0.10-blueviolet.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/releases)
  [![Python](https://img.shields.io/badge/python-3.10+-blue.svg?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
  [![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
  [![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey.svg?style=for-the-badge)](#requirements)
  [![CI](https://github.com/takoyune/asmr.one-downloader/actions/workflows/ci.yml/badge.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/actions/workflows/ci.yml)

  <p>
    <a href="https://ko-fi.com/takoyune"><img src="docs/assets/kofi-badge.svg" alt="Support on Ko-fi" height="36"></a>
    &nbsp;
    <a href="https://github.com/sponsors/takoyune"><img src="docs/assets/github-sponsors-badge.svg" alt="Sponsor on GitHub" height="36"></a>
  </p>
</div>

<p align="center">
  <a href="README.md">English</a> •
  <a href="docs/README_ja.md">日本語</a> •
  <a href="docs/README_zh-CN.md">简体中文</a> •
  <a href="docs/README_zh-TW.md">繁體中文</a> •
  <a href="docs/README_ko.md">한국어</a>
</p>

---

## Preview

| Discover & Query Composer | Download & Live Queue |
|:---:|:---:|
| ![ASMR.ONE Discover & Query Composer](docs/screenshots/web-discover.png) | ![ASMR.ONE Download & Queue](docs/screenshots/web-download.png) |

| Tools & Audio Mastering | Translate Web Bridge & Settings |
|:---:|:---:|
| ![ASMR.ONE Tools & Transcoder](docs/screenshots/web-tools.png) | ![Translate Web Extension & Settings](docs/screenshots/web-extension.png) |

---

## Features

- **Web Workstation (`FastAPI` + `React` + `SQLite`)** — Discover catalog, manage downloads with live WebSocket progress, browse your local library, stream audio with synced `.lrc`/`.vtt`/`.srt` lyrics, and jump back to the active work from the player bar.
- **Query Composer & 4-Language UI** — Switch seamlessly between `EN`, `日本語`, `简体中文`, and `繁體中文`. Build `$tagw:`, `$va:`, `$circle:`, `$rate:`, `$age:`, and `$-...$` exclusion queries visually, filter with **All / General (SFW) / R15 / R18**, and hover any tag for a native localized short description.
- **DLsite Metadata Enrichment** — Fetches store titles, series, pricing/discounts, synopses, and sample galleries for `RJ` / `VJ` / `BJ` codes (also accepts pasted `dlsite.com/.../product_id/...` URLs).
- **Library Management & Online Compare** — Track `Unheard / In Progress / Heard` status, resume playback, compare local folders directly against online tracks to grab missing files, batch-delete selected works, and auto-import existing folders.
- **Fast Resumable Downloads** — Async `aiohttp` engine with HTTP `Range` resume, optional `aria2c` acceleration (silent on Windows), mirror latency testing, format priority deduplication, bandwidth caps, and auto-extraction (`.zip`, `.rar`, `.7z`).
- **Audio Tools & Terminal UI** — Optional FFmpeg transcoding and EBU R128 loudness normalization (`-16 LUFS`), metadata tagging (`mutagen`), plus interactive CLI and Textual TUIs (`./asmr`).
- **Translate Web Chrome Bridge** — Optional browser extension bridge for full-page and work translation ([`docs/EXTENSION_BRIDGE.md`](docs/EXTENSION_BRIDGE.md)).

---

## Requirements

- **Python 3.10+** — [python.org](https://www.python.org/downloads/)
- **Git** (optional, for cloning and git-based updates)
- **Optional tools:** `aria2c` (multi-connection downloads), `ffmpeg` (transcoding & loudness normalization), `unrar`/`bsdtar` (`.rar` extraction)

---

## Quick Start

### 1. Choose Your Package (Releases)

| Package | What's inside | Best for |
|---|---|---|
| **`asmr-one-downloader-*-web.zip`** | Web Workstation (pre-built `web/dist`) + CLI/TUI | Most users — browser UI + player + downloads |
| **`cli-only-*.zip`** | CLI/TUI only (no `server/` or `web/`) | Lightweight terminal-only or headless servers |

Download either ZIP from [GitHub Releases](https://github.com/takoyune/asmr.one-downloader/releases) and extract it — or clone the repo (full Web + CLI source):

```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader
```

> `update.bat` / `python main.py update` automatically detects which edition you have and updates to the matching package (`-web.zip` or `cli-only-*.zip`).

### 2. Install

- **Windows:**
  ```bat
  setup.bat
  ```
- **Linux / macOS:**
  ```bash
  chmod +x setup.sh launch-web.sh asmr
  ./setup.sh
  ```
- **Manual (Windows PowerShell):**
  ```powershell
  python -m venv venv
  .\venv\Scripts\python.exe -m pip install -r requirements.txt
  .\venv\Scripts\python.exe -m pip install -r requirements-optional.txt  # Web UI (fastapi, uvicorn) + optional tools
  ```
- **Manual (Linux / macOS):**
  ```bash
  python3 -m venv venv
  ./venv/bin/python -m pip install -r requirements.txt
  ./venv/bin/python -m pip install -r requirements-optional.txt  # Web UI (fastapi, uvicorn) + optional tools
  ```

### 3. Run

- **Web Workstation (recommended):**
  - Windows: double-click **`launch-web.bat`**
  - Linux / macOS: **`./launch-web.sh`**
  - Any platform: **`python main.py web`** (then open `http://127.0.0.1:8000`)
  - *Note:* If cloning via `git` instead of a Release ZIP, run `cd web && npm ci && npm run build` once to build `web/dist/`.
- **Terminal / TUI:**
  - `./asmr` (interactive menu) or `asmr.bat` on Windows CMD.

### 4. Update

- **Windows:** double-click **`update.bat`** (backs up `config.json` and `history.db` into `.update_backup\`).
- **Any platform:**
  ```bash
  python main.py update --check
  python main.py update --yes
  ```

---

## Common CLI Commands

```bash
./asmr download RJ01234567          # Download a work directly
./asmr download -b queue.txt        # Batch download from a text file
./asmr search --tag "耳かき 睡眠"    # Search online by tag
./asmr search --va "本渡楓"          # Search online by voice actor
./asmr player RJ01234567            # Launch the terminal audio player
./asmr export library.csv           # Export local library to CSV
./asmr test                         # Test API mirror latency
./asmr --check-code                 # Run the verification test suite
```

---

## Configuration & Data

Files created in the project root (gitignored so your setup stays private):

| File | Purpose |
|------|---------|
| `config.json` | Settings (copy from `config.example.json` or let the app create it automatically) |
| `history.db` | SQLite database for library, queue, favorites, and playback progress |
| `singularity.log` | Runtime log (`--verbose` adds debug output) |

Key config options you can edit in **Settings** or `config.json`:
- `output_dir`, `dir_template`, `sort_files` — output path and folder organization
- `max_concurrent`, `bandwidth_limit_mbps`, `use_aria2` — download speed and concurrency
- `audio_language_priority`, `tag_language_priority`, `format_priority` — preferred languages & formats
- `proxy`, `mirror`, `dns`, `timeout` — network routing and mirror selection
- `auto_transcode_enabled`, `normalize_loudness`, `target_lufs` — post-download audio processing

---

## Troubleshooting

- **Mirror timeouts or unreachable errors:** Mirror availability depends on your network and ISP. Try switching mirrors in **Settings** / `./asmr test`, changing DNS (`1.1.1.1` / `8.8.8.8`), or setting a `proxy` (e.g. HTTP/SOCKS5 or Cloudflare WARP).
- **Aria2 / FFmpeg not found:** Install `aria2` or `ffmpeg` and ensure it is on your `PATH`. If `aria2c` is missing, downloads automatically fall back to the built-in `aiohttp` engine.
- **No sound in Terminal Player:** Check that your default system audio device is active (`pygame-ce` prints a warning if no output device is found).
- **Unexpected errors on startup:** Inspect `singularity.log` or run `python verify.py`.

---

## Documentation

- [`CHANGELOG.md`](CHANGELOG.md) — full version history (`v2.0.8` and earlier)
- [`docs/WHATS_NEW_V2.0.md`](docs/WHATS_NEW_V2.0.md) — v2.0 Web Workstation guide & query syntax cheat sheet
- [`docs/EXTENSION_BRIDGE.md`](docs/EXTENSION_BRIDGE.md) — Translate Web Chrome extension setup

---

## Contributing

Issues and pull requests are welcome. Please run `python verify.py` before opening a PR.

## Disclaimer

This tool is intended for personal use with content you have legitimately obtained access to. You are responsible for complying with ASMR.ONE's terms of service and applicable laws. This project is not affiliated with ASMR.ONE or any creators.

## License

MIT License — see [LICENSE](LICENSE). Created by [Takoyune](https://github.com/takoyune).
