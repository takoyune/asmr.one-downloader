# ASMR.ONE Downloader Changelog

All notable changes to this project will be documented in this file.

## [1.5.06082026] - 2026-08-06

### Added (Mission Control & UI)
- **Textual Mission Control TUI**: Completely rewrote the Batch Download queue processor into a full-screen `Textual` interface.
- **Fair Queueing Bandwidth Shaping**: Fixed uneven concurrent download speeds. Active streams now mathematically divide the global bandwidth limit evenly among themselves.
- **ASCII Sparkline**: Added a real-time bandwidth graph to the Mission Control dashboard that visualizes network speed over the last 40 ticks.
- **Search TUI**: Replaced the chaotic command-line prompt menus for online search with a fully-fledged Textual `SearchApp`. It features pagination, query inputs, and sorting via a clean datatable.

### Added (Media Player)
- **Textual Media Player TUI**: Completely rewrote the CLI Media Player into a full-screen `Textual` interface featuring a `Tree` view for playlists, a `ProgressBar`, and live playback status.
- **Interactive Audio Preview**: Added ability to preview/play audio directly from the file download selection menu using `P` or `Play` (e.g. `P 1 3-5`).
- **Visual Progress Tracker**: Added a playback timer (e.g. `01:24`) directly in the media player interface.
- **Auto-Loop Toggle**: Added a new `[R]` control in the media player to toggle continuous looping for the current track (`Loop: ON/OFF`).
- **Error Handling for Non-Audio Files**: Safely skips images or text files selected for playback and shows a warning instead of crashing.
- **Seamless Return**: Exiting the player (`[Q]`) seamlessly returns the user back to the exact download prompt state.

### Added (System & Architecture)
- **Typer CLI**: Replaced standard `argparse` with `Typer` for a robust, strict, and beautifully documented subcommand interface.
- **Fuzzy Search Integration**: Added `rapidfuzz` for typo-tolerant local database queries.
- **Enterprise Logging**: Migrated background logging to `Loguru` for robust stack traces in `singularity.log`.
- **Documentation Site**: Setup a brand new MkDocs Material documentation site.

### Fixed
- Fixed a bug where `verify.py` would crash on files located inside `.worktrees` directories.
