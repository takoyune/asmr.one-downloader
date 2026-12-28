# Smart Session & Playback Memory

## Problem Statement
How might we make `ASMR.ONE Download` remember where you left off across audio playback, library/discover browsing, variant folder selection, translation toggles, and download drafts—using existing checkpoints and lightweight storage without backend bloat?

## Recommended Direction
Pair SQLite `play_history` (`GET /api/history/play`, already persisted on the backend every 15s and on play/pause) with a typed, quota-safe `localStorage` session-memory layer (`web/src/lib/sessionMemory.ts`, LRU-bounded):
1. **Live Player Restore & Continue Listening:** Restore the paused `PlayerBar` queue, track, timestamp, playback rate, loop mode, and drawer state across refreshes; surface a **Continue Listening** card strip in Library, `Resume MM:SS` card badges, **Unheard / In Progress / Heard** filters in Library, and a **Resume Here** banner inside `WorkInspectorModal`.
2. **Navigation, Variant & Draft Memory:** Persist Discover search/facets/page/Hide-Heard state (with one-click Reset), Library view/sort/filter state, per-work last-played folder variant (`SEあり` vs `SEなし`) in `WorkInspectorModal`, per-work translation toggles (`workOverrides` + `translateAllActive`), and unsent Download batch/selective drafts until queued.

## Key Assumptions to Validate
- [x] `GET /api/history/play` already supports up to `limit=2000` with `track_path`, `track_title`, `position_sec`, and `updated_at`.
- [ ] Restored PlayerBar queues must initialize paused (never calling unmuted `.play()` before a user gesture) to comply with browser autoplay policies, and online streams should refresh stream URLs once via `/api/works/{code}/stream-tree` if an expired URL errors.
- [ ] Manual **Mark Heard** (`position_sec === 0 && !track_path`) must remain distinct from resumable checkpoints (`position_sec > 5 && Boolean(track_path)`).
- [ ] Bounded `localStorage` LRU caches (max ~200 entries for per-work variants / 300 translation overrides) keep browser storage lightweight indefinitely.

## MVP Scope
- Typed bounded `localStorage` module (`sessionMemory.ts`)
- `PlayerContext` snapshot persistence & paused timestamp restore (+ online stream refresh on stale URL error)
- `Continue Listening` strip, `Resume MM:SS` progress badges, and **Unheard / In Progress / Heard** filter in `LibraryPage`
- Discover filter/page/view restore + `Reset Filters`, Inspector `Resume Here` banner & `Last Used` variant folder memory, persistent per-work `TranslationContext` toggles, and `DownloadPage` draft persistence

## Not Doing (and Why)
- **Timestamped Track Bookmarks UI** — Deferred to focus first on zero-effort automatic session resume without extra SQLite tables or bookmark CRUD UI.
- **Sleep-Timer Auto-Bookmark Notes** — Wait until automatic `Continue Listening` + `Resume Here` is tested in daily listening first.
- **Server-side UI Session Sync (`config.json` / DB)** — Ephemeral UI filters, sort, and drafts belong in `localStorage` to keep backend config clean.
