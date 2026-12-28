# Smart Session & Playback Memory Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Persist and restore active playback position, Continue Listening history, Library/Discover browse filters, per-work variant folders, per-work translation toggles, and unsent Download drafts across reloads and navigation.

**Architecture:** Pair existing SQLite `play_history` (`GET /api/history/play`) with a safe, LRU-bounded `localStorage` module (`web/src/lib/sessionMemory.ts`), wiring hydration into `PlayerContext`, `TranslationContext`, `LibraryPage`/`Grid`/`Table`, `DiscoverPage`, `WorkInspectorModal`, and `DownloadPage`.

**Tech Stack:** TypeScript, React 19, FastAPI `/api/history/play`, `@phosphor-icons/react`, `sonner`.

**Spec:** [`docs/superpowers/specs/2026-11-25-smart-session-memory-design.md`](../../../docs/superpowers/specs/2026-11-25-smart-session-memory-design.md)

## Global Constraints
- Zero emojis anywhere in `web/src/` — use `@phosphor-icons/react` icons only.
- Restored audio queues MUST start **paused** (`shouldAutoPlayRef.current = false`) to respect Chrome autoplay policies.
- Never overwrite or corrupt manual **Heard** marks (`position_sec <= 5 && !track_path`) — treat `isResumableHistoryItem(h) === Boolean(h?.track_path && h.position_sec > 5)` distinctly.
- Guard all `localStorage` reads/writes cleanly with `try/catch` and bounded LRU caps.
- Verify with `npx oxlint`, `npx tsc -b --noEmit`, `npm run build`, `pytest`, and `verify.py` after final task.

---

### Task 1: Typed Bounded Session Memory Helpers (`web/src/lib/sessionMemory.ts`)
- Create `web/src/lib/sessionMemory.ts` with `safeReadStorage` / `safeWriteStorage` / `safeRemoveStorage`, `formatResumeClock`, `isResumableHistoryItem`, `loadPlayerSnapshot`/`savePlayerSnapshot`/`clearPlayerSnapshot`, `getWorkVariantFolder`/`setWorkVariantFolder` (LRU max 200), `loadLibraryPrefs`/`saveLibraryPrefs`, `loadDiscoverState`/`saveDiscoverState`/`clearDiscoverState`, `loadTranslationMemory`/`saveTranslationMemory` (max 300 overrides), and `loadDownloadDraft`/`saveDownloadDraft`/`clearDownloadDraft`.
- Verify all helpers with Node unit tests + `oxlint` + `tsc -b --noEmit`.

### Task 2: Paused Player Snapshot Restore & Stale Online Stream Refresh (`PlayerContext.tsx`)
- Hydrate `playlist`, `currentIndex`, `playbackRate`, `loopMode`, `isDrawerOpen`, and `pendingResumeSecRef` from `loadPlayerSnapshot()` on mount (paused).
- Persist throttled snapshot (~5s during playback + track/settings changes + `visibilitychange`/`beforeunload`); clear snapshot in `clearQueue()`.
- On first `audio` error for a restored `"online"` track, refresh `streamUrl`/`lowQualityStreamUrl` via `api.getWorkStreamTree(workCode)` once before toasting failure.

### Task 3: Continue Listening Strip, Library Status Filter & Card Resume Badges (`LibraryPage.tsx`, `LibraryGrid.tsx`, `LibraryTable.tsx`, `DiscoverPage.tsx`)
- Query `api.getPlayHistory(500)` in `LibraryPage` and `DiscoverPage` (refreshing on `"asmr:work-played"`), exposing `playProgress` badges (`MM:SS`) alongside `Heard`.
- Render **Continue Listening** quick-resume strip (up to 4 items) + **All / Unheard / In Progress / Heard** filter pills + persisted view/sort/filter state in `LibraryPage.tsx`.
- Persist/restore `DiscoverPage` search mode, query, page, sort, work type, subtitle filter, hideHeard, facets, and tagBoxOpen with a one-click **Reset Filters** control.

### Task 4: Work Inspector Resume Banner & Last-Used Variant Folder Memory (`WorkInspectorModal.tsx`)
- Accept optional `initialPlayHistory?: PlayHistoryItem | null` (and fetch `api.getPlayHistory(100)` fallback when opened) to render **"Left off at `track_title` (`MM:SS`) — [Resume Here]"**.
- Track `setWorkVariantFolder(workCode, folderPath)` when playing folders/tracks; highlight `Last Used` pill on matching folders and add a **Play Last Folder** quick button when multi-folder works are opened.

### Task 5: Persistent Translation Overrides & Download Draft Continuity (`TranslationContext.tsx`, `DownloadPage.tsx`)
- Hydrate and persist `translateAllActive` + `workOverrides` via `loadTranslationMemory` / `saveTranslationMemory`.
- Persist and restore unsent Download `mode`, `batchText`, `skipInLibrary`, `selectiveCode`, and `selectedPaths`, re-fetching the previewed selective work metadata/tree on return and clearing the draft on successful queue submission.

### Task 6: Final Review, Changelog & Full Verification Suite
- Update `CHANGELOG.md` and run `pytest`, `verify.py`, `npx oxlint`, `npx tsc -b --noEmit`, and `npm run build`.
