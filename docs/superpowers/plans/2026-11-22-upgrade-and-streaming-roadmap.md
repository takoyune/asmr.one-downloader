# ASMR.ONE Downloader & Studio — Upgrade & Streaming Roadmap

**Date:** 2026-11-22  
**Baseline Verified:**
- `.\venv\Scripts\python.exe -m pytest tests/ -v --tb=short`: `70 passed` (`4.17s`)
- `verify.py` (with `CI=true`): `130 Passed | 0 Failed`
- `web/` production build (`tsc -b && vite build`): `0` errors (`dist/assets/index-Co0FR0oN.js` `985.44 kB`)
- `web/` linter (`npx oxlint`): `0` errors, `6` Fast Refresh warnings

This document captures all issues and upgrade opportunities found during the full codebase deep scan across `main/`, `server/`, and `web/`, followed by the `/idea-refine` plan for adding **native multi-folder online streaming** (matching original `asmr.one` / Kikoeru hierarchical playback without downloading first).

---

## Part 1: Deep-Scan Upgrades & Bug Fixes

### Tier 1 — Critical Backend, Queue & Concurrency Fixes

1. **Preserve Companion Files (`.lrc`, `.vtt`, `.txt`, `.jpg`) During Deduplication**
   - **Files:** `main/orchestrator.py` (`Orchestrator.parse_hierarchy`, lines 184–208)
   - **Problem:** `format_priority` groups *all* non-folder files by `Path(item.title).stem` and keeps only `group[0]`. Any `track01.lrc`, `track01.vtt`, `track01.txt`, or `track01.jpg` sharing a stem with `track01.flac` is discarded before downloading.
   - **Upgrade:** Only apply stem deduplication across competing audio extensions (`.wav`, `.flac`, `.mp3`, `.m4a`, `.ogg`, `.opus`, `.aac`), while always retaining companion lyrics, images, scripts/booklets, and video files.

2. **Wire Missing Search Filters (`work_type`, `max_price`) & `audio_language_priority`**
   - **Files:** `main/network.py` (`build_asmr_search_request`), `server/routes/works.py` (`search_online_works`, lines 92–120), `main/ui/search.py` (lines 21–60), `main/config.py`
   - **Problem:** `work_type` and `max_price` are accepted from UI and CLI prompts but ignored when calling ASMR.ONE; `audio_language_priority` in `ConfigSchema` is never applied anywhere.
   - **Upgrade:** Map/enforce price ceiling filtering and audio/video filtering cleanly (backend post-filter or query syntax where supported), and apply `audio_language_priority` when selecting/ordering multi-language folders (`Multilingual` / `简体字` / `日本語` / `English`).

3. **Fix Queue Pause/Resume Race, Crash Recovery & Re-Queue Collision**
   - **Files:** `server/routes/queue.py` (`start_queue`, `_process_queue`, `pause_queue`, `_load_selected_targets`), `main/db.py` (`queue_add`, lines 241–250)
   - **Problem:**
     - `start_queue` returns `{"status": "already_running"}` before calling `pause_event.clear()`. Clicking Pause then Resume while a work is finishing leaves `pause_event` set, causing `_process_queue` to exit after that work.
     - Crashes/shutdowns leave items stuck in `status = 'active'` with no startup recovery, and `except Exception` does not handle `asyncio.CancelledError`.
     - Empty `.cache/{code}.json` target lists skip downloads (`if targets:`) and still mark a 0-byte work `"completed"`.
     - `LibraryVault.queue_add` uses `INSERT OR REPLACE`, resetting already-`active` works back to `pending`.
   - **Upgrade:** Always clear `pause_event` on resume, reset orphaned `'active'` jobs back to `'pending'` on server boot, handle `CancelledError` in `_process_queue`, reject/flag empty selection targets instead of completing 0-byte works, and prevent `queue_add` from resetting active jobs.

4. **Enforce SQLite Thread Safety in `LibraryManager`**
   - **Files:** `main/library.py` (`sync_metadata` L22, `audit_health` L58, `generate_smart_playlist` L121, `check_quality_upgrades` L222), `main/db.py` (`LibraryVault._get_lock()`)
   - **Problem:** FastAPI `tools.py` routes execute `LibraryManager` inside `asyncio.to_thread(...)`, sharing `self.vault.conn` without acquiring `self.vault._get_lock()`.
   - **Upgrade:** Wrap all direct `self.vault.conn.execute(...)` calls in `main/library.py` inside `with self.vault._get_lock():` (or delegate to locked helper methods on `LibraryVault`).

5. **Enforce `max_concurrent` & Integrity Verification for `Aria2Engine`**
   - **Files:** `main/orchestrator.py` (`download_file`, lines 249–277), `main/aria2_engine.py` (lines 58–112)
   - **Problem:** `aria2.download(...)` executes outside `async with self.sem:`, launching all tracks concurrently regardless of `max_concurrent`, bypasses `User-Agent`, drops SOCKS proxies instead of falling back to native `aiohttp`, skips `st_size == track.size` verification, and risks pipe deadlocks on verbose output.
   - **Upgrade:** Run `aria2.download` inside `self.sem` (or guard subprocess pool), verify exact byte size when `track.size > 0`, forward `User-Agent`, fall back cleanly on SOCKS proxies, and drain stdout/stderr asynchronously with cancellation cleanup (`proc.kill()`).

6. **Fix Broken CLI Commands & Batch Flows**
   - **Files:** `main.py` (`--check-code` L153–156, `get_mainframe` L69–119, `search_cmd` L260–263), `main/app.py` (L201, L214, L350–351, L394), `main/player.py` (L4, L233, L249), `main/ui/search.py` (L89, L149–152)
   - **Upgrade:**
     - Isolate `sys.argv` when `--check-code` calls `verify.main()`, or run `pytest` cleanly.
     - Fix `Mainframe.execute_job` batch detection (`queue_get_pending` excludes current active item), skip unconditional `Prompt.ask("Press Enter...")` in batch/daemon runs, and avoid calling `db.register()` when all tracks fail.
     - Display all 20 works per page in `main/ui/search.py` (instead of `works[:15]`) and preserve `min_price`, `max_price`, `subtitled_only`, and `work_type` across Next/Prev pagination.
     - Add missing `Tuple` import in `main/player.py` (for Python <= 3.13 compatibility) and add buffered local-stream/HTTP proxy playback so CLI online audio preview actually works with `pygame.mixer`.
     - Stop calling `config.save()` unconditionally inside `get_mainframe()`.

---

### Tier 2 — Web UI, Styling, WebSocket & Settings Reload Fixes

7. **Resolve Tailwind v4 Syntax Under Tailwind v3 + Checkbox & Key Bugs**
   - **Files:** `web/package.json` (`tailwindcss: ^3.4.17`), `web/src/components/ui/{checkbox,dialog,popover,scroll-area,button,table}.tsx`, `web/src/components/download/TrackTreeSelector.tsx` (lines 70–80), `main/orchestrator.py` (L146–147)
   - **Problem:** Shadcn `base-nova` primitives use Tailwind v4 classes (`data-checked:*`, `data-open:*`, `data-closed:*`, `ring-3`) that are ignored in Tailwind v3. `TrackTreeSelector` also uses Radix `data-[state=checked]` selectors on Base UI's Checkbox (`data-checked`/`data-indeterminate`), has no indeterminate icon, and uses `key={item.id}` when folder nodes share `id="dir"`.
   - **Upgrade:** Either upgrade to Tailwind CSS v4 cleanly or normalize UI primitives to Tailwind v3 (`data-[checked]:*`, `data-[indeterminate]:*`, `data-[open]:*`), render an indeterminate dash icon, make entire tree rows clickable, and generate unique deterministic keys (`item.save_path || pathKey`) for folder nodes.

8. **Fix WebSocket Progress Collisions & Stale Mirror/Tool States**
   - **Files:** `server/ws_hub.py` (`_RICH_TAG_RE`, `WebSocketProgressReporter`), `web/src/lib/ws.ts`, `web/src/components/download/LiveProgressPanel.tsx`, `web/src/components/NavRail.tsx`, `web/src/pages/{LibraryPage,ToolsPage}.tsx`
   - **Upgrade:**
     - Emit a separate `work_progress` event for aggregate job progress and use full relative track path/ID (instead of 30-char truncated `[cyan]...`) for `file_progress`, emit explicit `file_completed` / `file_removed` events on `remove_task`, and avoid stripping bracketed metadata tags (`[FLAC]`, `[CV]`).
     - Expose `GET /api/tools/status` (or send state snapshot on WS connect) so `ToolsPage` and `LibraryPage` recover active scan/sync/transcode progress after navigation or WS reconnect.
     - Refresh `NavRail` active mirror badge via WS `settings_updated` / custom event whenever Settings or "Find Fastest Mirror" changes it.

9. **Hot-Reload `NetworkKernel` Session on Settings Save**
   - **Files:** `server/routes/system.py` (`update_settings`), `server/deps.py`, `main/network.py`
   - **Problem:** Updating `proxy`, `dns`, or `timeout` in Web Settings does not recreate `deps._kernel`'s cached `aiohttp.ClientSession` / connector until process restart.
   - **Upgrade:** Rebuild/re-boot the singleton `NetworkKernel` session cleanly whenever network-affecting settings (`proxy`, `dns`, `timeout`) change, and surface `ConfigManager.save()` write errors instead of returning 200 silently.

10. **Canonicalize Work IDs (`RJ`, `VJ`, `BJ`, Numeric)**
    - **Files:** `main/constants.py` (`WORK_CODE_PATTERN`), `server/deps.py` (`parse_rj_id`), `server/routes/works.py` (L56, L160, L198, L355, L378), `main/library.py` (L158), `main/db.py` (L405), `web/src/components/download/RjCodeInput.tsx`
    - **Upgrade:** Unify `RJ`/`VJ`/`BJ` + stripped-numeric lookup across `works`, `favorites`, `scan_library`, and `auto_import`, remove the `RJ\d{6,8}` cap in `auto_import`, and use `LEFT JOIN works` in `LibraryVault.favorite_list` so favorited-but-undownloaded works aren't hidden.

---

### Tier 3 — Security, Media, Accessibility & Performance Upgrades

11. **Local Server Security & Media Hardening**
    - **Files:** `server/main_server.py` (L40–46), `server/routes/media.py` (L144–194, L225–237), `server/routes/tools.py` (L97–135, L213–241), `main/orchestrator.py` (L105–119)
    - **Upgrade:**
      - Restrict CORS `allow_origins` to loopback origins (`http://127.0.0.1:*`, `http://localhost:*`) rather than `*` + `allow_credentials=True` so third-party browser tabs cannot trigger destructive local requests (`DELETE /api/works/*`, `open-folder`, `settings`, `transcoder`).
      - Serve untrusted active document extensions (`.html`, `.htm`, `.svg`) from `/api/media/stream` with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff` (preventing stored XSS), and add `HEAD` support.
      - Restrict `POST /api/tools/auto-import` to loopback + validated directories, validate `dir_template` against `..`/absolute path escapes, and validate `TranscodeRunRequest` / `SettingsUpdate` ranges (e.g., `target_lufs` in `[-70.0, -5.0]`, supported output formats).

12. **Responsive Mobile UI & Accessibility (a11y)**
    - **Files:** `web/src/components/NavRail.tsx`, `web/src/components/player/{PlayerBar,LyricsDrawer}.tsx`, `web/src/components/library/{LibraryTable,WorkInspectorModal}.tsx`, `web/src/pages/{Discover,Queue,Settings,Tools}Page.tsx`
    - **Upgrade:**
      - Convert `w-60` `NavRail` into a collapsible drawer / mobile nav bar below `md`, and replace fixed `left-60` on `PlayerBar` and `LyricsDrawer` with responsive `left-0 md:left-60`.
      - Migrate raw `<div role="dialog">` modals in `WorkInspectorModal.tsx` to `<Dialog>` with focus trapping/restoration and scroll lock; wire `<label htmlFor>` associations and keyboard navigation on expandable table rows & `role="tablist"` tabs.

13. **Performance, Bundle Size & Developer Hygiene**
    - **Frontend (`web/`):** Split routes via `React.lazy` + `Suspense` (cutting the single `985.44 kB` JS bundle), separate high-frequency `currentTime` updates from static actions in `PlayerContext` (stopping 4Hz full-app re-renders), prevent double error toasts on audio failure, lock background `Space`/`Arrow` shortcuts inside Video/Text modals, add Shift-JIS/CP932 decoding fallback for Japanese `.txt` readmes, add pagination beyond 500 library works, remove unused deps (`@paper-design/shaders-react`, duplicate `motion` + `lucide-react` + `tw-animate-css`) and dead Vite template files (`file-upload.tsx`, `App.css`, `hero.png`, `react.svg`, `vite.svg`), and clear the 6 `oxlint` `react(only-export-components)` warnings.
    - **Backend (`main/` & `server/`):** Run archive extraction (`_extract_and_flatten_archive`) and `rglob` folder scanning in `asyncio.to_thread`, reuse one `NetworkKernel` session across `sync_metadata`/`lossless_scan`/`scan_library` loops, add `.ogg`/`.opus`/`.aac` to `audit_health`/`generate_smart_playlist`/`transcode_work_folder`, optimize `/api/system/logs` to tail from file end while preserving multi-line tracebacks, and store ISO timestamps to eliminate SQLite Python 3.12+ datetime deprecation warnings.

---

## Part 2: New Feature Plan — Native Online Streaming ("ASMR.ONE / Kikoeru Multi-Folder Workspace", via `/idea-refine`)

### Problem Statement
How might we let users stream complete ASMR.ONE works directly — across deeply nested variant folders (`SE ON` / `SE OFF`, `WAV` / `MP3`, multilingual tracks), images, `.mp4` videos, `.txt`/`.pdf` booklets, and synced `.lrc`/`.vtt` subtitles — using an explorer-first layout built specifically for multi-media voice works rather than a flat music-album layout?

---

### Why NOT a Flat Music-Player Layout (Idea-Refine Evaluation)
- **Flat music layouts fail ASMR/DLsite structure:** Live ASMR.ONE releases (e.g. `RJ01016904`) are not 10-song albums. A single work routinely contains `MP3/SE有り`, `MP3/SE無し`, `Wave/SE有り`, `Wave/SE無し`, `Multilingual/LRC字幕/`, `字幕MP4/`, bonus `.png`/`.jpg` CGs, and `.txt` scripts. Flattening them into a single song list mixes duplicate SE/no-SE versions and hides companion media.
- **Recommended Direction — Unified Kikoeru / Explorer-First Media Workspace:** Reuse and extend the existing tree-based `WorkInspectorModal` pattern so **Online Works** and **Local Works** share one consistent hierarchy explorer, media viewer suite (Audio bar, Image Lightbox, HTML5 Video modal, Text/PDF reader, Synced `.lrc`/`.vtt` drawer), and selective downloader.

### Key Assumptions & Trade-Offs
- **Assumption 1 (Browser Proxy Needed for CDNs & DNS/Proxy Config):** ASMR.ONE CDN URLs require `Referer: https://asmr.one/` / `Origin` headers and benefit from the user's configured HTTP/SOCKS `proxy` and custom `dns` (`1.1.1.1`). *Validation:* Proxy all stream requests through an allowlisted FastAPI endpoint supporting HTTP `Range` (`206 Partial Content`) and `HEAD`.
- **Assumption 2 (All File Types Belong in One Tree):** Streaming isn't just audio; users want to view bonus illustrations, read `.txt` scripts, watch `.mp4` scenes, and auto-load companion `.lrc`/`.vtt` subtitles inline without downloading multi-GB archives first.
- **Assumption 3 (Subfolder = Playable Unit):** Clicking "Play Folder" on `MP3/SE有り` should queue only that folder's tracks in natural order so `SE無し` or `Wave` duplicates don't interleave.

### Not Doing (and Why)
- **No flat music-album UI or algorithmic radio feeds** — hurts multi-folder voice work clarity (`SE ON`/`SE OFF`, format variants, scripts).
- **No server-side live FFmpeg transcoding before streaming** — ASMR.ONE already serves both `mediaStreamUrl` (original) and `streamLowQualityUrl` (compressed `.m4a`) natively; proxying ranges directly gives instant start and low CPU usage.
- **No public multi-user accounts or open internet proxy** — single-user local desktop/LAN companion with strict CDN domain allowlisting.

---

### Verified Live ASMR.ONE Streaming Data
Live probing of `GET /api/tracks/{work_id}?v=2` confirms ASMR.ONE returns everything needed per file node:
- `mediaStreamUrl`: primary stream URL (`https://raw.kiko-play-niptan.one/media/stream/...` for `.mp3`/`.wav`/`.mp4`; `https://api.asmr.one/api/media/stream/{work_id}/{file_id}` for `.lrc`/`.txt`)
- `streamLowQualityUrl`: fast compressed `.m4a` stream URL (`https://fast.kiko-play-niptan.one/media/stream/.../*.m4a`) present on heavy `.wav` works
- `mediaDownloadUrl`: full-quality download URL fallback
- `duration`: exact track length in seconds
- Full nested folder hierarchy (`type: "folder" | "audio" | "text" | "image" | ...`) including scripts, subtitles, images, and `.mp4` videos

### Architecture Overview

```mermaid
flowchart LR
    Explorer["Online Work Tree Explorer (Folders + Variants + Filters)"] -->|"GET /api/works/{code}/tracks?mode=stream"| API["FastAPI Backend"]
    Explorer -->|"Audio / Video / Image / Text Range"| Proxy["GET|HEAD /api/media/proxy"]
    Player["PlayerBar (A-B Loop, Speed, Quality) + LyricsDrawer"] -->|"Audio Range Stream"| Proxy
    Player -->|"Synced .lrc / .vtt"| Lyrics["GET /api/media/online-lyrics"]
    API -->|"NetworkKernel.fetch (/tracks?v=2)"| ASMR["ASMR.ONE API Mirror"]
    Proxy -->|"Allowlisted Host + Referer/Origin + Range"| CDN["ASMR.ONE Media CDN"]
    Lyrics -->|"Fetch + Charset Fallback + parse_lyrics_entries"| CDN
```

### Implementation Components

#### A. Backend Stream Endpoints (`server/`)
1. **Unfiltered Multi-Media Stream Tree (`GET /api/works/{rj_code}/tracks?mode=stream`)**
   - Bypasses `format_priority` deduplication when `mode=stream` so **every** folder (`SE ON`, `SE OFF`, `MP3`, `Wave`, `Multilingual`, `Images`, `Video`, `Scripts`) and companion file stays visible.
   - Includes `stream_url` (`mediaStreamUrl`), `low_quality_url` (`streamLowQualityUrl`), `download_url` (`mediaDownloadUrl`), `duration`, `size`, `type`, `rel_path`, and stem/directory-matched `lyrics_url`.
2. **Allowlisted HTTP Range Media Proxy (`GET` & `HEAD /api/media/proxy?url=...`)**
   - Strictly allowlists ASMR.ONE mirror & media CDN hosts (`*.kiko-play-niptan.one`, `*.asmr.one`, `*.asmr-100.com`, `*.asmr-200.com`, `*.asmr-300.com`) to prevent SSRF.
   - Injects `Referer: https://asmr.one/`, `Origin: https://asmr.one`, `User-Agent`, and active `config.proxy` / `config.dns` via `NetworkKernel.stream()`.
   - Forwards `Range` headers so browser `<audio>`, `<video>`, `<img>`, and text viewers seek smoothly (`206 Partial Content`, `Content-Range`, `Accept-Ranges: bytes`, `X-Content-Type-Options: nosniff`).
3. **Online Synced Lyrics & Text Endpoint (`GET /api/media/online-lyrics?url=...`)**
   - Fetches `.lrc`/`.vtt`/`.srt` URLs through allowlisted `NetworkKernel`, handles UTF-8 + Shift-JIS/CP932 decoding, parses timestamps via `parse_lyrics_entries`, and returns `{ found, source_file, lines }` directly compatible with `LyricsDrawer.tsx`.
4. **Listening Checkpoint History (`play_history` table in `history.db`, optional)**
   - Stores last played `rj_id`, folder/track path, and `position_sec` so multi-hour voice works resume right where the listener stopped.

#### B. Kikoeru-Style Multi-Folder Web UI (`web/src/`)
1. **Unified Online/Local Work Explorer (Extending `WorkInspectorModal` -> Dual-Source Workspace)**
   - Opening any work from `DiscoverPage` ("Inspect / Stream") opens the full file-tree workspace without requiring a download first:
     - **Metadata Header:** Cover art (with one-click **Privacy/Safe Blur toggle**), title, circle, VAs, tags, duration, Favorite button, and **"Download All / Download Selected"** action.
     - **Category Filter Tabs:** `All`, `Audio`, `Video`, `Images`, `Subtitles / Scripts` — matching the exact multi-file workflow users already have for local works.
     - **Breadcrumb & Folder Tree Controls:** Expand/collapse variant folders (`SE ON` / `SE OFF` / `MP3` / `Wave`), **"Play This Folder"** action per subfolder, and direct inline launching for images (Lightbox gallery), `.mp4` videos (Video modal), and `.txt`/`.lrc` scripts (Text reader).
2. **ASMR-First Player Upgrades (`PlayerContext`, `PlayerBar`, `LyricsDrawer`)**
   - Dual-source `PlayerTrack` (`source: "local" | "online"`), with `streamUrl`, `lowQualityStreamUrl`, `lyricsUrl`, `workCode`, and `folderPath`.
   - **Folder / Variant Switch (at Current Timestamp):** Quick quality switch (`Fast M4A` vs `Original Lossless`) and ability to hop between variant folders (`SE ON` <-> `SE OFF`) while preserving playback position.
   - **A–B Segment Loop + Sleep Timer + Rate (`0.75x`–`2x` with `preservesPitch`)** in `PlayerBar`, plus **clickable synced `.lrc`/`.vtt` transcript** and **Play Next / Up Next Queue** in `LyricsDrawer`.
   - **OS `navigator.mediaSession`** integration for hardware media keys & lock-screen metadata.
   - **One-Click Save Offline:** While streaming a track or browsing a work, click to queue the current track or entire work into `/api/queue`.

#### C. CLI Streaming Fix (`main/player.py`)
- Replace direct `pygame.mixer.music.load("https://...")` with a local loopback streaming buffer using `NetworkKernel.stream()` so CLI `[P]` online preview handles HTTP headers, proxies, and DNS reliably.

---

## Suggested Execution Sequence

1. **Milestone 1 (Stability Foundation — Tier 1):** Fix companion `.lrc` retention, `LibraryManager` SQLite locks, queue pause/resume + startup recovery, `Aria2Engine` semaphore/size check, and search `work_type`/`max_price`.
2. **Milestone 2 (Native Multi-Folder Online Streaming MVP):** Implement `/api/works/{code}/tracks?mode=stream`, allowlisted `/api/media/proxy`, `/api/media/online-lyrics`, dual-source `WorkInspectorModal` tree playback (Audio, Video, Images, Text, Subtitles), and `PlayerContext` quality toggle + A–B loop + `mediaSession`.
3. **Milestone 3 (UI Polish, Security & Bundle Optimization — Tiers 2 & 3):** Fix Tailwind/Checkbox primitives & WS progress events, harden loopback CORS + media security headers, make navigation + player mobile-responsive, and split routes with `React.lazy`.
