# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Added
- **Modular Architecture**: Split the monolithic `main/app.py` (>1600 lines) into smaller, domain-specific modules (`context`, `ui`, `menus`).
- **Media Controls**: Added `seek()` functionality (time leap) to the `CLIPlayer`. Added `>`/`.` for +10s and `<`/`,` for -10s skips.
- **Rollback Mechanisms**: 
  - Segmented downloads now actively unlink partial chunks (`.part0`, etc.) upon network failure or cancellation to prevent disk leaks.
  - Archive extraction now completely removes the output directory if an error occurs mid-extraction.
  - Self-updater cleans up temporary `.zip` files if GitHub API times out or the update fails.

### Changed
- **Robustness Overhaul**: Implemented strict safe fallbacks across the codebase for optional dependencies:
  - `pygame-ce`: Media player gracefully disables if missing.
  - `mutagen` & `PIL`: Audio tagging disabled if missing.
  - `aiohttp_socks` & `aiodns`: Fallback to standard TCP connector if missing.
  - `tkinter`: File dialogs fallback to standard CLI text prompts if missing.
  - `rapidfuzz`: Local library search falls back to simple substring matching instead of throwing an `ImportError`.
- **Gitignore Update**: Added `*.db-shm` and `*.db-wal` SQLite temporary files to `.gitignore` to prevent accidental pushing of garbage files.

### Fixed
- Fixed `NameError: get_circle_name` and missing `self` parameter bugs in search functions.
- Fixed an issue in `main/updater.py` that would leave downloaded updates in the root folder if the extraction step failed.
