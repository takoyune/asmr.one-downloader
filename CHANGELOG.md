# ASMR.ONE Downloader Changelog

All notable changes to this project will be documented in this file.

## [1.5.06082026] - 2026-08-06

### Added (Mission Control & UI)
- **Fair Queueing Bandwidth Shaping**: Fixed uneven concurrent download speeds. Active streams now mathematically divide the global bandwidth limit evenly among themselves.

### Added (Media Player)
- **Interactive Audio Preview**: Added ability to preview/play audio directly from the file download selection menu using `P` or `Play` (e.g. `P 1 3-5`).
- **Visual Progress Tracker**: Added a playback timer (e.g. `01:24`) directly in the media player interface.
- **Auto-Loop Toggle**: Added a new `[R]` control in the media player to toggle continuous looping for the current track (`Loop: ON/OFF`).
- **Error Handling for Non-Audio Files**: Safely skips images or text files selected for playback and shows a warning instead of crashing.
- **Seamless Return**: Exiting the player (`[Q]`) seamlessly returns the user back to the exact download prompt state.

### Added (System & Architecture)
- **Typer CLI**: Replaced standard `argparse` with `Typer` for a robust, strict, and beautifully documented subcommand interface.
- **Enterprise Logging**: Migrated background logging to `Loguru` for robust stack traces in `singularity.log`.
### Removed
- **MkDocs Documentation**: Removed MkDocs documentation generator, material theme, and GitHub Pages deployment workflow.

### Fixed
- **Verbose Flag Crash**: Fixed a regression where passing `--verbose` raised a `ValueError` in Loguru due to an invalid attempt to reassign `INFO` level severity. `setup_logger()` now accepts `verbose: bool` to cleanly adjust the console sink threshold to `DEBUG`.
- Fixed a bug where `verify.py` would crash on files located inside `.worktrees` directories.
