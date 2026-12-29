<div align="center">
  <h1>ASMR.ONE Downloader</h1>
  <p><strong>Full-Stack Web Workstation &amp; Async CLI/TUI Downloader for <a href="https://asmr.one">ASMR.ONE</a> — resumable, multilingual, and self-updating.</strong></p>

  [![Version](https://img.shields.io/badge/version-2.0.3-blueviolet.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/releases)
  [![Python](https://img.shields.io/badge/python-3.10+-blue.svg?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
  [![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
  [![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey.svg?style=for-the-badge)](#quick-start)
  [![CI](https://github.com/takoyune/asmr.one-downloader/actions/workflows/ci.yml/badge.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/actions/workflows/ci.yml)
</div>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="README_ja.md">日本語</a> ·
  <a href="README_zh-CN.md">简体中文</a> ·
  <a href="README_zh-TW.md">繁體中文</a> ·
  <a href="README_ko.md">한국어</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

---

## Quick Start

### Option A: Portable Release ZIP (Recommended on Windows)
1. Download and extract **`asmr-one-downloader-v2.0.3.zip`** from [GitHub Releases](https://github.com/takoyune/asmr.one-downloader/releases) (includes pre-built `web/dist/`).
2. Double-click **`setup.bat`** once to create `venv\` and install dependencies.
3. Launch the **Web Workstation** at `http://127.0.0.1:8000` with **`launch-web.bat`** (or use **`./asmr`** / **`python main.py`** for CLI/TUI).
4. Update anytime with **`update.bat`** or inside the Web UI under **System -> Updates & Release Notes**.

### Option B: Git Clone (Windows / macOS / Linux)
```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader

# Python backend
python -m venv venv
# Windows: .\venv\Scripts\Activate.ps1   |   macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
pip install -r requirements-optional.txt   # optional: audio player, tagging, fuzzy search, archives

# Build Web UI (only needed when running from git source)
cd web && npm ci && npm run build && cd ..

# Launch
python main.py web    # Web Workstation (http://127.0.0.1:8000)
python main.py        # Interactive CLI / TUI menu
```

---

## Preview

| Discover & Query Composer | Download & Live Queue |
|:---:|:---:|
| ![Discover & Query Composer](docs/screenshots/web-discover.png) | ![Download & Live Queue](docs/screenshots/web-download.png) |

| Tools & Audio Mastering | Translate Web Chrome Bridge & Settings |
|:---:|:---:|
| ![Tools & Audio Mastering](docs/screenshots/web-tools.png) | ![Translate Web Extension & Settings](docs/screenshots/web-extension.png) |

---

## Key Capabilities (`v2.0.3`)

- **4-Language Web UI & Tag Localization (`EN` / `日本語` / `简体中文` / `繁體中文`)**: Switch the entire interface and all catalog/library/inspector tags in one click (`EN | 日本語 | 简 | 繁` in the sidebar or **Settings -> Languages & Formats**). Canonical JA/ZH/EN tags preserve upstream `$tagw:` queries while showing labels in your active locale.
- **Discover, Query Composer & Extension Bridge**: Search ASMR.ONE visually using `$tag:`, `$tagw:`, `$va:`, `$circle:`, `$rate:`, `$sell:`, `$duration:`, `$age:`, `$lang:`, `$price:`, and `$-...$` exclusions. Stream online previews, zoom high-res cover art, track **Heard** works, and translate unmapped CJK titles/tracks/tags via the [Translate Web Chrome Bridge](docs/EXTENSION_BRIDGE.md).
- **Local Library & Media Inspector**: SQLite-backed library (`history.db`) with `All / Unheard / In Progress / Heard` filtering, searchable local facet drawer (tags `+`/`−`, Voice Actors, Circles), **Continue Listening** resume strip, top-level **`Root`** folder tree, synced `.lrc`/`.vtt`/`.srt` lyrics, and per-work **Last Used** variant memory.
- **Resumable Async / Aria2 Download Engine**: Segmented multi-connection downloads (`aria2c` auto-detected with `aiohttp` fallback), HTTP `Range` resume (`.tmp`), format deduplication (`flac > wav > mp3`), mirror auto-ranking, active-hours bandwidth throttling, archive auto-extraction (`.zip`/`.rar`/`.7z`), and persistent queue.
- **Audio Tools & In-App System Control**: Batch EBU R128 loudness normalization (`-16 LUFS` via `ffmpeg`), MP3/AAC/FLAC/WAV transcoding, Library Health Auditor, `.m3u` smart playlists, in-app **Restart Server** / **Stop Server** controls, **"What's Updated"** release viewer + 1-click updater, redacted bug-report log copy/export, and `no-store` SPA serving so browser refreshes always load the newest UI.

See [`CHANGELOG.md`](CHANGELOG.md) for version history and [`WHATS_NEW_V2.0.md`](WHATS_NEW_V2.0.md) for the `v2.0` architecture tour & query syntax table.

---

## CLI & TUI Usage

```bash
python main.py web                         # Launch Web Workstation (adds --host / --port / --no-open)
python main.py                             # Interactive CLI / TUI main menu
python main.py download RJ01234567         # Download work directly (--all, --list, --dry-run, --aria2/--no-aria2)
python main.py download -b queue.txt       # Batch download with Mission Control TUI
python main.py search --tag "耳かき 睡眠"   # Search by tag, --va, or --circle
python main.py player RJ01234567           # Launch Textual + pygame-ce Media Player TUI
python main.py export library.csv          # Export local library to CSV or JSON
python main.py test                        # Test API mirror latency
python main.py update --check              # Check GitHub Releases (--yes to install)
./asmr --check-code                        # Run integrity verification suite
```

---

## Configuration & Data Files

Settings are stored in `config.json` (auto-created on first run from [`config.example.json`](config.example.json); editable from **Settings** in the Web UI or CLI). Personal `config.json`, `history.db`, and `singularity.log` are gitignored.

- `output_dir`: Download destination (`"Downloads"`).
- `dir_template`: Folder format using `{rj_id}`, `{title}`, `{circle}`, `{year}` (`"{rj_id} {title}"`).
- `max_concurrent` / `bandwidth_limit_mbps`: Parallel files (`3`) and global speed cap (`0.0` = unlimited).
- `use_aria2` / `segmented_download_threshold_mb` / `segmented_download_chunks`: Segmented download tuning.
- `audio_language_priority` / `tag_language_priority`: Ordered locale preferences (`["ja-jp", "en-us", "zh-cn"]`).
- `translate_target_lang` / `translate_cjk_only` / `translate_fields`: Bridge rules for `en`, `ja`, `zh-CN`, `zh-TW`.
- `auto_transcode_enabled` / `normalize_loudness` / `target_lufs`: FFmpeg post-processing (`-16.0` LUFS).

<details>
<summary><strong>Requirements & Optional System Tools</strong></summary>

- **Required:** Python 3.10+, dependencies in `requirements.txt` (`aiohttp`, `aiofiles`, `rich`, `pydantic`, `textual`, `typer`, `loguru`, `fastapi`, `uvicorn`, etc.).
- **Optional Python extras (`requirements-optional.txt`):** `mutagen` (ID3/FLAC/OGG tagging), `pygame-ce` (TUI audio player), `pillow` (WebP/AVIF cover conversion), `py7zr` / `rarfile` (archive extraction), `rapidfuzz` (fuzzy search), `aiohttp_socks` / `aiodns` (proxy & DNS).
- **Optional system binaries in `PATH`:** [`aria2c`](https://aria2.github.io/) (`winget install aria2.aria2`) and [`ffmpeg`](https://ffmpeg.org/) (`winget install FFmpeg`).

</details>

---

## Troubleshooting

- **All API mirrors unreachable / timeouts:** ASMR.ONE blocks many non-East-Asia IPs. Enable **Cloudflare WARP** or set a proxy under **Settings -> Network & Throttling** (`config.json` `proxy`).
- **Missing `web/dist/` on git clone:** Run `cd web && npm ci && npm run build` (already pre-built inside GitHub Release ZIPs).
- **Sharing bug logs:** Go to **System -> Live Logs** and click **Copy for GitHub Issue** or **Download Report (`.txt`)** — user paths and proxy credentials are redacted automatically.
- **No sound in TUI player / missing transcoder:** Ensure `pygame-ce` or `ffmpeg` (`PATH`) is available; check **System -> Runtime & Binary Capabilities** in the Web UI.

---

## Project Layout

```text
asmr.one-downloader/
├── main.py                  # Typer CLI + Web/TUI entry point
├── main/                    # Core async/aria2 engine, SQLite vault, metadata, TUI, transcoder, updater
├── server/                  # FastAPI backend & WebSocket progress hub
├── web/                     # React + TypeScript + Vite frontend (dist/ served by FastAPI)
├── docs/                    # Extension bridge guide, design docs & screenshots
├── tests/                   # Pytest unit/API suite
├── setup.bat / launch-web.bat / update.bat
├── config.example.json
└── verify.py
```

---

## Disclaimer & License

For personal archival of legitimately accessed content; users are responsible for complying with ASMR.ONE's terms and local laws. Not affiliated with ASMR.ONE.

Licensed under the [MIT License](LICENSE) · Created by [Takoyune](https://github.com/takoyune).
