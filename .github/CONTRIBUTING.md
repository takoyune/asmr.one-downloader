# Contributing to ASMR.ONE Downloader

Thank you for your interest in contributing! This document explains how to get involved.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [How to Report Bugs](#how-to-report-bugs)
- [How to Request Features](#how-to-request-features)
- [Development Setup](#development-setup)
- [Submitting a Pull Request](#submitting-a-pull-request)
- [Coding Standards](#coding-standards)
- [Testing](#testing)
- [Commit Style](#commit-style)

---

## Code of Conduct

By participating in this project, you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md). Please read it before contributing.

---

## How to Report Bugs

Before opening a bug report:
1. **Search existing issues** to make sure it hasn't been reported yet.
2. **Check `singularity.log`** in the project directory — it often contains the full error traceback.
3. Try with the `--verbose` flag: `python main.py --verbose` for extra detail.

If you still can't find a solution, [open a Bug Report](https://github.com/takoyune/asmr.one-downloader/issues/new?template=bug_report.yml) with:
- The exact command you ran
- The full error message / stack trace
- Your OS and Python version
- The work code (RJ/VJ) if applicable

---

## How to Request Features

Have an idea? [Open a Feature Request](https://github.com/takoyune/asmr.one-downloader/issues/new?template=feature_request.yml) describing:
- **What** you'd like to see
- **Why** it would be useful
- Any relevant examples or references

Please check existing issues and discussions first to avoid duplicates.

---

## Development Setup

### Prerequisites

- Python 3.10 or higher
- `git`

### Steps

```bash
# 1. Fork and clone the repository
git clone https://github.com/YOUR_USERNAME/asmr.one-downloader.git
cd asmr.one-downloader

# 2. Create and activate a virtual environment
python -m venv venv
# Windows
venv\Scripts\activate
# Linux / macOS
source venv/bin/activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. (Optional) Install dev dependencies
pip install -r requirements-dev.txt

# 5. Run the tool
python main.py
```

### Project Structure

```
main/
  app.py         — TUI / interactive menus (Mainframe)
  config.py      — Configuration management (Pydantic)
  db.py          — SQLite database (LibraryVault)
  network.py     — HTTP client + mirror management (NetworkKernel)
  orchestrator.py — Download engine (segmented, resumable, throttled)
  audio.py       — Audio tagging (mutagen)
  player.py      — CLI audio player (pygame)
  library.py     — Library management (sync, audit, playlists)
  updater.py     — Self-update mechanism
  models.py      — Dataclasses
  constants.py   — Shared constants and utilities
server/          — FastAPI REST server (experimental)
tests/           — pytest test suite
```

---

## Submitting a Pull Request

1. **Fork** the repository and create a branch from `main`:
   ```bash
   git checkout -b fix/your-bug-description
   ```

2. **Make your changes** following the coding standards below.

3. **Run the tests** locally:
   ```bash
   pytest tests/ -v
   ```

4. **Verify the tool works** end-to-end:
   ```bash
   python main.py --version
   python -m compileall main.py main/
   ```

5. **Update documentation** if you changed CLI flags, config options, or behavior. Update `README.md` and the relevant multilingual variants if the change is user-facing. Keep `CHANGELOG.md` and GitHub release/update notes **text-only** (plain headings and bullet points—no Mermaid diagrams, fenced code blocks, or images).

6. **Commit your changes** with a clear message (see [Commit Style](#commit-style)).

7. **Open a Pull Request** against the `main` branch using the provided PR template. Fill out all checklist items.

> PRs that do not pass the checklist or break existing tests will not be merged.

---

## Coding Standards

- **Python 3.10+** — use type hints throughout
- **Async-first**: All I/O operations should use `async`/`await` via `aiohttp` / `aiofiles`
- **No mutation**: Prefer creating new objects over mutating existing ones
- **Error handling**: Always catch exceptions explicitly; never use bare `except:`
- **No hardcoded values**: Use `main/constants.py` for shared constants
- **Immutable patterns**: Avoid side effects in functions where possible
- **File size**: Keep files focused and under ~800 lines; extract when growing larger
- **Logging**: Use `logging.debug/info/warning/error` — never `print()` in library code
- **Rich console**: Use `from main.constants import console` for all user-facing output

---

## Testing

The test suite lives in `tests/`. Run it with:

```bash
pytest tests/ -v
```

For a specific test file:

```bash
pytest tests/test_config.py -v
```

If you fix a bug, **add a regression test** that would have caught it. If you add a feature, add tests covering the happy path and at least one error case.

---

## Commit Style

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>: <short description>

[optional body]
```

**Types:**
| Type | When to use |
|------|-------------|
| `feat` | New feature |
| `fix` | Bug fix |
| `refactor` | Code restructuring without behavior change |
| `docs` | Documentation changes |
| `test` | Adding or fixing tests |
| `chore` | Maintenance tasks (deps, CI, etc.) |
| `perf` | Performance improvements |

**Examples:**
```
fix: unpack db.search() tuple in server library endpoint
feat: add .cache/ cleanup on queue completion
docs: update README with SOCKS proxy setup example
```

---

## Questions?

If something is unclear, feel free to [open an issue](https://github.com/takoyune/asmr.one-downloader/issues) and label it with **question**. We're happy to help!
