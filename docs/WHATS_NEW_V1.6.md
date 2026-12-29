# What's New in ASMR.ONE Downloader v1.6.x

This document details all the new features, architecture improvements, performance enhancements, and bug fixes introduced in the v1.6 release cycle.

---

## ⚡ 1. High-Speed Aria2 Acceleration Engine

The download pipeline now features native, zero-friction integration with **`aria2c`** as an accelerated multi-connection download engine.

- **Zero-Friction Auto-Acceleration**: When `aria2c` is installed and detected in your system `PATH`, the downloader automatically routes file downloads through Aria2 without requiring any flags.
- **Segmented Multi-Connection Streaming**: Uses `-x16` (up to 16 connections per server) and `-s16` (16 split parts per file) to maximize bandwidth utilization, especially on large FLAC and WAV tracks.
- **Mandatory CDN Header Injection**: Automatically passes required ASMR.ONE CDN headers (`Referer: https://asmr.one/`, `Origin: https://asmr.one`, and user agents).
- **Graceful Fallback**: If `aria2c` is not installed or encounters any network/system error, the downloader automatically falls back to the built-in native async stream engine (`aiohttp`) without dropping the download task.
- **Full Pipeline Preservation**: All post-download tasks (Mutagen ID3/Vorbis tagging, archive auto-extraction, `.m3u` playlist generation, and SQLite vault history recording) execute identically regardless of which engine is used.
- **Flexible Controls**:
  - **CLI Flags**: `--aria2` to force Aria2, or `--no-aria2` to force the native engine.
  - **Interactive Menu**: Toggle Aria2 acceleration on or off in `[6] Settings`.
  - **Configuration**: `"use_aria2": true` in `config.json`.

---

## 🎵 2. Media Player & Tagging Enhancements

- **Live Terminal Synced Lyrics Display (`.lrc`)**:
  - Automatically searches for co-located `.lrc` files when playing audio in `CLIPlayer`.
  - Parses standard timestamps (`[mm:ss.xx]`) and tracks playback progression in real time.
  - Dynamically renders synchronized lyric subtitles in the terminal UI:
    - **Current Line**: Highlighted in bold cyan (`♪ <Lyric> ♪`).
    - **Upcoming Line**: Displayed in dimmed gray as a preview of what comes next.
- **Interactive Time Seeking**: Added `seek()` time leaping to the terminal audio player (`CLIPlayer`):
  - Skip forward: `>` or `.` (+10 seconds)
  - Skip backward: `<` or `,` (-10 seconds)
- **Safe Audio Tagging Fallback**: Audio tagging gracefully degrades if optional dependencies (`mutagen`, `PIL`) are unavailable, ensuring downloads still succeed.

---

## 🎨 3. Terminal Cover Art ANSI Truecolor Renderer

- **Direct Terminal Image Rendering**: High-fidelity album cover rendering right in your console window using Unicode half-blocks (`▀`) and 24-bit ANSI truecolor escapes (`\033[38;2;...m\033[48;2;...m`) via [`main/ui/art.py`](../main/ui/art.py).
- **Aspect Ratio & Boundary Awareness**: Automatically calculates terminal constraints and downsamples images cleanly with Lanczos interpolation.
- **Work Preview Integration**: Hooked into `python main.py list RJ...` so inspecting any work displays its full-color album artwork directly above metadata and track listings.
- **Zero-Crash Graceful Degradation**: If `Pillow` is not installed or the file is missing/unsupported, falls back cleanly without breaking the display.

---

## 🌐 4. Self-Healing Dynamic Mirror Auto-Failover

- **Mid-Session Dynamic Switching**: Network kernel automatically detects connection timeouts, drops, or HTTP 5xx responses from the active ASMR.ONE mirror.
- **Automatic Fallback Rotation**: Immediately cycles through known healthy mirrors (`api.asmr.one`, `api.asmr-200.com`, `api.asmr-300.com`).
- **State Preservation**: Upon finding a responsive mirror, automatically updates runtime `config.mirror` and retries the request seamlessly, preventing failed batches during CDN outages.

---

## 💎 5. Library Lossless Quality Upgrade Scanner

- **Local-to-Remote Quality Comparison**: Added `check_quality_upgrades()` in `LibraryManager` to audit existing downloaded folders.
- **Lossless Master Detection**: Identifies local works that only contain lossy audio formats (MP3/AAC) where the remote work now offers lossless master files (FLAC/WAV).
- **Interactive Menu Integration**: Available via option `[5]` in `[2] Library Management`. Displays an interactive summary table of upgradeable works and offers a 1-click prompt to enqueue the lossless versions directly into the download manager.

---

## 🛡️ 6. Disk Safety & Rollback Mechanisms

- **Segmented Download Cleanup**: Unlinks partial segmented chunks (`.part0`, `.part1`, etc.) immediately upon network failures or task cancellation, preventing orphan files and disk bloat.
- **Extraction Rollback**: Mid-extraction errors now cleanly purge incomplete target folders rather than leaving broken, partial archives on disk.
- **Updater Cleanup**: The self-updater automatically purges temporary `.zip` files if GitHub API calls fail or time out.

---

## 🔧 7. Robustness & Stability Overhaul

- **Graceful Dependency Fallbacks**:
  - `pygame-ce`: Player disabled cleanly if missing.
  - `mutagen` & `PIL`: Audio tagging skipped safely if missing.
  - `aiohttp_socks` & `aiodns`: Falls back to standard TCP connectors if missing.
  - `tkinter`: Falls back to text prompts if missing.
  - `rapidfuzz`: Falls back to standard substring matching if missing.
- **Error Handling Fixes**:
  - Resolved unhandled 400/404 tracebacks in `python main.py list RJ...`.
  - Normalized `get_track_lookup_id` to strip `RJ`/`VJ` prefixes for track tree API endpoint stability.
  - Added URL string casting in subprocess execution for `yarl.URL` compatibility.
  - Added missing `re` module imports.

---

## ⚙️ Summary of Configuration Keys Added in v1.6

| Key in `config.json` | Type | Default | Description |
|----------------------|------|---------|-------------|
| `use_aria2` | `bool` | `true` | Enable or disable Aria2 acceleration automatically |
| `aria2_connections` | `int` | `16` | Maximum connections per server (`-x`) |
| `aria2_split` | `int` | `16` | Number of split segments per file (`-s`) |
| `aria2_min_split_size` | `str` | `"1M"` | Minimum split size (`-k`) |

