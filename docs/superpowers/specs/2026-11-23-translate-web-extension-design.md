# Translate Web Chrome Extension Integration — Design Spec

**Date:** 2026-11-23  
**Projects:**
- `repository root` (FastAPI backend + React/Vite web UI)
- `Translate Web (Chrome Extension)` (Manifest V3 Chrome Extension)

---

## 1. Goal & User Workflow

Integrate the local `Translate Web` Chrome Extension with the `ASMR.ONE Download` web interface so users can:

1. **Check Chrome Extension Readiness & Provider Setup in Settings:**
   - Open `Settings -> Translation & Extension` to immediately check whether `Translate Web` is installed in Chrome, connected to the active tab, and configured with an API provider/key (Google Translate, DeepL, OpenAI, or LibreTranslate).
   - If not detected, see clear Chrome setup instructions pointing to `Translate Web (Chrome Extension)` (`chrome://extensions` -> Developer mode -> Load unpacked) plus a **Re-check Extension** button.
   - If detected, configure the **Translation Provider**, **LibreTranslate Instance URL**, and **API Key** (with **Test Connection** + masked stored-key indicator) directly inside Web Settings — synced cleanly to `chrome.storage.sync` in Chrome so API keys never sit in plaintext `config.json` and never return plaintext back to page JS. ("Open Extension Options" remains available as an optional shortcut.)
2. **CJK-Only Smart Filtering (Japanese & Chinese):**
   - By default (`translate_cjk_only: true`), only strings containing Japanese or Chinese characters (Hiragana, Katakana, Halfwidth Katakana, or CJK Kanji/Hanzi) are sent to the translation API.
   - English UI text, `RJ`/`VJ`/`BJ` codes, durations, file sizes, numbers, and audio file extensions (`.mp3`, `.wav`, `.flac`, `.m4a`, `.ogg`, `.opus`, `.lrc`, `.vtt`) are preserved without burning translation quota.
3. **Two Independent Translation Modes in the Web UI:**
   - **Translate All (Page/View Toggle):** One button on Discover and Library toolbars translates all currently loaded works and tracks cleanly (and toggles back to Original).
   - **Per-Work Separate Toggle:** Every work card (Discover cards, Library Grid cards, Library Table rows), Download metadata preview card, and the Work Inspector modal header has its own independent **Translate / Orig** toggle so users can translate *only* the chosen work(s) — or reveal original Japanese/Chinese on a single work while **Translate All** is active.

---

## 2. Architecture

### 2.1 Why a `window.postMessage` Bridge Instead of Raw DOM Mutation

`Translate Web` currently supports raw `TreeWalker` DOM replacement (`doTranslatePage()` in `content_script.js`). Mutating React-managed DOM text nodes directly breaks when:
- Scrolling virtualized or filtered lists,
- Switching between Library Grid and Library Table,
- Toggling card hover states, `Favorite`, or `Heard` badges,
- Switching audio tracks inside `WorkInspectorModal`.

Instead, we add a structured **Extension <-> React Bridge**:
- `content_script.js` remains backward-compatible for normal websites (`Alt+T`, right-click selection, extension popup Page Mode), AND adds a message bridge for local/LAN hosts and `ASMR.ONE Download` pages.
- React (`TranslationContext.tsx`) requests translations for structured strings (Work Title, Circle, optional Tags/CVs, Inspector Folder/Track names) and caches results in memory, while `service_worker.js` deduplicates strings, chunks batches safely, calls the active translation provider, and persists results in its 30-day `chrome.storage.local` cache (`tw_translation_cache`).
- Underlying `work.rj_id`, `rel_path`, and streaming URLs remain untouched so playback, downloading, and history work identically in translated or original view.

---

### 2.2 Extension <-> Web App Protocol

**Extension Detection:**
1. On load, `content_script.js` sets `document.documentElement.dataset.translateWebExt = chrome.runtime.getManifest().version`.
2. `TranslationContext` also performs a `window.postMessage` handshake (`TW_PING` -> `TW_PONG`) on mount and whenever clicking **Re-check Extension** in Settings.

**Security Boundaries in `content_script.js`:**
- Only accepts messages where `event.source === window && event.origin === window.location.origin`.
- Bridge actions (`TW_TRANSLATE_TEXTS`, `TW_OPEN_OPTIONS`, `TW_CLEAR_CACHE`) are only permitted on trusted local/private-network hosts (`localhost`, `127.0.0.1`, `[::1]`, RFC1918 LAN IPs) or pages containing `<meta name="asmr-one-app" content="translate-bridge">`.
- `TW_PING` / `getBridgeStatus` never returns API keys to the webpage — only `{ installed, version, provider, configured, defaultTargetLang, cacheEntries }`.

**Envelope Format:**
```ts
// Web -> Content Script
interface BridgeRequest {
  channel: "asmr-translate-web-bridge";
  direction: "to-ext";
  requestId: string;
  type: "TW_PING" | "TW_OPEN_OPTIONS" | "TW_TRANSLATE_TEXTS" | "TW_CLEAR_CACHE";
  payload?: {
    texts?: string[];
    targetLang?: string;
    sourceLang?: string;
  };
}

// Content Script -> Web
interface BridgeResponse {
  channel: "asmr-translate-web-bridge";
  direction: "to-web";
  requestId: string;
  type: "TW_PONG" | "TW_OPTIONS_OPENED" | "TW_TRANSLATE_RESULT" | "TW_CACHE_CLEARED";
  ok: boolean;
  error?: string;
  data?: unknown;
}
```

---

### 2.3 Extension Improvements (`Translate Web (Chrome Extension)`)

1. **`service_worker.js`:**
   - Add `getBridgeStatus` handler: inspects `chrome.storage.sync` (`provider`, API key presence for `google`/`deepl`/`openai`, or `libre` which treats API key as optional, `targetLang`) + `chrome.storage.local` entry count under `tw_translation_cache`.
   - Add `clearTranslationCache` handler: removes `tw_translation_cache` from `chrome.storage.local` and reports success.
   - Improve `callTranslateApi`:
     - Deduplicate `texts` before querying API so repeated Circle/folder names cost 1 call.
     - Chunk `missingTexts` into safe sub-batches (max `50` items and `<= 4000` chars per API call) so translating a work with 150 tracks or a full page of 24 works never hits Google/DeepL/OpenAI payload limits.
     - Preserve `targetLang` mapping (`zh-CN`, `en`, etc.) cleanly for DeepL (`ZH`, `EN-US`/`EN`) and Google/OpenAI/Libre.
2. **`content_script.js`:**
   - Stamp `document.documentElement.dataset.translateWebExt` on injection.
   - Add `window.addEventListener("message", ...)` bridge handler routing `TW_PING`, `TW_OPEN_OPTIONS`, `TW_TRANSLATE_TEXTS`, and `TW_CLEAR_CACHE` through `chrome.runtime.sendMessage` and returning `TW_*` responses.
3. **`manifest.json`:**
   - Bump version from `1.0.0` -> `1.1.0` so Settings displays the updated bridge-capable extension version.

---

### 2.4 Backend Settings Persistence (`ASMR.ONE Download`)

Add Web UI translation preferences to `ConfigSchema` (`main/config.py`) and `SettingsUpdate` (`server/schemas.py`):
- `translate_target_lang: str = "en"` (Supports `"extension"` to inherit extension setting, or `"en"`, `"id"`, `"ko"`, `"es"`, `"fr"`, `"de"`, `"vi"`, `"th"`)
- `translate_cjk_only: bool = True`
- `translate_fields: List[str] = ["title", "circle", "tracks"]` (Valid values: `"title"`, `"circle"`, `"tracks"`, `"tags"`, `"cv"`)
- `translate_auto_page: bool = False`

All fields serialize via `serialize_config()` and persist in `config.json` through `GET/POST /api/settings` (broadcasting `"settings_updated"` over WebSocket as existing settings already do).

---

### 2.5 Frontend Components & State (`ASMR.ONE Download/web`)

1. **CJK Filter & Track Name Helper (`web/src/lib/cjk.ts`):**
   - `hasJapaneseOrChinese(text: string): boolean` using `/[\u3040-\u309F\u30A0-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF66-\uFF9F]/`.
   - `splitFileStemAndExt(name: string): { stem: string; ext: string }` for audio/media/subtitle filenames (`.mp3`, `.wav`, `.flac`, `.m4a`, `.aac`, `.ogg`, `.opus`, `.lrc`, `.vtt`, `.srt`, `.jpg`, `.jpeg`, `.png`, `.webp`, `.mp4`, `.mkv`, `.webm`, `.txt`, `.pdf`), translating `stem` and reattaching `ext` verbatim so extensions never get corrupted.
2. **Extension Bridge Client (`web/src/lib/translateBridge.ts`):**
   - Promise-based `window.postMessage` RPC client with per-request `requestId`, `timeoutMs` (`800ms` for ping, `30000ms` for batch translation), and cleanup of pending listeners.
3. **Global Provider (`web/src/contexts/TranslationContext.tsx`):**
   - Mounted inside `App.tsx`.
   - Exposes `extensionStatus`, `settings` (target language, CJK-only, enabled fields, auto-page), `checkExtension()`, `openExtensionOptions()`, `clearExtensionCache()`, `translateAllActive`, `toggleTranslateAll(works)`, `toggleWorkTranslation(work)`, `isWorkTranslated(rjId)`, `isWorkTranslating(rjId)`, `getDisplayText(rjId, field, original, options?)`, and `ensureWorkTranslated(work)`.
   - Handles unavailable extension gracefully: clicking a Translate control shows a clickable toast ("Translate Web extension not detected" -> Open Settings at `/settings?tab=translation`) or opens setup info if API key is missing.
4. **Settings Tab (`web/src/pages/SettingsPage.tsx`):**
   - Add 6th tab **`Translation & Extension`** (`?tab=translation` URL param supported on mount).
   - Shows live Chrome extension status card, **Re-check Extension**, **Open Extension Options**, **Clear Cache**, and 4-step Load Unpacked guide if not installed.
   - Shows Web Translation Rule controls saved via the existing Settings Save flow.
5. **Web UI Buttons & Per-Work Toggles:**
   - **DiscoverPage:** **`Translate All`** button in toolbar; per-work **`Translate` / `Orig`** toggle button inside every `DiscoverWorkCard`.
   - **LibraryPage + LibraryGrid + LibraryTable:** **`Translate All`** button in toolbar; per-work **`Translate` / `Orig`** icon toggle on Grid cards and Table rows.
   - **WorkInspectorModal:** **`Translate` / `Orig`** button next to `Favorite` and `Heard` in modal header; translates Title, Circle, optional Tags/CVs, and recursively all folder/file node labels in `TreeNodeItem` (without changing `node.relPath` / playback URLs).
   - **WorkMetadataCard (Download Page):** **`Translate` / `Orig`** toggle in card badge header for previewed works.
   - **Zero-emoji constraint:** All Web UI icons use `@phosphor-icons/react` (`Translate`, `PuzzlePiece`, `ArrowSquareOut`, `ArrowsClockwise`, `CheckCircle`, `WarningCircle`, `Trash`).

---

## 3. Verification Plan

1. **Extension Static & Logic Checks:**
   - Syntax check (`node --check`) on `service_worker.js`, `content_script.js`, `options/options.js`, `popup/popup.js`.
   - Automated Node unit test or script validating CJK chunking/dedup and bridge status helper behavior.
2. **Backend Tests:**
   - `pytest` unit tests for new `ConfigSchema` fields, defaults, round-trip, migration, and `/api/settings` validation (`tests/test_config.py`, `tests/test_server_api.py`).
3. **Frontend Type, Lint & Build Checks:**
   - Unit checks (or Vitest/Node check if added, plus `tsc -b` + `npx oxlint` + `npm run build` in `web/`).
4. **Repository Comprehensive Suite:**
   - `$env:CI='true'; .\venv\Scripts\python.exe -m pytest tests/ -v --tb=short`
   - `$env:CI='true'; .\venv\Scripts\python.exe verify.py`
   - Live browser E2E check instructions for loading `Translate Web (Chrome Extension)` unpacked in Chrome and verifying ping, per-work toggle, and Translate All.
