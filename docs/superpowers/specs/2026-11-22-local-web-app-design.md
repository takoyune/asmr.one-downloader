# ASMR.ONE Downloader — Local Web Application Design Spec

**Date:** 2026-11-22  
**Status:** Approved for Implementation Planning  
**Scope:** Evolve `server/` (FastAPI) and `web/` (React 19 + TypeScript + Vite) to full CLI v1.6.0 parity plus Multi-Media Work Inspector, launched via `./asmr web`.

---

## 1. Goals & Global Constraints

1. **Single-Command Local Hosting**: Running `./asmr web` (or `asmr.bat web`) starts FastAPI + serves the built `web/dist` SPA on `http://127.0.0.1:8000` and opens the user's browser automatically (`--host`, `--port`, `--no-open` supported).
2. **Git Tracking Boundary**: Keep `server/` and `web/` listed in `.gitignore` during local development and testing. Add `fastapi` and `uvicorn[standard]` to `requirements-optional.txt`.
3. **Full CLI v1.6.0 Parity + Multi-Media**:
   - Online Search & Discovery (keyword, `$tagw:`, `$va:`, `$circle:`, filters, sort, search history, audio preview).
   - Selective Download & Batch `.txt`/URL import honoring `.cache/<code >.json`.
   - Queue Management (priority, pause/resume/retry/remove/clear, full post-download pipeline: cover art, Mutagen tagging, archive extraction, `.m3u` playlist, SQLite registration).
   - Multi-Media Work Inspector for downloaded works (Audio → persistent bottom player with `.lrc`/`.vtt` synced lyrics; Images → gallery lightbox; Video → HTML5 Range-streamed modal; Text/LRC/VTT/PDF → in-browser reader; OS Open Folder).
   - Favorites (star/unstar, filter tab).
   - Library Maintenance Tools (Metadata Sync, Disk Health Audit, Lossless Quality Upgrade Scanner, Smart `.m3u` Playlist, Local Auto-Import) and FFmpeg EBU R128 Transcoder.
   - Full `ConfigSchema` settings parity (including Aria2, scheduled throttling, language priorities, transcoder defaults).
   - Statistics & System Utilities (mirror diagnostics, DB repair, cache cleaner, live `singularity.log` viewer, dependency checks, GitHub release check).
4. **Security & Path Safety**:
   - All media streaming and work file listing endpoints MUST resolve paths cleanly and reject any path traversal outside the work's registered `local_path` (or `output_dir`) with HTTP 400/403.
   - `open-folder` endpoint MUST only accept requests from loopback clients (`127.0.0.1`, `::1`, `localhost`).
5. **CLI & Test Preservation**: Do not break any existing CLI commands, `pytest tests/` (31 tests), or `verify.py` (108 checks).

---

## 2. UI/UX Architecture (Kikoeru + Feishin Hybrid — Anti-AI-Slop & Zero-Emoji SVG Spec)

- **Zero-Emoji Rule**: Never render Unicode emojis anywhere in the Web UI (labels, nav, buttons, badges, toasts, placeholders, empty states). Use `@phosphor-icons/react` / `lucide-react` consistently plus custom inline SVGs (ASMR.ONE Studio emblem, active-track audio waveform SVG, custom vinyl/cassette no-cover SVG, and clean empty-state SVGs).
- **Anti-AI-Slop Design Direction**:
  - **Typography**: Explicitly load and pair `@fontsource/manrope` / `@fontsource-variable/geist` for UI headings/body with `@fontsource/jetbrains-mono` (`tabular-nums`) for RJ/VJ codes, bitrates, LUFS, file sizes, timestamps, and paths. Never fall back to generic Inter/Roboto.
  - **Tactile Palette & Materiality**: Preserve warm slate dark (`#14171C` / `#1C2028`) and warm paper light (`#F6F5F1` / `#FFFFFF`) with muted ochre-amber (`#E8A33D`) and patina teal (`#4FB8B0`) accents. No pure `#000000` backgrounds, no neon purple/blue glow gradients, no uniform bouncy drop-shadow cards. Use crisp `1px` hairline borders, subtle inset/top-edge studio highlights, and hardware-inspired audio transport controls.
  - **Layout Variety**: Mix full-bleed cover artwork headers, hairline tables, split inspector panes, and horizontal rule dividers so every screen does not look like an identical 3-column SaaS card grid.
- **Palette & Theme**: Preserve existing `--bg`, `--surface`, `--border`, `--text`, `--text-muted`, `--accent` (`#E8A33D`), `--accent-cool` (`#4FB8B0`) CSS tokens in `web/src/index.css`, managed by a `ThemeProvider` supporting Dark (default) and Light modes persisted in `localStorage`.
- **Navigation (`NavRail`)**:
  - `Discover` (`/discover`)
  - `Download` (`/`)
  - `Library` (`/library`)
  - `Queue` (`/queue`)
  - `Tools` (`/tools`)
  - `Settings` (`/settings`)
  - `Statistics` (`/stats`)
  - `System` (`/system`)
  - Footer: Active API mirror status badge, WebSocket status dot, Light/Dark toggle.
- **Persistent Bottom Mini-Player (`PlayerBar` + `PlayerProvider`)**:
  - Anchored across all routes; reserves bottom padding (`pb-24`) in `<main>` when a track is loaded.
  - Controls: Cover thumbnail, Track & Work title, Prev / Play-Pause / Next, Seek bar with buffered/duration time, `-10s` / `+10s` skip, Playback Speed (`0.75x`, `1.0x`, `1.25x`, `1.5x`, `2.0x`), Loop toggle (`none` / `one` / `all`), Sleep Timer (`off` / `15m` / `30m` / `60m` / `track`), Volume slider, **Expand Now Playing + Synced Lyrics Drawer**.
  - Lyrics Drawer parses `/api/media/lyrics` timed entries (`{ ms, text }[]`), highlights the active line, auto-scrolls, and lets the user click any line to seek.

---

## 3. Backend API Contract (`server/main_server.py` + `server/routes/`)

### Error Envelope
Every non-2xx HTTP error returns JSON:
```json
{
  "error": {
    "code": "not_found | bad_request | forbidden | internal_error",
    "message": "Human-readable message",
    "details": null
  }
}
```
Implemented via FastAPI exception handlers on `HTTPException` and `RequestValidationError`.

### Endpoint Groups
1. **Works & Discovery**:
   - `GET /api/search?keyword=&page=1&sort=dl_count&order=desc&subtitled=false&work_type=&min_price=0&max_price=0` → `{ works, total_count, page, total_pages }`
   - `GET /api/search/history?limit=15` → `{ history: [{ query, searched_at }] }`
   - `GET /api/works/local?query=&sort=downloaded_at&order=desc&favorites_only=false&limit=100&offset=0` → `{ items, total }` (also keep array compatibility or update `api.ts` atomically)
   - `GET /api/works/{code}` & `GET /api/works/{code}/tracks` & `GET /api/works/{code}/preview`
   - `POST /api/works/scan` (scans `config.output_dir`, supports `RJ`/`VJ`)
   - `DELETE /api/works/{code}` (optional `delete_files=false`)
2. **Work Multi-Media Files & Streaming**:
   - `GET /api/works/{code}/files` → `{ rj_id, local_path, tree, counts: { audio, image, video, text, other } }`
   - `GET /api/media/stream?work_code=&rel_path=` → `200`/`206 Partial Content` with `Accept-Ranges: bytes`, `Content-Range`, `Content-Type`
   - `GET /api/media/lyrics?work_code=&rel_path=` → `{ found, source_file, lines: [{ ms, text }] }`
   - `POST /api/works/{code}/open-folder` (loopback-only)
3. **Favorites**:
   - `GET /api/favorites`
   - `POST /api/favorites/{code}`
   - `DELETE /api/favorites/{code}`
4. **Queue & Batch Download**:
   - `POST /api/queue` `{ rj_ids: string[], selected_paths?: Record<string, string[]> }` (persists selection to `.cache/{code}.json`)
   - `POST /api/download/parse-batch` `{ text: string }` → `{ codes: string[], already_in_library: string[] }`
   - `GET /api/queue`, `PATCH /api/queue/{code}`, `DELETE /api/queue/{code}`, `DELETE /api/queue`, `POST /api/queue/start`, `POST /api/queue/pause`
5. **Library Tools & Transcoder (Background Jobs + WS Events)**:
   - `POST /api/tools/sync-metadata`
   - `GET /api/tools/audit-health`
   - `POST /api/tools/auto-import` `{ directory: string }`
   - `POST /api/tools/smart-playlist` `{ keyword?, favorites_only?, rating_min?, output_name? }`
   - `POST /api/tools/lossless-scan`
   - `GET /api/transcoder/status` → `{ ffmpeg_available, transcode_format, transcode_bitrate, normalize_loudness, target_lufs }`
   - `POST /api/transcoder/run` `{ path_or_code, target_format, bitrate, normalize, target_lufs, delete_original }`
6. **Settings, Stats, System & Logs**:
   - `GET /api/settings`, `POST /api/settings` (all `ConfigSchema` fields, typed JSON)
   - `GET /api/stats` (summary + top circles + top tags + format counts)
   - `GET /api/mirrors`, `POST /api/mirrors/select-fastest`
   - `POST /api/system/db/repair`, `GET /api/system/cache/scan`, `POST /api/system/cache/clean`
   - `GET /api/system/info` (version, optional dependency & binary availability: `aria2c`, `ffmpeg`, `mutagen`, `pillow`, `rapidfuzz`, `pygame`)
   - `GET /api/system/logs?lines=200&level=ALL`
   - `GET /api/system/update-check`
7. **WebSocket `/ws/progress`**:
   - Unified event envelope: `file_progress`, `job_started`, `job_completed`, `job_failed`, `tool_progress`, `tool_completed`, `transcode_progress`, `transcode_completed`, `queue_updated`.
8. **Static SPA Hosting**:
   - Serve `web/dist` static assets and fallback `index.html` for client-side routes when `web/dist/index.html` exists (after all `/api` and `/ws` routes).

---

## 4. Verification Strategy

- **Backend**: `pytest` unit/integration tests using FastAPI `TestClient` + temp directories + `:memory:`/temp SQLite DBs covering bug fixes, path traversal protection, HTTP Range streaming, search/favorites/tools/transcoder/settings endpoints, and CLI `web` command registration.
- **Frontend**: `npm run build` (`tsc -b && vite build`) + `npm run lint` (`oxlint`).
- **End-to-End**: Headless Playwright verification (`webapp-testing`) against a live `uvicorn` instance serving `web/dist` on a local port, confirming zero console/page errors, all routes render, and interactive state works.
- **Project Regression**: `pytest tests/ -v` and `CI=true python verify.py` both pass with 0 failures.
