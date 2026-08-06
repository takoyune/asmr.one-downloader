# 💻 ASMR.ONE Downloader — CLI Usage Guide

While the application primarily uses interactive, full-screen Terminal User Interfaces (TUIs), it also fully supports direct Command Line Interface (CLI) commands for scripting, quick tasks, or automation.

This project uses **Typer** for its CLI, ensuring strict typing, fast execution, and beautiful terminal output.

---

## 🛠️ Global Syntax

```bash
usage: asmr [OPTIONS] COMMAND [ARGS]...
```

You can append these options to any command or pass them immediately after `asmr`:

| Option | Short | Description |
|--------|-------|-------------|
| `--verbose` | | Enable verbose (DEBUG) logging. Useful for tracking network requests. |
| `--update` | `-u` | Check GitHub for the latest release and apply it. |
| `--check-code` | | Run the internal system integrity and automated test suite. |
| `--version` | `-v` | Display the current installed version string and exit. |
| `--resume` | | Immediately resume any pending or errored downloads from the queue without opening the interactive menu. |

---

## 📥 `download` Command

Use the `download` command to queue and process specific ASMR works instantly.

**Usage:**
```bash
asmr download [OPTIONS] [RJ_CODES]...
```

| Argument/Option | Description |
|-----------------|-------------|
| `RJ_CODES` | One or more work codes (e.g., `RJ123456`, `VJ123456`). |
| `-b, --batch FILE` | Provide a path to a `.txt` file containing a list of RJ codes (one per line). |
| `-a, --all` | Automatically download all files in the work without asking you to select specific tracks. |
| `--dry-run` | Fetch metadata and show what *would* be downloaded, but do not actually download anything. |

**Examples:**
```bash
# Download a single work directly
./asmr download RJ01234567

# Download multiple works automatically
./asmr download RJ01234567 VJ12345678 -a

# Batch download from a queue file
./asmr download -b my_queue.txt
```

---

## 🔍 `search` Command

Perform a live search against the ASMR.ONE database and return formatted results.

**Usage:**
```bash
asmr search [OPTIONS] [KEYWORD]
```

| Option | Description |
|--------|-------------|
| `KEYWORD` | A general search term (Title, etc). |
| `--tag TAG_NAME` | Search by specific tags (e.g., `睡眠`). Uses ASMR.ONE's `$tagw:` syntax under the hood. |
| `--va CV_NAME` | Search by Voice Actor / CV. |
| `--circle NAME` | Search by Circle/Doujin group name. |

**Examples:**
```bash
# General search
./asmr search "Binaural"

# Search by Tag
./asmr search --tag "耳かき 睡眠"

# Search by Voice Actor
./asmr search --va "本渡楓"
```

---

## 🎵 `player` Command

Directly launch the full-screen **Media Player TUI** for a specific local directory or known RJ code.

**Usage:**
```bash
asmr player [CODE_OR_PATH]
```

**Examples:**
```bash
# Play an already downloaded work by its RJ code
./asmr player RJ01234567

# Play an explicit local directory
./asmr player "/path/to/my/Audio_Folder"
```

---

## 📦 `export` Command

Export your entire downloaded library metadata to an external file for backup or external analysis.

**Usage:**
```bash
asmr export [FILE_PATH]
```

**Examples:**
```bash
# Export to CSV
./asmr export library_backup.csv

# Export to JSON
./asmr export my_collection.json
```

---

## 🌐 `test` Command

Run a diagnostic ping test against all configured API mirrors. It will display the latency in milliseconds, current connection status, and global UptimeRobot health for each mirror.

**Usage:**
```bash
asmr test
```
