# ASMR.ONE Local Web Application Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the experimental `server/` FastAPI backend and `web/` React frontend into a complete, locally-hosted multi-media web application matching CLI v1.6.0 capabilities, launched via `./asmr web`.

**Architecture:** Modularize `server/` into typed Pydantic schemas, FastAPI routers (`works`, `media`, `queue`, `tools`, `system`), and a shared WebSocket event hub while reusing `main/` core services (`ConfigManager`, `LibraryVault`, `NetworkKernel`, `Orchestrator`, `LibraryManager`, `AudioTranscoderManager`, `CLIPlayer` LRC parser). Upgrade `web/` with `ThemeProvider`, `PlayerProvider` (persistent bottom audio player + synced `.lrc` drawer), a multi-media Work Inspector (audio, image lightbox, video modal, text/PDF viewer), Discover online search, Tools & Transcoder dashboard, full Settings, and live `singularity.log` tailing, served directly as a static SPA by FastAPI.

**Tech Stack:** Python 3.10+, FastAPI, Uvicorn, Pydantic v2, Pytest, React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui, `wouter`, `framer-motion`, `@phosphor-icons/react`, `lucide-react`, `sonner`, Playwright (E2E verification).

**Spec:** [`docs/superpowers/specs/2026-11-22-local-web-app-design.md`](../specs/2026-11-22-local-web-app-design.md)

---

## Global Constraints

- Do NOT break existing CLI commands, `pytest tests/` (31 existing tests), or `verify.py` (108 checks).
- Keep `server/` and `web/` listed in `.gitignore` while building & testing locally (do NOT `git add -f` `server/` or `web/`).
- **Zero-Emoji & Anti-AI-Slop UI Rule**: Never use Unicode emojis anywhere in `web/src/`. Use consistent SVG icons (`@phosphor-icons/react` / `lucide-react`) plus custom inline SVGs (brand emblem, active waveform SVG, no-cover vinyl/reel SVG, empty states). Load bundled `@fontsource/manrope`, `@fontsource-variable/geist`, and `@fontsource/jetbrains-mono` (`tabular-nums`). Avoid neon purple/cyan gradients, pure `#000`, and uniform drop-shadow card grids; use tactile studio hairline dividers, warm slate/paper surfaces, and amber/teal accents.
- Every HTTP error returned by `server/` MUST follow `{ "error": { "code": "...", "message": "...", "details": ... } }`.
- Media streaming (`/api/media/stream`, `/api/media/lyrics`, `/api/works/{code}/files`) MUST enforce strict path-traversal containment inside the work's `local_path` (HTTP 400/403 on escape).
- `/api/works/{code}/open-folder` MUST reject non-loopback client IPs.
- Add `fastapi` and `uvicorn[standard]` to `requirements-optional.txt`.
- Update `CHANGELOG.md` upon completion.

---

## Phase-to-Skill Routing Matrix (`route-me`)

| Phase | Tasks | Active Skills Routed via `route-me` | Purpose |
|---|---|---|---|
| **Planning & Contracts** | Pre-exec | `brainstorming`, `writing-plans`, `api-and-interface-design` | Lock REST/WS contracts, error envelopes, TypeScript types, and task decomposition |
| **Phase 1: Backend Hardening & Core API** | Tasks 1–3 | `test-driven-development`, `api-and-interface-design`, `backend-patterns` | Fix `server/` bugs, build Range media streaming + path safety, search/favorites/tools/transcoder/system routers, `./asmr web` + SPA static serving |
| **Phase 2: Web Shell, Theme & Persistent Audio Player** | Tasks 4–5 | `ui-ux-pro-max`, `frontend-design`, `frontend-patterns`, `vercel-composition-patterns` | Unified API client + WS hub, `ThemeProvider`, bundled typography (`Manrope`/`Geist`/`JetBrains Mono`), custom SVG brand/waveform artwork, `PlayerProvider` + `PlayerBar` + synced `.lrc` Lyrics Drawer, updated `NavRail` |
| **Phase 3: Discover, Selective Download & Multi-Media Inspector** | Tasks 6–7 | `ui-ux-pro-max`, `frontend-design`, `frontend-patterns`, `vercel-composition-patterns` | `DiscoverPage` (online search/filters/preview), `DownloadPage` (batch `.txt`, selective tree), `LibraryPage` + `WorkInspectorModal` (audio/image lightbox/video/text-PDF) |
| **Phase 4: Tools & Transcoder, Full Settings, Stats & Live System Logs** | Task 8 | `ui-ux-pro-max`, `frontend-patterns`, `backend-patterns` | `ToolsPage` (Metadata Sync, Health Audit, Lossless Scanner, Smart M3U, Auto-Import, FFmpeg R128), full `SettingsPage`, enriched `StatsPage`, `SystemPage` with live log viewer |
| **Phase 5: Build, E2E Verification & Final Review** | Task 9 | `webapp-testing`, `web-design-guidelines`, `verification-before-completion`, `requesting-code-review` | `tsc -b && vite build`, `oxlint`, Playwright E2E against live `./asmr web`, full `pytest` + `verify.py`, final code review & `CHANGELOG.md` |

---

## File Map

### Backend & CLI (`server/`, `main.py`, `tests/`, `requirements-optional.txt`)
- Modify: `requirements-optional.txt` (add `fastapi`, `uvicorn[standard]`, `httpx` or keep `httpx` in `requirements-dev.txt` for FastAPI `TestClient`)
- Modify: `requirements-dev.txt` (ensure `httpx` is listed for FastAPI `TestClient`)
- Modify: `main.py` (add `web` Typer command launching `uvicorn`)
- Modify: `server/errors.py` (consistent JSON error envelope & exception handlers)
- Modify: `server/deps.py` (shared `LibraryVault`, `ConfigManager`, `NetworkKernel`, `JobStatusStore`)
- Create: `server/schemas.py` (all Pydantic request/response models)
- Create: `server/ws_hub.py` (thread-safe / async-safe WebSocket manager & `WebSocketProgressReporter`)
- Create: `server/media_utils.py` (safe path containment, MIME detection, HTTP Range streaming, LRC/VTT parser, local work tree builder)
- Create: `server/routes/__init__.py`, `server/routes/works.py`, `server/routes/media.py`, `server/routes/queue.py`, `server/routes/tools.py`, `server/routes/system.py`
- Modify: `server/main_server.py` (wire routers, error handlers, WebSocket `/ws/progress`, static `web/dist` SPA mount)
- Create: `tests/test_server_api.py`, `tests/test_server_media.py`

### Frontend (`web/src/`)
- Modify: `web/vite.config.ts` (dev proxy `/api` and `/ws` to `http://127.0.0.1:8000`)
- Modify: `web/src/lib/api.ts` (typed endpoints + relative `/api` base for unified serving)
- Modify: `web/src/lib/ws.ts` (relative `ws(s)://${location.host}/ws/progress` + typed tool/transcode/queue events)
- Create: `web/src/contexts/ThemeContext.tsx` (Dark/Light toggle)
- Create: `web/src/contexts/PlayerContext.tsx` (HTML5 `<audio>`, playlist queue, speed, loop, sleep timer, `.lrc` lyrics sync)
- Create: `web/src/components/player/PlayerBar.tsx` & `web/src/components/player/LyricsDrawer.tsx`
- Create: `web/src/components/library/WorkInspectorModal.tsx` (folder tree + Audio / Image Lightbox / Video Modal / Text-PDF Reader + Open Folder)
- Create: `web/src/pages/DiscoverPage.tsx`
- Create: `web/src/pages/ToolsPage.tsx`
- Modify: `web/src/components/NavRail.tsx`, `web/src/App.tsx`
- Modify: `web/src/components/download/RjCodeInput.tsx` (support `RJ` and `VJ` codes + URL paste)
- Modify: `web/src/pages/DownloadPage.tsx` (honor `selectedPaths`, add batch `.txt` upload/paste)
- Modify: `web/src/pages/LibraryPage.tsx`, `web/src/components/library/LibraryGrid.tsx`, `web/src/components/library/LibraryTable.tsx` (Favorites tab/star, open `WorkInspectorModal`, sorting)
- Modify: `web/src/pages/QueuePage.tsx`, `web/src/components/queue/QueueTable.tsx`
- Modify: `web/src/pages/SettingsPage.tsx` (all `ConfigSchema` fields)
- Modify: `web/src/pages/StatsPage.tsx` (top circles/tags/format breakdowns)
- Modify: `web/src/pages/SystemPage.tsx` (live `singularity.log` viewer, system dependencies, update check)

---

### Task 1: Server Foundation, Error Envelope, WebSocket Hub & CLI `web` Command

**Files:**
- Modify: `requirements-optional.txt`
- Modify: `requirements-dev.txt`
- Modify: `main.py`
- Modify: `server/errors.py`
- Modify: `server/deps.py`
- Create: `server/schemas.py`
- Create: `server/ws_hub.py`
- Modify: `server/main_server.py`
- Test: `tests/test_server_api.py`

**Interfaces:**
- Produces:
  - `server/errors.py`: `AppAPIError`, `NotFoundError`, `BadRequestError`, `ForbiddenError`, `register_exception_handlers(app)`
  - `server/ws_hub.py`: `WebSocketHub` (`connect`, `disconnect`, `broadcast(dict)`, `broadcast_threadsafe(dict, loop)`), `WebSocketProgressReporter`
  - `server/schemas.py`: `QueueAddRequest`, `BatchParseRequest`, `SettingsUpdate`, `AutoImportRequest`, `SmartPlaylistRequest`, `TranscodeRunRequest`
  - `main.py`: `web_cmd(host: str = "127.0.0.1", port: int = 8000, no_open: bool = False)`

- [ ] **Step 1: Write failing tests for error envelope, settings serialization, and `asmr web --help`**

Create `tests/test_server_api.py`:
```python
import importlib.util
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from typer.testing import CliRunner


def test_cli_web_command_exists():
    root_main = Path(__file__).resolve().parent.parent / "main.py"
    spec = importlib.util.spec_from_file_location("root_main", root_main)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    runner = CliRunner()
    res = runner.invoke(mod.app, ["web", "--help"])
    assert res.exit_code == 0
    assert "--port" in res.output
    assert "--no-open" in res.output


def test_error_envelope_and_settings_serialization(tmp_path):
    from main.config import ConfigManager, ConfigSchema
    from server.main_server import app
    from server.deps import get_config

    cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path)))
    app.dependency_overrides[get_config] = lambda: cfg
    try:
        client = TestClient(app)
        resp = client.get("/api/settings")
        assert resp.status_code == 200
        data = resp.json()
        assert data["output_dir"] == str(tmp_path)
        assert "use_aria2" in data

        bad = client.get("/api/works/NOT_A_CODE")
        assert bad.status_code == 400
        body = bad.json()
        assert body["error"]["code"] == "bad_request"
        assert "Invalid work code" in body["error"]["message"]
    finally:
        app.dependency_overrides.clear()
```

- [ ] **Step 2: Run test to verify it fails**

Run: `.\venv\Scripts\python.exe -m pytest tests/test_server_api.py -v`
Expected: FAIL (`web` command missing, error envelope missing `error.code`, or `Path` serialization failure).

- [ ] **Step 3: Implement `server/errors.py`, `server/schemas.py`, `server/ws_hub.py`, `server/deps.py`, `main.py` (`web` command), and update `requirements-optional.txt` / `requirements-dev.txt`**

Update `requirements-optional.txt` (append `fastapi`, `uvicorn[standard]`) and `requirements-dev.txt` (add `httpx`).
Implement `server/errors.py`:
```python
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class AppAPIError(HTTPException):
    def __init__(self, status_code: int, code: str, detail: str, details=None):
        super().__init__(status_code=status_code, detail=detail)
        self.code = code
        self.details = details


class NotFoundError(AppAPIError):
    def __init__(self, detail: str):
        super().__init__(status_code=404, code="not_found", detail=detail)


class BadRequestError(AppAPIError):
    def __init__(self, detail: str):
        super().__init__(status_code=400, code="bad_request", detail=detail)


class ForbiddenError(AppAPIError):
    def __init__(self, detail: str):
        super().__init__(status_code=403, code="forbidden", detail=detail)


def _status_to_code(status_code: int) -> str:
    return {
        400: "bad_request",
        401: "unauthorized",
        403: "forbidden",
        404: "not_found",
        409: "conflict",
        422: "validation_error",
    }.get(status_code, "internal_error")


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppAPIError)
    async def app_api_error_handler(_req: Request, exc: AppAPIError):
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": {"code": exc.code, "message": str(exc.detail), "details": exc.details}},
        )

    @app.exception_handler(HTTPException)
    async def http_exception_handler(_req: Request, exc: HTTPException):
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": {"code": _status_to_code(exc.status_code), "message": str(exc.detail), "details": None}},
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(_req: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=422,
            content={"error": {"code": "validation_error", "message": "Request validation failed", "details": exc.errors()}},
        )
```

Implement `server/schemas.py` with full `ConfigSchema` parity for `SettingsUpdate` and typed request models (`QueueAddRequest`, `QueuePriorityRequest`, `BatchParseRequest`, `AutoImportRequest`, `SmartPlaylistRequest`, `TranscodeRunRequest`).
Implement `server/ws_hub.py` with `WebSocketHub` and `WebSocketProgressReporter` using `asyncio.get_running_loop()` safely and storing `event_loop` for worker-thread broadcasts (`broadcast_threadsafe`).
Implement `serialize_config(config: ConfigManager) -> dict` in `server/deps.py` or `server/schemas.py` converting `Path` fields to `str`.
Add `@app.command("web")` in `main.py` using `uvicorn.run("server.main_server:app", host=host, port=port)` and `webbrowser.open(...)` on a short timer unless `no_open` is set (graceful message if `fastapi`/`uvicorn` missing).

- [ ] **Step 4: Run tests to verify they pass**

Run: `.\venv\Scripts\python.exe -m pytest tests/test_server_api.py -v`
Expected: PASS

---

### Task 2: Media Files Tree, HTTP Range Streaming & Synced Lyrics Endpoints (`server/media_utils.py`, `server/routes/media.py`)

**Files:**
- Create: `server/media_utils.py`
- Create: `server/routes/media.py`
- Modify: `server/main_server.py`
- Test: `tests/test_server_media.py`

**Interfaces:**
- Produces:
  - `server/media_utils.py`:
    - `resolve_safe_work_path(work_root: Path, rel_path: str) -> Path` (raises `ForbiddenError`/`BadRequestError` on escape)
    - `classify_media_type(path: Path) -> Literal["audio", "image", "video", "text", "other"]`
    - `build_local_file_tree(work_root: Path) -> tuple[list[dict], dict[str, int]]`
    - `parse_lyrics_entries(path: Path) -> list[dict]` (`[{"ms": int, "text": str}]`, supports `.lrc` and `.vtt`)
    - `find_companion_lyrics(audio_path: Path, work_root: Path) -> Optional[Path]`
  - `server/routes/media.py`:
    - `GET /api/works/{code}/files`
    - `GET /api/media/stream?work_code=&rel_path=` (HTTP 200 / 206 Range support)
    - `GET /api/media/lyrics?work_code=&rel_path=`
    - `POST /api/works/{code}/open-folder` (loopback-only)

- [ ] **Step 1: Write failing tests for path traversal containment, file categorization, HTTP Range streaming, and lyrics parsing**

Create `tests/test_server_media.py` testing:
- `resolve_safe_work_path` rejects `../../secret.txt` and absolute paths with `ForbiddenError` (403) or `BadRequestError` (400).
- `GET /api/works/RJ012345/files` returns tree + counts for `.mp3`, `.jpg`, `.mp4`, `.txt`, `.lrc`.
- `GET /api/media/stream?work_code=RJ012345&rel_path=01.mp3` returns `200` full body and `206` with `Content-Range: bytes 0-9/30` when `Range: bytes=0-9` header is sent.
- `GET /api/media/stream?work_code=RJ012345&rel_path=../../etc/passwd` returns `403`.
- `GET /api/media/lyrics?work_code=RJ012345&rel_path=01.mp3` discovers `01.lrc` and returns timed lines `[{"ms": 0, "text": "Hello"}]`.

- [ ] **Step 2: Run test to verify it fails**

Run: `.\venv\Scripts\python.exe -m pytest tests/test_server_media.py -v`
Expected: FAIL (`server.media_utils` not found).

- [ ] **Step 3: Implement `server/media_utils.py` and `server/routes/media.py` and mount in `server/main_server.py`**

Implement `resolve_safe_work_path` checking `resolved == root or root in resolved.parents`.
Implement HTTP Range parser (`bytes=start-end`) streaming chunks via `StreamingResponse` (`206 Partial Content`, `Accept-Ranges: bytes`, `Content-Range`, `Content-Length`, `Content-Type`).
Implement LRC/VTT timestamp parsing reusing `CLIPlayer.load_lyrics_text` regex pattern or shared parser.

- [ ] **Step 4: Run tests to verify they pass**

Run: `.\venv\Scripts\python.exe -m pytest tests/test_server_media.py -v`
Expected: PASS

---

### Task 3: Search, Selective Queue, Favorites, Tools, Transcoder, System & Static SPA Serving (`server/routes/*.py`)

**Files:**
- Create: `server/routes/__init__.py`
- Create: `server/routes/works.py`
- Create: `server/routes/queue.py`
- Create: `server/routes/tools.py`
- Create: `server/routes/system.py`
- Modify: `server/main_server.py`
- Modify: `tests/test_server_api.py`

**Interfaces:**
- Produces:
  - `works.py`: `GET /api/search`, `GET /api/search/history`, `GET /api/works/local`, `POST /api/works/scan`, `GET /api/works/{code}`, `GET /api/works/{code}/tracks`, `GET /api/works/{code}/preview`, `DELETE /api/works/{code}`, `GET /api/favorites`, `POST /api/favorites/{code}`, `DELETE /api/favorites/{code}`
  - `queue.py`: `POST /api/download/parse-batch`, `POST /api/queue`, `GET /api/queue`, `PATCH /api/queue/{code}`, `DELETE /api/queue/{code}`, `DELETE /api/queue`, `POST /api/queue/start`, `POST /api/queue/pause`
  - `tools.py`: `POST /api/tools/sync-metadata`, `GET /api/tools/audit-health`, `POST /api/tools/auto-import`, `POST /api/tools/smart-playlist`, `POST /api/tools/lossless-scan`, `GET /api/transcoder/status`, `POST /api/transcoder/run`
  - `system.py`: `GET /api/settings`, `POST /api/settings`, `GET /api/stats`, `GET /api/mirrors`, `POST /api/mirrors/select-fastest`, `POST /api/system/db/repair`, `GET /api/system/cache/scan`, `POST /api/system/cache/clean`, `GET /api/system/info`, `GET /api/system/logs`, `GET /api/system/update-check`
  - `server/main_server.py`: SPA static mount serving `web/dist` with `index.html` fallback for non-`/api` routes.

- [ ] **Step 1: Write failing tests in `tests/test_server_api.py` for favorites CRUD, selective queue caching, `start_queue` `sqlite3.Row` fix, scan `output_dir` fix, and system info/logs**

Add tests verifying:
- `POST /api/favorites/RJ012345` -> `GET /api/favorites` -> `DELETE /api/favorites/RJ012345`
- `POST /api/queue` with `selected_paths` writes `.cache/RJ012345.json`
- `POST /api/download/parse-batch` extracts `RJ`/`VJ` codes from `https://asmr.one/work/RJ012345` and flags duplicates in `db`
- `GET /api/stats` returns `total_works`, `total_size`, `queue_length`, `avg_size`, `top_circles`, `top_tags`
- `GET /api/system/info` & `GET /api/system/logs` return expected structured payloads

- [ ] **Step 2: Run test to verify they fail**

Run: `.\venv\Scripts\python.exe -m pytest tests/test_server_api.py -v`
Expected: FAIL (404 on new endpoints).

- [ ] **Step 3: Implement all routers (`works.py`, `queue.py`, `tools.py`, `system.py`) and wire into `server/main_server.py`**

Key fixes to ensure:
- Normalize codes with `normalize_work_code()` across all routes (`RJ` and `VJ` supported).
- Fix `start_queue` to read `item["status"]` / `item["rj_id"]`, honor `.cache/{code}.json` target filter, download `cover.jpg`, run `auto_transcode_enabled` post-job, call `db.register(meta, final_size, root_path)`, and generate `.m3u` playlist.
- Fix `scan_library` to scan `config.output_dir` and handle `RJ`/`VJ`.
- Run blocking `LibraryManager` / `AudioTranscoderManager` methods via `asyncio.to_thread(...)` broadcasting `tool_progress` / `transcode_progress` via `ws_hub.broadcast_threadsafe(...)`.
- Add SPA static serving from `web/dist` when built.

- [ ] **Step 4: Run all backend tests**

Run: `.\venv\Scripts\python.exe -m pytest tests/ -v`
Expected: All tests PASS.

---

### Task 4: Frontend API Client, WebSocket Hub, Theme & NavRail Shell (`web/src/`)

**Files:**
- Modify: `web/vite.config.ts`
- Modify: `web/src/lib/api.ts`
- Modify: `web/src/lib/ws.ts`
- Create: `web/src/contexts/ThemeContext.tsx`
- Modify: `web/src/components/NavRail.tsx`
- Modify: `web/src/App.tsx`

**Interfaces:**
- Produces:
  - `web/src/lib/api.ts`: typed `api` object + `WorkMetadata`, `TrackItem`, `LibraryItem`, `QueueItem`, `WorkFileNode`, `SearchResult`, `SettingsData`, `StatsData`, `SystemInfo`, `HealthReport`
  - `web/src/lib/ws.ts`: `wsClient`, `useProgressEvents()`, `useWsConnection()`, `ProgressEvent` union covering `file_progress`, `job_*`, `tool_*`, `transcode_*`, `queue_updated`
  - `web/src/contexts/ThemeContext.tsx`: `ThemeProvider`, `useTheme()` (`theme: "dark" | "light"`, `toggleTheme()`)

- [ ] **Step 1: Update `web/vite.config.ts` with `/api` and `/ws` dev proxy to `127.0.0.1:8000`**
- [ ] **Step 2: Update `web/src/lib/api.ts` and `web/src/lib/ws.ts` to use relative origins (compatible with both Vite proxy and unified `:8000` serving) and full typed endpoints**
- [ ] **Step 3: Create `ThemeContext.tsx`, update `NavRail.tsx` (Discover, Download, Library, Queue, Tools, Settings, Statistics, System + mirror/WS status + theme toggle), and wire routes in `App.tsx`**
- [ ] **Step 4: Verify TypeScript compilation**

Run: `cd web; npm run build` (using `tsc -b && vite build`)
Expected: PASS (exit 0).

---

### Task 5: Persistent Web Media Player & Synced Lyrics Drawer (`web/src/`)

**Files:**
- Create: `web/src/contexts/PlayerContext.tsx`
- Create: `web/src/components/player/PlayerBar.tsx`
- Create: `web/src/components/player/LyricsDrawer.tsx`
- Modify: `web/src/App.tsx`

**Interfaces:**
- Produces:
  - `PlayerTrack`: `{ id: string; title: string; workCode?: string; workTitle?: string; coverUrl?: string; streamUrl: string; relPath?: string }`
  - `usePlayer()`: `{ playlist, currentIndex, currentTrack, isPlaying, currentTime, duration, volume, playbackRate, loopMode, sleepRemainingSec, lyrics, activeLyricIndex, playTrack, playQueue, togglePlay, next, prev, seek, setVolume, setPlaybackRate, cycleLoop, setSleepTimer, clearQueue }`

- [ ] **Step 1: Implement `PlayerContext.tsx` with single `<audio>` element, keyboard shortcuts (`Space` play/pause when not typing in inputs, `ArrowLeft`/`ArrowRight` ±10s), speed/loop/sleep timer, and automatic `/api/media/lyrics` loading**
- [ ] **Step 2: Implement `PlayerBar.tsx` (compact fixed bottom bar) and `LyricsDrawer.tsx` (expandable sheet showing cover art, playlist queue, and clickable auto-scrolling `.lrc`/`.vtt` lines)**
- [ ] **Step 3: Mount `PlayerProvider` and `PlayerBar` in `App.tsx` with bottom spacing when active**
- [ ] **Step 4: Verify TypeScript & Vite build + lint**

Run: `cd web; npm run build; npm run lint`
Expected: PASS with 0 errors.

---

### Task 6: Discover (Online Search) & Upgraded Download Page (`web/src/`)

**Files:**
- Create: `web/src/pages/DiscoverPage.tsx`
- Modify: `web/src/components/download/RjCodeInput.tsx`
- Modify: `web/src/pages/DownloadPage.tsx`

**Interfaces:**
- Consumes: `api.searchWorks`, `api.getSearchHistory`, `api.getWorkTracks`, `api.getWorkPreview`, `api.parseBatch`, `api.addToQueue`, `api.startQueue`, `usePlayer().playQueue`

- [ ] **Step 1: Build `DiscoverPage.tsx` with search mode tabs (Keyword, Tag, VA, Circle, Custom), sort/filter bar (subtitled, work type, min/max price), clickable recent search chips, result cards with 1-click Queue, Selective Track Tree Modal, and Preview Audio button (feeds `PlayerContext`)**
- [ ] **Step 2: Update `RjCodeInput.tsx` to accept `RJ`/`VJ` codes and pasted `asmr.one/work/...` links**
- [ ] **Step 3: Update `DownloadPage.tsx` so `selectedPaths` from `TrackTreeSelector` are sent to `api.addToQueue` (honoring selective files!), and add a Batch `.txt` / multi-line paste tab via `api.parseBatch`**
- [ ] **Step 4: Verify build & lint**

Run: `cd web; npm run build; npm run lint`
Expected: PASS.

---

### Task 7: Library Upgrade & Multi-Media Work Inspector (`web/src/`)

**Files:**
- Create: `web/src/components/library/WorkInspectorModal.tsx`
- Modify: `web/src/components/library/LibraryGrid.tsx`
- Modify: `web/src/components/library/LibraryTable.tsx`
- Modify: `web/src/pages/LibraryPage.tsx`

**Interfaces:**
- Consumes: `api.getLocalWorks`, `api.getWorkFiles`, `api.getMediaStreamUrl`, `api.addFavorite`, `api.removeFavorite`, `api.openWorkFolder`, `usePlayer().playQueue`

- [ ] **Step 1: Build `WorkInspectorModal.tsx` with folder tree + media tabs (*All*, *Audio*, *Images*, *Video*, *Text/PDF*), Audio Play / Play All buttons, Image Gallery Grid + Lightbox overlay, HTML5 `<video>` modal player, Text/LRC/PDF reader modal, Favorite ★ toggle, and Open Folder button**
- [ ] **Step 2: Update `LibraryGrid.tsx`, `LibraryTable.tsx`, and `LibraryPage.tsx` with All / Favorites ★ filter tabs, sort selector, star toggles on cards/rows, and opening `WorkInspectorModal` on work click**
- [ ] **Step 3: Verify build & lint**

Run: `cd web; npm run build; npm run lint`
Expected: PASS.

---

### Task 8: Tools & Transcoder, Full Settings, Enriched Stats & Live System Logs (`web/src/`)

**Files:**
- Create: `web/src/pages/ToolsPage.tsx`
- Modify: `web/src/pages/QueuePage.tsx`
- Modify: `web/src/components/queue/QueueTable.tsx`
- Modify: `web/src/pages/SettingsPage.tsx`
- Modify: `web/src/pages/StatsPage.tsx`
- Modify: `web/src/pages/SystemPage.tsx`

- [ ] **Step 1: Build `ToolsPage.tsx` with sections for Online Metadata Sync, Health Auditor, Lossless Quality Upgrade Scanner (with 1-click "Queue Selected Upgrades"), Smart `.m3u` Playlist Generator, Local Auto-Import, and FFmpeg EBU R128 Audio Transcoder — showing live WebSocket progress**
- [ ] **Step 2: Update `QueuePage.tsx` & `QueueTable.tsx` for `RJ`/`VJ` formatting, Pause Queue control, and retry failed works**
- [ ] **Step 3: Expand `SettingsPage.tsx` to cover all `ConfigSchema` sections (Storage, Download & Aria2, Network & Scheduled Throttling, Language & Format Priorities, Transcoder & R128 Defaults)**
- [ ] **Step 4: Enrich `StatsPage.tsx` (top circles, top tags, format distribution) and `SystemPage.tsx` (dependencies/binary status badges, GitHub update check, and live `singularity.log` viewer with level filter & refresh/auto-tail)**
- [ ] **Step 5: Verify build & lint**

Run: `cd web; npm run build; npm run lint`
Expected: PASS.

---

### Task 9: Final Build, Playwright E2E Verification, Whole-Project Review & Changelog

**Files:**
- Modify: `CHANGELOG.md`
- Verify: `web/dist/`, `tests/`, `verify.py`, live `uvicorn` server via Playwright (`webapp-testing`)

- [ ] **Step 1: Build production frontend bundle (`cd web; npm run build; npm run lint`)**
- [ ] **Step 2: Run headless Playwright smoke & functional E2E test against live `uvicorn server.main_server:app` serving `web/dist` (`discover`, `download`, `library`, `queue`, `tools`, `settings`, `stats`, `system`, Range media stream, zero console/page errors)**
- [ ] **Step 3: Run full `pytest tests/ -v` and `CI=true python verify.py`**
- [ ] **Step 4: Dispatch final whole-project code review (`requesting-code-review`) and resolve any findings**
- [ ] **Step 5: Update `CHANGELOG.md` and run final verification checks**

---

## Self-Review Checklist
1. **Spec coverage**: Launch (`./asmr web` + static SPA), Search/Discover, Selective Download + Batch `.txt`, Queue fixes + full pipeline, Multi-Media Work Inspector (Audio/Image/Video/Text-PDF/Open Folder), Persistent Player + Synced Lyrics, Favorites, Tools & Transcoder, Full Settings, Stats, System + Live Logs — all covered across Tasks 1–9.
2. **Placeholder scan**: No "TBD", "TODO", or vague steps.
3. **Type consistency**: Route paths, schema names, and endpoint signatures match across Spec, Backend Tasks 1–3, and Frontend Tasks 4–8.
