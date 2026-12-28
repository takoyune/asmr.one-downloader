# Smart Session & Playback Memory — Design Spec

**Date:** 2026-11-25  
**Scope:** `web\src\` (Frontend state & UX wiring onto existing `/api/history/play`)

---

## 1. Storage Architecture

No backend database schema changes are required. SQLite `play_history` (`main/db.py` + `GET/POST/DELETE /api/history/play`) remains the single durable source of truth for listening progress, complemented by a bounded, exception-safe browser `localStorage` helper module ([`web/src/lib/sessionMemory.ts`](../../../web/src/lib/sessionMemory.ts)):

| State | Storage | Cap / Lifetime | Notes |
|---|---|---|---|
| Work play checkpoints (`rj_id`, `track_path`, `track_title`, `position_sec`) | SQLite `play_history` via `/api/history/play` | Persistent (`limit <= 500` queried) | Already written every 15s + play/pause in `PlayerContext` |
| Active Player snapshot (`playlist`, `currentIndex`, `currentTime`, `playbackRate`, `loopMode`, `isDrawerOpen`) | `localStorage` (`asmr_player_snapshot_v1`) | Playlist capped at 250 tracks | Restored **paused** at `currentTime` |
| Per-work last folder variant (`{ [rjCode]: folderPath }`) | `localStorage` (`asmr_work_variant_folders_v1`) | LRU max 200 entries | Highlights `Last Used` folder in `WorkInspectorModal` |
| Library view & filters (`view`, `sortField`, `sortOrder`, `filterStatus`, `favoritesOnly`, `query`) | `localStorage` (`asmr_library_prefs_v1`) | Single object | Includes `All / Unheard / In Progress / Heard` |
| Discover browse state (`mode`, `query`, `page`, `sort`, `workType`, `subtitledOnly`, `hideHeard`, `selectedFacets`, `tagBoxOpen`) | `localStorage` (`asmr_discover_state_v1`) | Single object | Restores exact search/facets/page; Reset action available |
| Translation toggle state (`translateAllActive`, `overrides`) | `localStorage` (`asmr_translation_memory_v1`) | Max 300 overrides | Paired with extension 30-day cache |
| Download unsent draft (`mode`, `batchText`, `skipInLibrary`, `selectiveCode`, `selectedPaths`) | `localStorage` (`asmr_download_draft_v1`) | Single draft | Cleared when `addToQueue` succeeds |

Every helper catches storage/JSON errors gracefully so private browsing or corrupt JSON falls back cleanly without breaking render.

---

## 2. Core User Flows

1. **Paused Player Restore (`PlayerContext.tsx`):**
   - On mount, read `loadPlayerSnapshot()`. If `playlist.length > 0` and `0 <= currentIndex < playlist.length`, hydrate `playlist`, `currentIndex`, `playbackRate`, `loopMode`, `isDrawerOpen`, and set `pendingResumeSecRef.current = currentTime` with `shouldAutoPlayRef.current = false`.
   - Persist throttled snapshot updates on track/rate/loop/drawer changes, every ~5s during playback, and on `visibilitychange` (`hidden`) / `beforeunload`.
   - If audio throws an error on a restored `"online"` track once, transparently re-fetch `api.getWorkStreamTree(workCode)` to refresh stream URLs before giving up.
   - `clearQueue()` clears `asmr_player_snapshot_v1`.
2. **Continue Listening & Library Filter Parity (`LibraryPage.tsx`, `LibraryGrid.tsx`, `LibraryTable.tsx`):**
   - Query `api.getPlayHistory(500)` on mount and whenever `"asmr:work-played"` fires, building `historyMap: Map<string, PlayHistoryItem>`.
   - Render a clean **Continue Listening** card strip (up to 4 most recent resumable works where `Boolean(track_path) && position_sec > 5`) with 1-click **Resume `@ MM:SS`** (opens Inspector and queues the saved track directly at `position_sec`).
   - Add **All / Unheard / In Progress / Heard** filter pills to `LibraryPage.tsx`, using `historyMap` + `item.is_played` consistently.
   - Surface compact `MM:SS` indicator on `LibraryGrid` / `LibraryTable` / `DiscoverWorkCard` when `isResumableHistoryItem(historyItem)` is true.
3. **Work Inspector Resume & Last Folder (`WorkInspectorModal.tsx`):**
   - Accept optional initial resume info (or look up `api.getPlayHistory(100)` when opened) to display a **"Left off at `track_title` (`MM:SS`) — [Resume Here]"** action strip when `isResumableHistoryItem` applies (and isn't already actively playing that track).
   - Record `setWorkVariantFolder(workCode, folderPath)` when playing a track/folder, highlight the remembered folder with a `Last Used` badge when reopening, and provide a quick **Play Last Folder** button if multiple top-level folders exist.
4. **Translation & Draft Continuity (`TranslationContext.tsx`, `DownloadPage.tsx`, `DiscoverPage.tsx`):**
   - Persist `translateAllActive` & `workOverrides` cleanly in `localStorage`.
   - Restore `DiscoverPage` filters/page (auto-running search only cleanly on mount with restored filters) and `DownloadPage` draft state (`batchText`, `selectedPaths`, re-fetching `selectiveCode` preview once if a selective draft was left open).
