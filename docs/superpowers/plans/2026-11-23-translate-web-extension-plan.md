# Translate Web Chrome Extension Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect the `Translate Web` Chrome Extension to the `ASMR.ONE Download` web app with Chrome installation/readiness checking in Settings, Japanese/Chinese (CJK)-only filtering, a **Translate All** toggle, and independent **per-work Translate** toggles across Discover, Library, Download preview, and Inspector.

**Architecture:** Extend `Translate Web` (`service_worker.js` + `content_script.js`) with a local-origin-gated `window.postMessage` RPC bridge and chunked deduplicated `callTranslateApi` execution while keeping API keys solely inside `chrome.storage.sync`. Persist web translation rules (`translate_target_lang`, `translate_cjk_only`, `translate_fields`, `translate_auto_page`) in Python `ConfigSchema` + `/api/settings`, and expose React `TranslationContext` + `cjk.ts` helpers to translate work metadata and Inspector trees non-destructively in the UI.

**Tech Stack:** Chrome Extension Manifest V3 (Vanilla JS), Python 3.14 / FastAPI / Pydantic v2, React 19 / TypeScript / Tailwind CSS / `@phosphor-icons/react` / `sonner` / `wouter`.

**Spec:** [`docs/superpowers/specs/2026-11-23-translate-web-extension-design.md`](../../../docs/superpowers/specs/2026-11-23-translate-web-extension-design.md)

## Global Constraints

- Zero emojis anywhere in `web/src/` — use `@phosphor-icons/react` icons only.
- Never leak extension API keys from `chrome.storage.sync` into the webpage or `config.json`.
- Never mutate underlying `rj_id`, `rel_path`, or audio stream URLs when displaying translated track/folder names.
- All backend/frontend verification commands must pass after the final task (`pytest`, `verify.py`, `npx oxlint`, `npm run build`, `node --check` on extension JS).
- Update [`CHANGELOG.md`](../../../CHANGELOG.md) when implementation completes.

---

### Task 1: Backend Configuration Schema & `/api/settings` Fields

**Files:**
- Modify: `main\config.py:9-78`
- Modify: `server\schemas.py:9-43`
- Modify: `server\routes\system.py` (check if explicit validation is needed for `translate_fields`)
- Test: `tests\test_config.py`
- Test: `tests\test_server_api.py`

**Interfaces:**
- Produces on `ConfigSchema`, `ConfigManager`, `SettingsUpdate`, and `/api/settings` JSON payload:
  - `translate_target_lang: str = "en"`
  - `translate_cjk_only: bool = True`
  - `translate_fields: List[str] = ["title", "circle", "tracks"]`
  - `translate_auto_page: bool = False`

- [ ] **Step 1: Write failing config and settings API tests**

Add to `tests/test_config.py`:

```python
def test_translation_config_defaults_and_custom_values():
    cfg = ConfigManager()
    assert cfg.translate_target_lang == "en"
    assert cfg.translate_cjk_only is True
    assert cfg.translate_fields == ["title", "circle", "tracks"]
    assert cfg.translate_auto_page is False

    schema = ConfigSchema(
        translate_target_lang="extension",
        translate_cjk_only=False,
        translate_fields=["title", "circle", "tags", "cv", "tracks"],
        translate_auto_page=True,
    )
    custom = ConfigManager(schema)
    assert custom.translate_target_lang == "extension"
    assert custom.translate_cjk_only is False
    assert custom.translate_fields == ["title", "circle", "tags", "cv", "tracks"]
    assert custom.translate_auto_page is True
```

Add test in `tests/test_server_api.py` verifying `POST /api/settings` persists `translate_target_lang`, `translate_cjk_only`, `translate_fields`, and `translate_auto_page`, and returns them on `GET /api/settings`.

- [ ] **Step 2: Run pytest on `test_config.py` to confirm failure**

Run: `.\venv\Scripts\python.exe -m pytest tests/test_config.py -v`  
Expected: FAIL with `AttributeError: 'ConfigManager' object has no attribute 'translate_target_lang'`.

- [ ] **Step 3: Add translation preference fields to `main/config.py` and `server/schemas.py`**

In `main/config.py` (`ConfigSchema`):
```python
    translate_target_lang: str = Field(default="en")
    translate_cjk_only: bool = Field(default=True)
    translate_fields: List[str] = Field(default_factory=lambda: ["title", "circle", "tracks"])
    translate_auto_page: bool = Field(default=False)
```
In `ConfigManager.__init__`:
```python
        self.translate_target_lang = getattr(data, 'translate_target_lang', "en")
        self.translate_cjk_only = getattr(data, 'translate_cjk_only', True)
        self.translate_fields = list(getattr(data, 'translate_fields', ["title", "circle", "tracks"]))
        self.translate_auto_page = getattr(data, 'translate_auto_page', False)
```
In `server/schemas.py` (`SettingsUpdate`):
```python
    translate_target_lang: Optional[str] = None
    translate_cjk_only: Optional[bool] = None
    translate_fields: Optional[List[str]] = None
    translate_auto_page: Optional[bool] = None
```
Normalize allowed `translate_fields` (`{"title", "circle", "tracks", "tags", "cv"}`) using a Pydantic `@field_validator("translate_fields")` or in `server/routes/system.py` so invalid field keys cannot pollute config.

- [ ] **Step 4: Run config and API tests**

Run: `.\venv\Scripts\python.exe -m pytest tests/test_config.py tests/test_server_api.py -v`  
Expected: PASS.

---

### Task 2: Upgrade Chrome Extension Service Worker & Bridge (`Translate Web`)

**Files:**
- Modify: `Translate Web/manifest.json`
- Modify: `Translate Web/service_worker.js`
- Modify: `Translate Web/content_script.js`

**Interfaces:**
- Produces extension RPC message types on `window.postMessage` (`channel: "asmr-translate-web-bridge"`):
  - `TW_PING` -> `TW_PONG` (`{ installed: true, version, provider, libreUrl, configured, hasKeys, maskedKeys, defaultTargetLang, cacheEntries }`)
  - `TW_OPEN_OPTIONS` -> `TW_OPTIONS_OPENED`
  - `TW_SAVE_EXT_CONFIG` (`{ provider, libreUrl, apiKey, clearApiKey }`) -> `TW_EXT_CONFIG_SAVED`
  - `TW_TEST_EXT_CONFIG` (`{ provider, libreUrl, apiKey }`) -> `TW_EXT_TEST_RESULT`
  - `TW_TRANSLATE_TEXTS` (`{ texts, targetLang, sourceLang }`) -> `TW_TRANSLATE_RESULT` (`{ translatedTexts, detectedSourceLanguage, provider }`)
  - `TW_CLEAR_CACHE` -> `TW_CACHE_CLEARED`
- Preserves existing popup (`translate`, `translateBatch`, `openOptions`) and context menu workflows.

- [ ] **Step 1: Add batch deduplication, chunking, and bridge status actions in `service_worker.js`**

Update `callTranslateApi(textOrArray, targetLang, sourceLang, apiKey, provider, libreUrl)` to:
1. Deduplicate identical strings in `missingTexts` via a `Map<string, number[]>` before hitting the network.
2. Chunk unique missing strings into batches of max `45` items OR `<= 3500` total characters per provider call (Google, DeepL, OpenAI, Libre).
3. Support DeepL target code normalization (`en` -> `EN-US`, `zh-CN` -> `ZH`, `pt` -> `PT-BR`, etc.).
4. Add `chrome.runtime.onMessage` handlers for:
   - `getBridgeStatus`: loads `chrome.storage.sync` settings & `tw_translation_cache` size, computes `configured = settings.provider === 'libre' ? true : Boolean((settings[\`${settings.provider}ApiKey\`] || '').trim())`, and responds with `{ success: true, version: chrome.runtime.getManifest().version, provider: settings.provider, configured, defaultTargetLang: settings.targetLang, cacheEntries }`. (Never includes any API key.)
   - `clearTranslationCache`: clears `tw_translation_cache` in `chrome.storage.local` and responds `{ success: true }`.
   - Enhance `translateBatch`: supports optional `message.sourceLang` (`'auto'` default) and returns `{ success: true, translatedTexts, detectedSourceLanguage, provider: settings.provider }`.

- [ ] **Step 2: Add DOM marker & secure `window.postMessage` bridge in `content_script.js`**

Add to `content_script.js`:
1. Stamp `document.documentElement.dataset.translateWebExt = chrome.runtime.getManifest().version;` safely (guarding against `document.documentElement` null).
2. Add helper `isAllowedBridgePage()`:
   - Returns `true` if hostname is loopback/private (`localhost`, `127.0.0.1`, `[::1]`, `^10\.`, `^192\.168\.`, `^172\.(1[6-9]|2\d|3[0-1])\.`) OR `document.querySelector('meta[name="asmr-one-app"][content="translate-bridge"]')` exists on HTTPS/HTTP.
3. Add `window.addEventListener('message', async (event) => { ... })`:
   - Ignore if `event.source !== window || event.origin !== window.location.origin`.
   - Ignore if `!event.data || event.data.channel !== 'asmr-translate-web-bridge' || event.data.direction !== 'to-ext'`.
   - Handle `TW_PING` (calls `chrome.runtime.sendMessage({ action: 'getBridgeStatus' })`), `TW_OPEN_OPTIONS`, `TW_CLEAR_CACHE`, `TW_TRANSLATE_TEXTS` (verifies `isAllowedBridgePage()` and array payload bounded to `<= 300` strings, forwards to `translateBatch`), and posts `{ channel: 'asmr-translate-web-bridge', direction: 'to-web', requestId, type, ok, error, data }` back with `window.location.origin`.

- [ ] **Step 3: Update `manifest.json` version and run JS syntax verification**

Update `"version": "1.1.0"` in `Translate Web/manifest.json`.  
Run `node --check` on `service_worker.js`, `content_script.js`, `options/options.js`, and `popup/popup.js`.  
Expected: exit code 0 on all 4 scripts.

---

### Task 3: Web CJK Filtering, Bridge RPC Client & API Types (`web/src/`)

**Files:**
- Create: `web\src\lib\cjk.ts`
- Create: `web\src\lib\translateBridge.ts`
- Modify: `web\src\lib\api.ts` (update `SettingsData` interface)
- Modify: `web\index.html` (add `<meta name="asmr-one-app" content="translate-bridge">` so LAN/custom hosts work seamlessly too)

**Interfaces:**
- Produces from `web/src/lib/cjk.ts`:
  - `hasJapaneseOrChinese(text: string): boolean`
  - `shouldTranslateText(text: string | null | undefined, cjkOnly: boolean): boolean`
  - `splitTrackFilename(name: string): { stem: string; ext: string }`
- Produces from `web/src/lib/translateBridge.ts`:
  - `ExtensionBridgeStatus` interface
  - `pingTranslateExtension(timeoutMs?: number): Promise<ExtensionBridgeStatus>`
  - `openExtensionOptions(): Promise<void>`
  - `clearExtensionCache(): Promise<void>`
  - `translateTextsViaExtension(texts: string[], targetLang?: string, sourceLang?: string): Promise<{ translatedTexts: string[]; detectedSourceLanguage?: string; provider?: string }>`

- [ ] **Step 1: Implement `web/src/lib/cjk.ts`**

Include Hiragana (`\u3040-\u309F`), Katakana (`\u30A0-\u30FF`), Halfwidth Katakana (`\uFF66-\uFF9F`), and CJK Unified/Extension-A/Compat Ideographs (`\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF`).  
Also implement `splitTrackFilename(name)` matching trailing known audio/media/subtitle/doc extensions case-insensitively (`/\.(mp3|wav|flac|m4a|aac|ogg|opus|wma|lrc|vtt|srt|txt|pdf|jpg|jpeg|png|webp|mp4|mkv|webm|zip|rar|7z)$/i`) so track translations translate `stem` and preserve `.ext`.

- [ ] **Step 2: Implement `web/src/lib/translateBridge.ts`**

Use `document.documentElement.dataset.translateWebExt` + `TW_PING` handshake with `800ms` timeout (if dataset attribute isn't even present yet, wait up to `450ms` in case `content_script.js` loads on `document_idle` right after initial React mount). Clean up `window.addEventListener("message", ...)` timers on settle.

- [ ] **Step 3: Update `SettingsData` in `web/src/lib/api.ts` & meta tag in `web/index.html`**

Add `translate_target_lang`, `translate_cjk_only`, `translate_fields`, `translate_auto_page` to `SettingsData`.

- [ ] **Step 4: Run lint & TypeScript check**

Run: `Set-Location web; npx oxlint; npx tsc -b --noEmit`  
Expected: 0 warnings, 0 errors.

---

### Task 4: Global `TranslationContext` & Provider Wiring

**Files:**
- Create: `web\src\contexts\TranslationContext.tsx`
- Modify: `web\src\App.tsx`

**Interfaces:**
- Produces `TranslationProvider` and `useTranslation()`:
  - `extensionStatus: ExtensionBridgeStatus` (`installed`, `checking`, `version`, `provider`, `configured`, `defaultTargetLang`, `cacheEntries`)
  - `translationPrefs`: `{ targetLang, cjkOnly, fields, autoPage }`
  - `checkExtension(): Promise<ExtensionBridgeStatus>`
  - `openExtensionOptions(): Promise<boolean>`
  - `clearExtensionCache(): Promise<boolean>`
  - `translateAllActive: boolean`
  - `isTranslatingAll: boolean`
  - `toggleTranslateAll(works: TranslatableWorkInput[]): Promise<void>`
  - `isWorkTranslated(rjId: string): boolean`
  - `isWorkTranslating(rjId: string): boolean`
  - `toggleWorkTranslation(work: TranslatableWorkInput): Promise<void>`
  - `ensureWorkTranslated(work: TranslatableWorkInput): Promise<void>` (used when `translateAllActive` is active and new page/modal tracks arrive)
  - `getFieldText(rjId: string, field: TranslationField, original: string, opts?: { isFilename?: boolean }): string`
  - `navigateToTranslationSettings(): void`

- [ ] **Step 1: Implement `TranslationContext.tsx`**

Key behaviors:
1. On mount, loads `/api/settings` once (plus listens to `"asmr:settings-updated"` window event dispatched by `SettingsPage.tsx`) to populate `translationPrefs`, and runs `checkExtension()`. Also re-pings extension on `window` `focus` event if `installed === false` so after the user loads the unpacked extension in Chrome and switches back to the app tab, status updates automatically!
2. Stores `translatedAllActive: boolean` + `workOverrides: Map<string, boolean>` (cleared whenever `translateAllActive` toggles). Thus:
   - `isWorkTranslated(rjId)` returns `workOverrides.has(code) ? workOverrides.get(code)! : translateAllActive`.
   - When `translateAllActive` is `false` and user toggles one card ON, only that card shows translated text (`workOverrides.set(code, true)`).
   - When `translateAllActive` is `true` and user clicks a single card's toggle OFF, only that card reverts to original (`workOverrides.set(code, false)`).
3. Collects strings lazily via `collectWorkStrings(work, fields, cjkOnly)`:
   - Always honors `fields.includes("title")` -> `work.title`
   - `fields.includes("circle")` -> `work.circle`
   - `fields.includes("tags")` -> `work.tags`
   - `fields.includes("cv")` -> `work.cv`
   - `fields.includes("tracks")` -> recursively extracts `stem` (via `splitTrackFilename`) for `work.trackNames` / tree nodes.
4. Stores results in `translationCacheRef` keyed by `${effectiveTargetLang}::${cjkString}` so switching views or reopening modals is instant (`translationVersion` counter triggers clean re-render when new keys populate).
5. If `!extensionStatus.installed`, clicking Translate shows a `sonner` toast with an **Open Settings** action button navigating to `/settings?tab=translation`. If installed but `!extensionStatus.configured`, shows toast with **Extension Options** action opening the extension's Options page directly.

- [ ] **Step 2: Mount `TranslationProvider` inside `App.tsx`**

Wrap `<AppShell />` inside `<TranslationProvider>` inside `<ThemeProvider>` in `web/src/App.tsx`.

- [ ] **Step 3: Verify `oxlint` and `tsc`**

Run: `Set-Location web; npx oxlint; npx tsc -b --noEmit`  
Expected: 0 warnings, 0 errors.

---

### Task 5: Settings Tab — Chrome Extension Check & Translation Rules (`SettingsPage.tsx`)

**Files:**
- Modify: `web\src\pages\SettingsPage.tsx`

**Interfaces:**
- Consumes `useTranslation()` and `/api/settings` (`SettingsData`).
- Reads `?tab=translation` query parameter on mount to deep-link directly from missing-extension toasts.
- Dispatches `window.dispatchEvent(new CustomEvent("asmr:settings-updated", { detail: saved }))` inside `handleSave` so `TranslationContext` picks up new rules immediately.

- [ ] **Step 1: Add `"translation"` tab to `SETTINGS_TABS` & query param support**

Add `{ id: "translation", label: "Translation & Extension", icon: PuzzlePiece }` to `SETTINGS_TABS`. Check `new URLSearchParams(window.location.search).get("tab")` on mount.

- [ ] **Step 2: Render Extension Readiness Card & Web Translation Rules Card**

Inside `activeTab === "translation"`:
1. **Chrome Extension Status Card:**
   - Status badge:
     - `Checking...` (neutral)
     - `Connected & Ready` (green `CheckCircle`, displays version `v1.1.0`, active provider e.g. `GOOGLE` / `DEEPL` / `OPENAI` / `LIBRE`, default target language, cached string count)
     - `Extension Connected — API Key Missing` (amber `WarningCircle`, prompt to open Extension Options)
     - `Extension Not Detected in Chrome` (red/amber badge, plus 4-step Load Unpacked box showing path `Translate Web (Chrome Extension)` and instructions: `chrome://extensions` -> Enable Developer mode -> Load unpacked -> Reload this page -> Re-check).
   - Buttons: **Re-check Extension**, **Open Extension Options** (disabled if not detected), **Clear Extension Cache** (disabled if not detected).
2. **Web Translation Rules Card (persisted via Settings Save):**
   - `Target Language` select (`en`, `en-US`, `id`, `ko`, `es`, `fr`, `de`, `vi`, `th`, `extension` = Use Extension Default).
   - `SettingToggle` for **Only Translate Japanese & Chinese (CJK) Text** (`translate_cjk_only`).
   - `SettingToggle` for **Auto-Translate Loaded Lists** (`translate_auto_page`).
   - Multi-toggle checkboxes/pills for `translate_fields`: **Work Title** (`title`), **Circle Name** (`circle`), **Track & Folder Names** (`tracks`), **Tags** (`tags`), **Voice Actors (CV)** (`cv`).

- [ ] **Step 3: Verify `oxlint` and `npm run build`**

Run: `Set-Location web; npx oxlint; npm run build`  
Expected: PASS.

---

### Task 6: "Translate All" & Per-Work Toggle Across Discover, Library, Download, and Inspector

**Files:**
- Modify: `web\src\pages\DiscoverPage.tsx`
- Modify: `web\src\pages\LibraryPage.tsx`
- Modify: `web\src\components\library\LibraryGrid.tsx`
- Modify: `web\src\components\library\LibraryTable.tsx`
- Modify: `web\src\components\library\WorkInspectorModal.tsx`
- Modify: `web\src\components\download\WorkMetadataCard.tsx`

**Interfaces:**
- All components consume `useTranslation()` directly via hooks (preserving clean existing component props where possible).

- [ ] **Step 1: Add Translate All + Per-Work Toggle to `DiscoverPage.tsx`**

- Toolbar next to `Hide Heard`: Add **`Translate All`** / **`Translated (All)`** button (`Translate` icon, active accent highlight, spinner when `isTranslatingAll`, subtle warning dot if extension isn't ready). When `translate_auto_page` is enabled (or `translateAllActive` is toggled ON when loading new search results), automatically queue translation for newly loaded `works`.
- `DiscoverWorkCard`: Add compact **`Translate` / `Orig`** toggle button alongside **Heard** button (`stopPropagation()`), showing spinning state while `isWorkTranslating(rj_id)` and rendering translated `title`, `circle`, and optionally `tags`/`cv` via `getFieldText(...)`.

- [ ] **Step 2: Add Translate All + Per-Work Toggle to `LibraryPage.tsx`, `LibraryGrid.tsx`, and `LibraryTable.tsx`**

- `LibraryPage.tsx`: Add **`Translate All`** button to the Library toolbar passing all loaded `items` to `toggleTranslateAll`.
- `LibraryGrid.tsx`: Add per-card **`Translate`** icon button in the top-left badge cluster (next to `Favorite` & `Heard`) and render `getFieldText(item.rj_id, "title", item.title)` & `"circle"`.
- `LibraryTable.tsx`: Add per-row **`Translate`** icon button in the quick-toggle cell (`Favorite` / `Heard` / `Translate`) and render translated `title`, `circle`, and expanded `tags`/`cv` if enabled.

- [ ] **Step 3: Add Work + Track Translation inside `WorkInspectorModal.tsx` & `WorkMetadataCard.tsx`**

- `WorkInspectorModal.tsx`:
  - Add **`Translate` / `Original`** toggle button next to `Heard` and `Favorite` in the modal header.
  - Clicking it passes `{ rj_id: workCode, title: work.title, circle: work.circle, tags: work.tags, cv: work.cv, trackNames: collectAllNodeTitles(treeNodes) }` to `toggleWorkTranslation`.
  - If `isWorkTranslated(workCode)` is already active when `treeNodes` finishes loading, automatically call `ensureWorkTranslated(...)` so track names translate seamlessly.
  - Render displayed folder and audio/file node titles with `getFieldText(workCode, "tracks", node.title, { isFilename: node.type !== "folder" })` while keeping `node.relPath` and stream URLs unchanged.
- `WorkMetadataCard.tsx`:
  - Add a compact **`Translate` / `Orig`** toggle button in the badge header so Download preview metadata also translates cleanly.

- [ ] **Step 4: Run full frontend lint, typecheck, and production build**

Run: `Set-Location web; npx oxlint; npm run build`  
Expected: 0 warnings, 0 errors, clean `✓ built`.

---

### Task 7: Final Verification & Documentation

**Files:**
- Modify: `CHANGELOG.md`

- [ ] **Step 1: Update `CHANGELOG.md`** with extension bridge & translation controls under `## [Unreleased]`.
- [ ] **Step 2: Run full backend + verification + extension + frontend checks in one command:**

```powershell
node --check "Translate Web/service_worker.js"; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node --check "Translate Web/content_script.js"; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$env:CI='true'; .\venv\Scripts\python.exe -m pytest tests/ -v --tb=short; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
.\venv\Scripts\python.exe verify.py; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Set-Location web; npx oxlint; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run build; exit $LASTEXITCODE
```

- [ ] **Step 3: Manual Chrome Smoke Test Checklist:**
  1. Open `chrome://extensions`, enable Developer mode, click **Load unpacked** -> select `Translate Web (Chrome Extension)` (or click Reload icon if already loaded).
  2. Open web app `Settings -> Translation & Extension` and verify status shows **Connected**, provider, and version `1.1.0`.
  3. On **Discover**, toggle **Translate** on ONE card -> verify only that card's Japanese/Chinese title/circle translates, while English works and RJ codes remain untouched.
  4. Toggle **Translate All** -> verify all visible works translate and toggling back restores original Japanese/Chinese cleanly.
  5. Open **Work Inspector** -> toggle **Translate** -> verify folder and track names translate while `.mp3`/`.wav`/`.flac` extensions and audio playback remain intact.
