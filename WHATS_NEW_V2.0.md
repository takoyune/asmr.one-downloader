# 🎉 BIG UPDATE: The Full-Stack Web Workstation Is Released (`v2.0.0`)

**v2.0.0 is our biggest release yet — introducing and shipping the complete Full-Stack Web Workstation (`server/` + `web/`) publicly on GitHub for the very first time!**

Move seamlessly beyond the terminal into a modern **FastAPI + React + TypeScript + Tailwind Web Studio** alongside the async CLI/TUI, complete with real-time streaming, structured `$tag:` search, live JA/ZH translation, smart playback memory, and one-click Windows self-updating.

> **Instant Web Launch:** Download the portable [`asmr-one-downloader-v2.0.0.zip`](https://github.com/takoyune/asmr.one-downloader/releases/download/v2.0.0/asmr-one-downloader-v2.0.0.zip) (pre-built Web UI included!) and double-click **`launch-web.bat`**, or run `python main.py web`.

### Web Workstation Preview

| Discover & Query Composer | Download & Live Queue |
|:---:|:---:|
| ![Discover & Query Composer](https://raw.githubusercontent.com/takoyune/asmr.one-downloader/main/docs/screenshots/web-discover.png) | ![Download & Live Queue](https://raw.githubusercontent.com/takoyune/asmr.one-downloader/main/docs/screenshots/web-download.png) |

| Tools & Audio Mastering | Preferences & Extension Bridge |
|:---:|:---:|
| ![Tools & Audio Mastering](https://raw.githubusercontent.com/takoyune/asmr.one-downloader/main/docs/screenshots/web-tools.png) | ![Preferences & Extension Bridge](https://raw.githubusercontent.com/takoyune/asmr.one-downloader/main/docs/screenshots/web-extension.png) |

---

## 1. Full-Stack Web Workstation Highlights (`python main.py web`)

Launch the local web interface at `http://127.0.0.1:8000` (or double-click `launch-web.bat` on Windows):

- **Discover Page:** Live catalog search across ASMR.ONE mirrors with online stream previewing, multi-folder selective file queuing, one-click Queue All, high-resolution **Cover Artwork Lightbox** (`Fit` / `100%` zoom), and persistent **Heard / Played** badges (`Hide Heard` filter).
- **Library Page:** Fast SQLite-backed library browser with Grid and expandable Table views, Favorites tab, **All / Unheard / In Progress / Heard** listening-status filters with server-side pagination, **Continue Listening** quick-resume strip, JSON/CSV export, and background folder auto-scan.
- **Multi-Media Work Inspector:** Browse complete nested work hierarchies (`Audio`, `Images`, `Video`, `Text / Docs`), stream FLAC/WAV/MP3/WebM tracks, view synced `.lrc` / `.vtt` / `.srt` lyrics in real time, remember your **Last Used** audio variant folder per work, and click any tag to jump directly into Discover.
- **Queue, Tools, Stats & Settings:** Real-time WebSocket download progress, background EBU R128 loudness normalization / MP3 transcode tools, Library Health Auditor, smart `.m3u` playlist generator, latency mirror selector, and integrated **Translation & Extension** settings.

---

## 2. Structured ASMR.ONE Query Composer & Search Recipes

Build and share complex ASMR.ONE queries visually without memorizing syntax:

| Operator | Meaning | Example |
|----------|---------|---------|
| `$tag:NAME$` | Exact official work tag | `$tag:耳かき$` |
| `$tagw:NAME$` | Broad tag match (default on click) | `$tagw:ささやき$` |
| `$va:CV$` | Voice actor / CV filter | `$va:佐倉綾音$` |
| `$circle:NAME$` | Circle / maker filter | `$circle:...$` |
| `$rate:N$` | Minimum user rating | `$rate:4.5$` |
| `$sell:N$` | Minimum download/sales count | `$sell:1000$` |
| `$duration:LEN$` | Minimum audio runtime | `$duration:1h$` |
| `$age:TYPE$` | Age classification (`general`, `r15`, `adult`) | `$age:adult$` |
| `$lang:CODE$` | Language (`JPN`, `CHI_HANS`, `CHI_HANT`, `ENG`, `KO_KR`) | `$lang:JPN$` |
| `$price:N$` | Minimum price (`$price:0$` for Free) | `$price:0$` |
| `$-...$` | Exclude any facet or modifier | `$-tagw:被寝取/NTR$` |

- **Bidirectional Sync:** Paste raw `$...$` queries directly into the search bar to convert them into interactive `+` / `−` pills, toggle individual tags between **`broad`** (`$tagw:`) and **`exact`** (`$tag:`), and adjust numeric filters in **More Filters**.
- **Search Recipes:** Includes curated starter presets (*Top Ear Cleaning*, *Binaural Sleep 1h+*, *Free Top Rated*, *Wholesome (No NTR)*, *Japanese Whisper*) plus custom saved recipes in `localStorage`.
- **Facet Explorer Box:** Searchable, scrollable catalog explorer covering **Tags**, **Voice Actors**, and **Circles** (`GET /api/tags`, `GET /api/vas`, `GET /api/circles`).

---

## 3. Canonical Bilingual Tag Pipeline (`JA` + `ZH-CN` / `ZH-TW` -> `EN`)

- **110+ Curated Multilingual Tag Entries & Aliases:** [`main/constants.py`](main/constants.py) resolves Japanese (`耳かき`, `耳舐め`, `バイノーラル`), Simplified Chinese (`掏耳`, `手交`, `雌小鬼`, `环绕音`, `异种奸`, `乳头刺激`), Traditional Chinese (`雙聲道`, `處女`, `純愛`), and English variants onto canonical entries while keeping original query names bound to `$tag:` / `$tagw:`.
- **Duplicate Collapsing:** `/api/tags` merges upstream `i18n` metadata and local `works.tags` variants onto canonical entries instead of creating duplicate `count: 1` local rows, and invalidates catalog caches cleanly after library scans, deletions, metadata syncs, and completed queue jobs.
- **Work Detail & Local Library Enrichment:** Both `GET /api/search`, `GET /api/works/{rj_code}`, and `GET /api/works/local` emit bilingual `tag_items` shared across Discover, Library Table, Work Inspector, and Download lookup cards.

---

## 4. Chrome Extension Bridge (`Translate Web`) & Translation Controls

- **Web-Configured Bridge:** Check extension readiness, select providers (`Google`, `DeepL`, `OpenAI`, `LibreTranslate`), save/test API keys inside **Settings -> Translation & Extension**, enable **CJK-only** filtering, and choose which fields to translate (`title`, `circle`, `tracks`, `tags`, `cv`).
- **Translate All + Per-Work Toggles:** Translate full result pages or individual works while keeping filenames' media extensions intact, plus **Translate CJK (N)** batch resolution inside Discover's Tag Explorer.
- See [docs/EXTENSION_BRIDGE.md](docs/EXTENSION_BRIDGE.md) for setup details.

---

## 5. Smart Session & Playback Memory

- **Reload-Safe Player Queue:** Persists active queue snapshots (capped at 250 tracks), exact timestamps, playback rate, loop mode, volume, and stream quality—refreshing expired `"online"` stream URLs automatically on resume.
- **Cross-View Continuity:** Remembers last-opened Discover search/facets, Library sort/filter/view state, Download batch & selective drafts, and per-work variant folders (`Last Used` folder highlight + **Play Last Folder** button).

---

## 6. Windows Self-Updater (`update.bat`) & Platform Polish

- **`update.bat` + `python main.py update`:** Checks the newest published GitHub release, snapshots `config.json` and `history.db` under `.update_backup/`, updates via `git pull` (plus `npm ci && npm run build`) on dev clones or pre-built release ZIP downloads via `GitHubUpdater`, updates `venv` packages, and verifies startup.
- **`launch-web.bat`:** One-click Windows desktop launcher for `python main.py web`.
- **Windows Stability & Security:** Suppressed benign Windows `ProactorEventLoop` socket-reset (`WinError 10054`) tracebacks during media range seeking, enforced loopback `Host` header + cross-origin mutation guards, SSRF redirect validation on media proxies, corrupt-`config.json` preservation, and UTC database timestamps.
- **Test Suites:** Backed by **94 Python `pytest` tests**, **132 `verify.py` integrity checks**, and a frontend **`vitest`** + `oxlint` + `tsc` + Vite CI pipeline across Ubuntu and Windows.
