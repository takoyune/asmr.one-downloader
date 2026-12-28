# Adversarial Review Remediation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve all 6 `CRITICAL` blockers and the highest-impact `HIGH`/`MEDIUM`/`LOW` findings from the 4-way adversarial review across `main/`, `server/`, `web/`, and `tests/`.

**Architecture:** Fix core download/archive/transcoder/work-code integrity in `main/`, harden FastAPI lifecycle/security/media-proxy/tool-WS contracts in `server/`, resolve UI/style/WCAG contrast/mobile overlap/state recovery/pagination issues in `web/`, and align test suites & CI.

**Tech Stack:** Python 3.12+ (`aiohttp`, `FastAPI`, `sqlite3`, `pydantic`, `pytest`), TypeScript + React 19 + Vite + Tailwind CSS v3.4.

**Spec:** `adversarial_review_report.md`

## Global Constraints

- Never use emojis anywhere in `web/src/` (use `@phosphor-icons/react` or custom SVGs).
- Keep `server/` and `web/` in `.gitignore` per project convention while ensuring `pytest tests/ -v --tb=short`, `$env:CI='true'; .\venv\Scripts\python.exe verify.py`, `npx oxlint`, and `npm run build` in `web/` all pass with 0 errors and 0 warnings.
- Always update `CHANGELOG.md` when changes are made.

---

### Task 1: Core Engine Integrity Fixes (`F-01`, `F-02`, `F-08`, `F-09`, `F-10`, `F-12`, `F-19`, `F-25`)

**Files:**
- Modify: `main/orchestrator.py`
- Modify: `main/aria2_engine.py`
- Modify: `main/transcoder/ffmpeg_engine.py`
- Modify: `main/app.py`
- Modify: `main/network.py`
- Modify: `main/library.py`
- Modify: `main/config.py`

- [x] **Step 1**: Fix `_download_segmented` in `main/orchestrator.py` to require HTTP `206` on `Range` requests, preserve already completed `.part{i}` files on retry/error, and roll back byte counters when a segment fails.
- [x] **Step 2**: Fix `_extract_and_flatten_archive` in `main/orchestrator.py` to extract into a temporary staging directory (`out_dir.parent / f".{out_dir.name}_extract_tmp"`), reject symlinks/`\`/`..`, safely handle `foo/foo/` nested single-folder flattening via a temporary rename, and only remove the staging directory on failure so pre-existing `out_dir` contents are never wiped.
- [x] **Step 3**: Fix `categorize_path` / `parse_hierarchy` in `main/orchestrator.py` when `sort_files=True` to preserve relative subfolder paths under the category folder (`Audio/<rel_parent>/filename`) so variant folders (`SEあり/01.mp3` vs `SEなし/01.mp3`) never overwrite each other; normalize `str(track.save_path)` before Windows `\\?\` prefixing for `db.file_state_get` / `file_state_update`.
- [x] **Step 4**: Fix `Aria2Engine.download` in `main/aria2_engine.py` to use `stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.PIPE` (preventing pipe-buffer deadlock), redact proxy credentials in debug logs, and clean up `.aria2` control files on failure.
- [x] **Step 5**: Fix `FFmpegEngine.transcode_and_normalize` in `main/transcoder/ffmpeg_engine.py` to support `.ogg` (`libvorbis`), `.opus` (`libopus`), `.m4a` (`aac`), never combine `-af loudnorm` with `-c:a copy`, and pass `-map_metadata 0` with a subprocess timeout.
- [x] **Step 6**: Fix `BJ` prefix handling in `main/app.py` (`get_track_lookup_id`), `main/network.py` (`fetch_work_info`, `fetch_tracks_raw`, `fetch_online_audio_preview`), and `main/library.py` (`check_quality_upgrades`, `generate_smart_playlist` stripped-prefix join), and make `ConfigManager.save()` atomic via temporary file replacement while preserving partial valid fields in `ConfigManager.load()`.

---

### Task 2: FastAPI Server Security, Lifecycle, Media & Contract Fixes (`F-03`, `F-04`, `F-05`, `F-07`, `F-13`, `F-14`, `F-16`, `F-18`, `F-27`, `F-29`, `F-35`, `F-36`, `F-37`)

**Files:**
- Modify: `server/main_server.py`
- Modify: `server/schemas.py`
- Modify: `server/ws_hub.py`
- Modify: `server/media_utils.py`
- Modify: `server/routes/tools.py`
- Modify: `server/routes/media.py`
- Modify: `server/routes/works.py`
- Modify: `server/routes/system.py`
- Modify: `main/network.py`

- [x] **Step 1**: Fix `lifespan` in `server/main_server.py` to await cancelled background tasks (`asyncio.gather(..., return_exceptions=True)`) and reset orphaned `'active'` queue items to `'pending'` on startup before closing `deps._db`; add WebSocket `Origin` validation on `/ws/progress` and CSRF/Origin protection middleware for non-GET browser requests with an `Origin` header.
- [x] **Step 2**: Unify transcoder WebSocket and status keys in `server/routes/tools.py` (`tool="transcoder"` in `tool_progress` + `transcode_progress` and support both `"transcoder"` and `"transcode"` in `/api/tools/status`), and relax `_resolve_transcode_target` for registered library works (`row["local_path"]`) so auto-imported works can be transcoded.
- [x] **Step 3**: Harden `server/routes/media.py` and `main/network.py`: expand `_ATTACHMENT_ONLY_EXTS` to include `.xml`, `.xsl`, `.js`, `.mjs`, `.mhtml`, enforce `allow_redirects=False` (or validate redirect host against `_validate_allowed_stream_url`) in `/api/media/proxy`, cap `/api/media/online-lyrics` reads to 2 MiB, sanitize upstream error messages, and add `Content-Security-Policy` headers on inline media.
- [x] **Step 4**: Fix `server/schemas.py` and `server/routes/system.py` to validate `output_dir` (non-empty) and `mirror` (`http://`/`https://`), normalize `None` vs `""` for `proxy` and `dns` before comparing `prev_network_tuple != new_network_tuple` so saving settings without changing proxy/dns never triggers `reset_kernel()`, and count only `pending`/`active` items in `/api/stats` `queue_length`.
- [x] **Step 5**: Fix `server/routes/works.py` and `server/media_utils.py`: preserve upstream `total_count` in `/api/search` pagination, avoid caching empty/failed `/api/tags` or `/api/vas` responses for 600s, fix exact word matching in local tag deduplication, use `_launch_background_tool` pattern in `scan_library`, and avoid false-positive single-file `.lrc` fallback when stem doesn't match in multi-track folders.

---

### Task 3: Frontend UI, Style, WCAG Contrast, Mobile Layout & State Fixes (`F-03`, `F-12`, `F-28`, `F-29`, `F-30`, `F-31`, `F-41`, `F-42`)

**Files:**
- Modify: `web/src/index.css`
- Modify: `web/src/lib/ws.ts`
- Modify: `web/src/lib/format.ts`
- Modify: `web/src/lib/trackUtils.ts`
- Modify: `web/src/components/ui/input.tsx`
- Modify: `web/src/components/NavRail.tsx`
- Modify: `web/src/components/download/RjCodeInput.tsx`
- Modify: `web/src/components/download/TrackTreeSelector.tsx`
- Modify: `web/src/contexts/PlayerContext.tsx`
- Modify: `web/src/components/library/WorkInspectorModal.tsx`
- Modify: `web/src/pages/ToolsPage.tsx`
- Modify: `web/src/pages/SettingsPage.tsx`
- Modify: `web/src/pages/LibraryPage.tsx`
- Modify: `web/src/pages/QueuePage.tsx`
- Modify: `web/src/pages/DownloadPage.tsx`
- Modify: `web/src/pages/DiscoverPage.tsx`

- [x] **Step 1**: Fix WCAG AA color contrast tokens in `web/src/index.css` (Light mode `--accent: #9A5710`, `--accent-cool: #1F6E68`, `--success: #286E34`, `--error: #A83825`; Dark mode `--error: #E06C54`), fix Tailwind v3 `focus-visible:ring-2` in `web/src/components/ui/input.tsx`, and replace undefined `text-warning` with `text-accent` in `web/src/components/download/TrackTreeSelector.tsx`.
- [x] **Step 2**: Fix mobile hamburger header overlap across pages by adding mobile left padding (`pl-14 md:pl-8`) or a clean mobile top offset in `NavRail.tsx` / `App.tsx`, and fix `<1024px` vertical scrolling in `DownloadPage.tsx` (`overflow-y-auto lg:overflow-hidden`).
- [x] **Step 3**: Fix `ToolsPage.tsx` and `ws.ts` to listen for `"transcoder"` (and `"transcode"`) in `getToolsStatus()` and `tool_progress` / `tool_completed` / `transcode_progress` / `transcode_completed`, hydrating completed `result` and `error` on mount.
- [x] **Step 4**: Fix `PlayerContext.tsx` (`loadedmetadata` listener cleanup in `useEffect` return, move `setPlayNonce` out of `setCurrentIndex` state updater, fix `navigator.mediaSession.setActionHandler("pause")` to explicitly pause `audio.pause()`, and load `api.getPlayHistory()` checkpoint on track load), and fix `WorkInspectorModal.tsx` (`preferOnline` only when `work.source === "online"`, add `"other"` tab when `counts.other > 0`, and use `pendingResumeSecRef` / `seek` cleanly).
- [x] **Step 5**: Fix `RjCodeInput.tsx` (`URL_CODE_REGEX` supporting `/work/(?:RJ|VJ|BJ)?\d{6,}`), `trackUtils.ts` (preserve `"video"` type instead of mapping to `"other"`), `SettingsPage.tsx` (preserve `null` for empty `proxy`/`dns` and include `{year}` in template tokens), `LibraryPage.tsx` (wait for `tool_completed` on `scan` instead of premature 1.2s timer), and `QueuePage.tsx` / `DownloadPage.tsx` (allow clicking **Start Queue** to recover orphaned active items when queue processor isn't actively progressing).

---

### Task 4: Test Suite & Verification Updates (`F-32`, `F-33`)

**Files:**
- Modify: `verify.py`
- Modify: `tests/test_server_api.py`
- Modify: `tests/test_server_media.py`
- Modify: `CHANGELOG.md`

- [x] **Step 1**: Fix `verify.py` to avoid polluting live `history.db` (use temporary/in-memory DB for CRUD checks and close all created `LibraryVault` connections) and skip `.worktrees` / `.superpowers` directories during syntax walks.
- [x] **Step 2**: Add regression tests in `tests/test_server_api.py` and `tests/test_server_media.py` covering transcoder status/WS key alignment, segmented HTTP 200 rejection, archive extraction staging & `foo/foo` flattening, proxy/dns null normalization on settings save, and `.xml`/`.js` attachment headers.
- [x] **Step 3**: Run `pytest`, `verify.py`, `oxlint`, and `npm run build`, and update `CHANGELOG.md`.
