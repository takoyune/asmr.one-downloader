# ASMR.ONE Downloader v2.0.0 Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver the complete v2.0.0 release combining bilingual `tag_items` on single-work metadata, `/api/tags` cache invalidation, SQLite-side library status/favorites filtering, browsable Circles (`$circle:`), shared cached tag translations, `ContinueListeningCard` title translation, clickable Library tags linking to Discover, Discover `Free` vs `JPY Min` price-conflict resolution, modular extraction of `DiscoverPage.tsx` subcomponents, `vitest` unit test suite for core TS utilities, `/code-simplification`, `/code-review`, and unified `v2.0.0` version bump.

**Architecture:** Backend enhancements stay backward-compatible in `main/constants.py`, `main/db.py`, `server/main_server.py`, `server/routes/works.py`, and `server/routes/queue.py`, keeping existing response keys untouched while adding enriched `tag_items`, `GET /api/circles`, SQL-level `status`/`favorites_only`, and cache invalidation. Frontend decomposes `DiscoverPage.tsx` into focused modules under `web/src/components/discover/` while sharing `asmrQuery` & `sessionMemory` across `LibraryPage`, `WorkMetadataCard`, and `WorkInspectorModal`, verified by both Python `pytest`/`verify.py` and frontend `vitest`/`oxlint`/`tsc && vite build`.

**Tech Stack:** Python 3.14, FastAPI, SQLite (`LibraryVault`), React 19, TypeScript 6, Tailwind CSS, Phosphor Icons, Vitest, Pytest.

**Spec:** User-approved recommendation list + `docs/ideas/discover-search-and-tag-upgrade.md` + `/code-simplification` & `/code-review` + `v2.0.0` release target.

## Global Constraints
- Preserve all existing API fields (`tags`, `total`, `items`) alongside additive fields (`tag_items`, `circles`, `status` query param).
- No hardcoded local filesystem paths, secrets, or emoji UI labels in `web/src/`.
- All new/modified Python helpers tested via `pytest` and frontend pure utilities tested via `vitest`.
- Maintain strict `oxlint` (`0 warnings, 0 errors`) and `tsc -b && vite build` clean pass.
- Bump release version cleanly to `v2.0.0` (`APP_VERSION = "v2.0.0"`, `FastAPI(version="2.0.0")`, `web/package.json` `"2.0.0"`, `CHANGELOG.md` `[v2.0.0]`).

---

### Task 1: Backend Tag Items on `get_work`, `/api/tags` & `/api/circles` Cache Invalidation, SQLite Status/Favorites Filter & `v2.0.0` Version Bump

**Files:**
- Modify: `main/constants.py` (`APP_VERSION = "v2.0.0"`)
- Modify: `main/db.py` (`LibraryVault.search`, `list_circles`)
- Modify: `server/main_server.py` (`FastAPI(..., version="2.0.0")`)
- Modify: `server/routes/works.py` (`invalidate_catalog_caches`, `get_catalog_circles` at `/api/circles`, `get_work` `tag_items`, `get_local_works` `status`, `/api/works/scan` & `delete_local_work` cache invalidation)
- Modify: `server/routes/queue.py` (`invalidate_catalog_caches` after completed job registration)
- Modify: `web/package.json` (`"version": "2.0.0"`, add `vitest` test script)
- Test: `tests/test_server_api.py`

**Interfaces:**
- Produces:
  - `GET /api/works/{rj_code}` -> includes `tag_items: [{ name, en, label }]`
  - `GET /api/circles` -> `{ circles: [{ id, name, count }] }`
  - `GET /api/works/local?status=unheard|in_progress|heard&favorites_only=true|false` -> SQLite-filtered paginated `{ items, total }`
  - `invalidate_catalog_caches() -> None` in `server/routes/works.py`
  - `APP_VERSION == "v2.0.0"`

- [ ] Write failing backend tests in `tests/test_server_api.py` for `APP_VERSION == "v2.0.0"`, `get_work` `tag_items`, `GET /api/circles`, `invalidate_catalog_caches` after scan/delete, and SQLite `status` (`unheard`/`in_progress`/`heard`) + `favorites_only` pagination (`pytest tests/test_server_api.py -v` -> FAIL).
- [ ] Update `main/db.py` (`list_circles()` and SQLite `favorites_only`/`status` filtering inside `LibraryVault.search` handling `RJ`/`VJ`/`BJ` prefix variants cleanly in both SQL and search-query paths).
- [ ] Update `main/constants.py`, `server/main_server.py`, `server/routes/works.py`, and `server/routes/queue.py`.
- [ ] Re-run `pytest tests/test_server_api.py -v` -> PASS.

---

### Task 2: Global Tag Sharing, `ContinueListeningCard` Translation, Clickable Library Tags -> Discover, Price Guard & Circles Tab

**Files:**
- Modify: `web/src/lib/api.ts` (`WorkTagItem[]` on `WorkMetadata`, `CatalogCircleItem`, `status` on `LocalWorksParams`, `getCatalogCircles`)
- Modify: `web/src/lib/sessionMemory.ts` (`DiscoverSavedFacet` / `queueDiscoverFacetNavigation` helper or clean `saveDiscoverState` update for cross-page tag jump)
- Modify: `web/src/components/download/WorkMetadataCard.tsx` (resolve `tag_items` + `loadCachedTagTranslations()`)
- Modify: `web/src/components/library/LibraryTable.tsx` (share `cachedTagTranslations`, make tags clickable via `onTagClick`)
- Modify: `web/src/components/library/WorkInspectorModal.tsx` (share `cachedTagTranslations`, make tags clickable via `onTagClick`)
- Modify: `web/src/pages/LibraryPage.tsx` (pass `status: filterStatus !== "all" ? filterStatus : undefined` to `api.getLocalWorks`, remove `STATUS_FILTER_FETCH_LIMIT` hack, translate `ContinueListeningCard` title via `getFieldText`, wire `onTagClick` -> jump to `/discover` with tag chip)

**Interfaces:**
- Consumes: `GET /api/works/local?status=...`, `GET /api/circles`, `WorkMetadata.tag_items`, `loadCachedTagTranslations()`
- Produces: Clickable tag navigation from `LibraryTable` & `WorkInspectorModal` to `/discover`, translated `ContinueListeningCard` & `WorkMetadataCard` tags.

- [ ] Implement `api.ts` & `sessionMemory.ts` additions (`openDiscoverWithFacet` helper).
- [ ] Update `WorkMetadataCard.tsx`, `LibraryTable.tsx`, `WorkInspectorModal.tsx`, and `LibraryPage.tsx` cleanly (no duplicated tag resolution logic — extract `resolveLibraryTagLabel` in `web/src/lib/asmrQuery.ts`).
- [ ] Verify `oxlint` & `tsc -b` pass cleanly.

---

### Task 3: Modularize `DiscoverPage.tsx` + Fix Price Conflict + Add Circles Explorer + `vitest` Suite

**Files:**
- Create: `web/src/components/discover/DiscoverWorkCard.tsx`
- Create: `web/src/components/discover/DiscoverFacetBox.tsx`
- Create: `web/src/components/discover/DiscoverFilterBar.tsx`
- Modify: `web/src/pages/DiscoverPage.tsx` (~2,439 lines refactored down to focused page orchestrator, fixing `Free ($price:0$)` vs `minPrice`/`maxPrice` conflict & wiring `Circles` tab in `DiscoverFacetBox`)
- Create: `web/src/lib/__tests__/asmrQuery.test.ts`
- Create: `web/src/lib/__tests__/sessionMemory.test.ts`
- Create: `web/src/lib/__tests__/cjk.test.ts`
- Create: `web/src/lib/__tests__/trackUtils.test.ts`
- Modify: `web/vite.config.ts` / `web/package.json` (`"test": "vitest run"`)

- [ ] Install `vitest` and configure `web/package.json` `"test": "vitest run"`.
- [ ] Write `vitest` suites covering `asmrQuery`, `sessionMemory`, `cjk`, and `trackUtils` and run `npm test` -> PASS.
- [ ] Extract `DiscoverWorkCard.tsx`, `DiscoverFacetBox.tsx`, and `DiscoverFilterBar.tsx` cleanly without behavior regressions, adding the `Circles` (`$circle:`) Explorer tab and mutual exclusion guard between `$price:0$` Free toggle and `minPrice > 0`.
- [ ] Verify `npm run lint`, `npm test`, and `npm run build` pass.

---

### Task 4: Whole-Diff `/code-simplification`, Multi-Perspective `/code-review`, Changelog `[v2.0.0]` & Full Verification

- [ ] Run simplification pass across all modified files (eliminate duplicate tag-label code, enforce shallow nesting, preserve exact docstrings/comments).
- [ ] Dispatch two independent review subagents (`Backend & SQLite Reviewer`, `Frontend Modularity & UX Reviewer`) inspecting `git diff` + modified files with >= 80 confidence filtering.
- [ ] Fix any >= 80 confidence findings reported.
- [ ] Update `CHANGELOG.md` under `## [v2.0.0]` and run all final checks (`pytest tests/ -v --tb=short`, `CI=true .\venv\Scripts\python.exe verify.py`, `npm test`, `npm run lint`, `npm run build`).
