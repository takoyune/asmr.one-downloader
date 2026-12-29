# v2.0.0 GitHub Release & Hybrid Auto-Updater

## Problem Statement
**How might we** publish the full-stack `v2.0.0` application (`main/` CLI + `server/` FastAPI + `web/` React Studio + docs) cleanly to GitHub with zero-Node end-user release ZIPs and a fault-tolerant `update.bat` updater that works across both `git clone` workspaces and standalone release downloads?

## Recommended Direction
Pair a pre-built GitHub Actions release pipeline with a hybrid `update.bat` / `python main.py update` workflow:
1. Un-ignore `server/` and `web/` in `.gitignore` while keeping `web/node_modules/`, `web/dist/`, `config.json`, `history.db`, `*.log`, and `.update_backup/` out of source control (providing `config.example.json` as the tracked template).
2. Add full-stack CI (`frontend-verify` Node job alongside Python matrix) and an automated `.github/workflows/release.yml` workflow that compiles `web/dist/` and attaches a ready-to-run ZIP asset on every `v*` tag push.
3. Enhance `GitHubUpdater` + `python main.py update [--check] [--yes]` to prefer pre-built release `.zip` assets (falling back to GitHub source zipball) and create timestamped backups of `config.json` and `history.db` under `.update_backup/`.
4. Ship a standalone Windows [`update.bat`](../../update.bat) updater + [`launch-web.bat`](../../launch-web.bat) launcher that automatically detects `git clone` vs release ZIP installs, backs up local state, updates to the newest published version, refreshes Python dependencies (and builds `web/dist/` if `npm` is present in git clones), verifies `python main.py --version`, and offers to launch the Web UI.

## Key Assumptions to Validate
- [ ] `softprops/action-gh-release@v2` and `actions/setup-node@v4` build `web/dist/` cleanly on Ubuntu runners and attach `asmr-one-downloader-<tag>.zip` on tag pushes.
- [ ] Un-tracking `config.json` (`git rm --cached config.json`) preserves the user's local `config.json` on disk without breaking any tests or startup flows.
- [ ] `GitHubUpdater` prefers release assets when present while still passing `test_zip_slip_protection` and `test_corrupt_zip_integrity_check`.

## MVP Scope
- `.gitignore`, `config.example.json`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`.
- `docs/WHATS_NEW_V2.0.md`, updated `README.md`, `docs/EXTENSION_BRIDGE.md`, and `CHANGELOG.md` updates.
- Enhanced `main/updater.py` (`GitHubUpdater`), `@app.command("update")` in `main.py`, `update.bat`, and `launch-web.bat`, plus unit tests in `tests/test_zip_slip.py`.

## Not Doing (and Why)
- **No compiled `.exe` PyInstaller packaging in `release.yml`** — Windows Defender false positives and 100MB+ binaries add maintenance drag when a clean Python + pre-built `web/dist/` ZIP + `update.bat` installs cleanly everywhere.
- **No committing `web/dist/` or `node_modules/` into git history** — keeps diffs readable while `release.yml` ships built `web/dist/` inside the release archive.
- **No automatic remote push/tag creation without explicit confirmation** — prepare, commit/verify locally first, and only publish to `origin` once verified cleanly (or on explicit go-ahead).
