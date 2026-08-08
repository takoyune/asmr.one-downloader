# Changelog

All notable changes to **ASMR.ONE Downloader** are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versioning follows the `v{major}.{minor}.{DDMMYYYY}` scheme used by this project.

---

## [Unreleased]

### Fixed
- **`server/main_server.py`**: Fixed `GET /api/works/local` endpoint crashing because `db.search()` returns a `(rows, total_count)` tuple, not a bare list. The server now correctly unpacks the tuple before serializing results.

### Added
- `rapidfuzz` added to `requirements.txt` — it was already used inside `db.py` for fuzzy library search but was not listed as an explicit dependency, causing potential `ImportError` on fresh installs.
- `.cache/` directory added to `.gitignore` — this folder accumulates per-work track selection JSON files (user-local state) and should never be committed.
- `CODE_OF_CONDUCT.md` — Contributor Covenant v2.1.
- `CONTRIBUTING.md` — Developer setup guide, coding standards, PR workflow, and commit style reference.
- `SECURITY.md` — Vulnerability reporting policy and scope definition.
- `SUPPORT.md` — Troubleshooting guide and support channels.
- `.github/PULL_REQUEST_TEMPLATE.md` — Enhanced PR checklist with type-of-change, testing, and verification sections.
- `.github/ISSUE_TEMPLATE/bug_report.yml` — Enhanced bug report template with steps-to-reproduce, Python version, app version, and connection setup fields.
- `.github/ISSUE_TEMPLATE/feature_request.yml` — Enhanced feature request template with category dropdown and problem/motivation section.
- `.github/ISSUE_TEMPLATE/config.yml` — Issue template config disabling blank issues and linking to docs/security email.

---

## [v1.5.06082026] — 2026-08-06

### Added
- Segmented parallel chunk downloading for large files (≥50 MB by default, configurable)
- Schedule-aware bandwidth throttler with overnight range support (e.g. `22:00-06:00`)
- Auto-extraction of ZIP / RAR / 7Z archives with nested-folder flattening
- Favorites system in the SQLite database (`favorites` table)
- Search history tracking (last 50 unique queries persisted)
- `--resume` flag to resume pending download queue without entering the main menu
- `asmr list <code>` command to print track hierarchy without downloading
- `asmr export <file.csv|json>` command to export the local library
- LRC/VTT lyric embedding into MP3/FLAC/OGG audio files via `AudioProcessor.embed_lrc_lyrics`
- Cover art conversion from WebP/AVIF/PNG to JPEG for universal tag compatibility
- `LibraryManager` module: metadata sync, health audit, smart playlist generation, auto-import
- `GitHubCLIHelper`: display latest release notes and open issues from within the TUI
- Windows long path support (`\\?\` prefix for paths > 250 characters)
- UptimeRobot global status check for the primary API mirror

### Fixed
- Archive extraction: Zip Slip path traversal attack prevention in `updater.py`
- Self-update: `testzip()` integrity check before extracting update archives
- Config migration: re-saves `config.json` only when schema has grown (avoids unnecessary writes)
- Segmented downloads: `asyncio.gather(*tasks, return_exceptions=True)` prevents abandoned tasks on segment failure
- Backoff delay applied for non-2xx HTTP responses during file download retry loop
- Auto-transcoding moved out of per-track download loop to avoid repeated transcoding

### Changed
- Mirror selection now runs concurrently at startup via `NetworkDiagnostics.test_mirrors`
- Rate-limit delay applied after successful API response, not before, to avoid blocking concurrent requests
- `db.search()` now returns `(results, total_count)` tuple to support pagination

---

## [v1.4.x] — Prior releases

*Full history available in the [GitHub Releases](https://github.com/takoyune/asmr.one-downloader/releases) page.*
