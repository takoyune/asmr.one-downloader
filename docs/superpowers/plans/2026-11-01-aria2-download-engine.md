# Aria2 Download Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Integrate Aria2 (`aria2c`) as an automated, high-speed multi-connection download engine into the ASMR.ONE Downloader with zero friction (auto-detected and used without having to type flags every time), configurable on/off toggle in settings and CLI, and seamless fallback to native `aiohttp`.

**Architecture:** A pluggable download engine strategy where `Aria2Engine` executes `aria2c` as an asynchronous subprocess passing necessary CDN headers (`Referer`, `Origin`, `User-Agent`) and connection splitting flags (`-x 16 -s 16 -k 1M`). If `aria2c` is present and `use_aria2` is enabled (default `true`), `Orchestrator.download_file` delegates the file stream retrieval to `Aria2Engine`, reporting live download progress, while preserving all downstream pipeline tasks (ID3 tagging, archive extraction, database updates).

**Tech Stack:** Python 3.10+, `asyncio.subprocess`, `shutil.which`, `pydantic`, `pytest`, `pytest-asyncio`, `aria2c` (system binary).

## Global Constraints

- Never break existing `aiohttp` download functionality or test suite.
- Exclude `web/` and `server/` subprojects from scope.
- ASMR.ONE CDN strictly requires `Referer: https://asmr.one/` and `Origin: https://asmr.one`.
- Maintain full immutability patterns where applicable and handle missing system binaries gracefully without crashing.
- Keep `requirements-optional.txt` valid for `pip install` by using comment headers for external system tools.
- Update `CHANGELOG.md` upon completion.

---

### Task 1: Configuration Schema & Optional Requirements

**Files:**
- Modify: `main/config.py:9-70`
- Modify: `requirements-optional.txt:1-12`
- Test: `tests/test_config.py`

**Interfaces:**
- Consumes: `pydantic.BaseModel`, `pydantic.Field`
- Produces: `ConfigSchema.use_aria2`, `ConfigSchema.aria2_connections`, `ConfigSchema.aria2_split`, `ConfigSchema.aria2_min_split_size`

- [ ] **Step 1: Write the failing test in `tests/test_config.py`**

```python
def test_aria2_config_defaults():
    from main.config import ConfigSchema, ConfigManager
    cfg = ConfigManager()
    assert cfg.use_aria2 is True
    assert cfg.aria2_connections == 16
    assert cfg.aria2_split == 16
    assert cfg.aria2_min_split_size == "1M"

def test_aria2_config_custom_values():
    from main.config import ConfigSchema, ConfigManager
    schema = ConfigSchema(
        use_aria2=False,
        aria2_connections=8,
        aria2_split=8,
        aria2_min_split_size="5M"
    )
    cfg = ConfigManager(schema)
    assert cfg.use_aria2 is False
    assert cfg.aria2_connections == 8
    assert cfg.aria2_split == 8
    assert cfg.aria2_min_split_size == "5M"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_config.py -k "aria2" -v`
Expected: FAIL with AttributeError or validation error because `use_aria2` does not exist on `ConfigManager`.

- [ ] **Step 3: Implement config fields and update `requirements-optional.txt`**

In `main/config.py`, add to `ConfigSchema`:
```python
    use_aria2: bool = Field(default=True)
    aria2_connections: int = Field(default=16, ge=1, le=64)
    aria2_split: int = Field(default=16, ge=1, le=64)
    aria2_min_split_size: str = Field(default="1M")
```
In `ConfigManager.__init__`:
```python
        self.use_aria2 = getattr(data, 'use_aria2', True)
        self.aria2_connections = getattr(data, 'aria2_connections', 16)
        self.aria2_split = getattr(data, 'aria2_split', 16)
        self.aria2_min_split_size = getattr(data, 'aria2_min_split_size', "1M")
```

In `requirements-optional.txt`, append:
```txt
# External CLI Tools:
# aria2 (aria2c): High-speed multi-connection download engine
#   Windows: winget install aria2.aria2  OR  choco install aria2  OR  scoop install aria2
#   macOS:   brew install aria2
#   Linux:   sudo apt install aria2  OR  sudo pacman -S aria2
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_config.py -v`
Expected: PASS (all tests including new `test_aria2_config_*`).

- [ ] **Step 5: Review & Stage**

Verify `config.py` serialization and migration work without breaking existing `config.json`.

---

### Task 2: Aria2 Engine Core Implementation

**Files:**
- Create: `main/aria2_engine.py`
- Test: `tests/test_aria2_engine.py`

**Interfaces:**
- Consumes: `main.config.ConfigManager`, `shutil.which`, `asyncio.create_subprocess_exec`
- Produces: `Aria2Engine.is_available() -> bool`, `Aria2Engine.build_command(...) -> List[str]`, `Aria2Engine.download(...) -> bool`

- [ ] **Step 1: Write failing tests in `tests/test_aria2_engine.py`**

```python
import pytest
from pathlib import Path
from unittest.mock import AsyncMock, patch, MagicMock
from main.config import ConfigManager, ConfigSchema
from main.aria2_engine import Aria2Engine

def test_aria2_availability_check():
    with patch("shutil.which", return_value="C:\\path\\aria2c.exe"):
        assert Aria2Engine.is_available() is True
    with patch("shutil.which", return_value=None):
        assert Aria2Engine.is_available() is False

def test_aria2_build_command():
    cfg = ConfigManager(ConfigSchema(
        aria2_connections=8,
        aria2_split=8,
        aria2_min_split_size="2M"
    ))
    engine = Aria2Engine(cfg)
    cmd = engine.build_command(
        url="https://raw.kiko-play-niptan.one/media/sample.flac",
        dest_path=Path("Downloads/RJ012345/sample.flac"),
        headers={"User-Agent": "TestUA"}
    )
    cmd_str = " ".join(cmd)
    assert "-x 8" in cmd_str or "-x" in cmd and "8" in cmd
    assert "-s 8" in cmd_str or "-s" in cmd and "8" in cmd
    assert "-k 2M" in cmd_str or "-k" in cmd and "2M" in cmd
    assert any("--header=Referer: https://asmr.one/" in arg or "Referer: https://asmr.one/" in arg for arg in cmd)
    assert any("--header=Origin: https://asmr.one" in arg or "Origin: https://asmr.one" in arg for arg in cmd)
    assert any("--header=User-Agent: TestUA" in arg or "User-Agent: TestUA" in arg for arg in cmd)

@pytest.mark.asyncio
async def test_aria2_download_success(tmp_path):
    cfg = ConfigManager()
    engine = Aria2Engine(cfg)
    dest_path = tmp_path / "test.mp3"
    
    mock_proc = AsyncMock()
    mock_proc.communicate.return_value = (b"", b"")
    mock_proc.returncode = 0
    
    with patch("asyncio.create_subprocess_exec", return_value=mock_proc):
        # Create dummy file to simulate aria2 writing output
        dest_path.write_bytes(b"dummy data")
        success = await engine.download(
            url="https://example.com/audio.mp3",
            dest_path=dest_path
        )
        assert success is True
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_aria2_engine.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'main.aria2_engine'`.

- [ ] **Step 3: Implement `main/aria2_engine.py`**

Create `main/aria2_engine.py`:
```python
import sys
import shutil
import asyncio
import logging
from pathlib import Path
from typing import Optional, List, Dict, Any, Callable
from main.config import ConfigManager

class Aria2Engine:
    """Aria2c download accelerator engine."""
    
    def __init__(self, config: ConfigManager):
        self.config = config
        
    @staticmethod
    def is_available() -> bool:
        """Check if aria2c binary is present in system PATH."""
        return shutil.which("aria2c") is not None

    def build_command(
        self,
        url: str,
        dest_path: Path,
        headers: Optional[Dict[str, str]] = None
    ) -> List[str]:
        """Construct aria2c CLI invocation arguments."""
        cmd = [
            "aria2c",
            f"-x{self.config.aria2_connections}",
            f"-s{self.config.aria2_split}",
            f"-k{self.config.aria2_min_split_size}",
            "-j1",
            "--file-allocation=none",
            "--auto-file-renaming=false",
            "--allow-overwrite=true",
            "--conditional-get=true",
            "--console-log-level=warn",
            "--summary-interval=0",
            f"--connect-timeout={min(30, self.config.timeout)}",
            f"--timeout={self.config.timeout}",
            "--max-tries=5",
            "--retry-wait=2",
            f"--dir={dest_path.parent}",
            f"--out={dest_path.name}",
        ]
        
        # Mandatory ASMR.ONE CDN headers
        req_headers = {
            "Referer": "https://asmr.one/",
            "Origin": "https://asmr.one"
        }
        if headers:
            req_headers.update(headers)
            
        for k, v in req_headers.items():
            cmd.append(f"--header={k}: {v}")
            
        if self.config.proxy and not self.config.proxy.startswith("socks"):
            cmd.append(f"--all-proxy={self.config.proxy}")
            
        cmd.append(url)
        return cmd

    async def download(
        self,
        url: str,
        dest_path: Path,
        headers: Optional[Dict[str, str]] = None,
        progress_callback: Optional[Callable[[int], None]] = None
    ) -> bool:
        """Execute aria2c subprocess to download file with progress reporting."""
        if not self.is_available():
            raise RuntimeError("aria2c executable not found in PATH")
            
        dest_path.parent.mkdir(parents=True, exist_ok=True)
        cmd = self.build_command(url, dest_path, headers)
        
        logging.debug(f"Executing aria2c: {' '.join(cmd)}")
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        
        # Monitor download progress via disk file size
        last_size = 0
        while proc.returncode is None:
            await asyncio.sleep(0.3)
            if dest_path.exists():
                try:
                    curr_size = dest_path.stat().st_size
                    if curr_size > last_size:
                        if progress_callback:
                            progress_callback(curr_size - last_size)
                        last_size = curr_size
                except OSError:
                    pass
            if proc.stdout and proc.stdout.at_eof() and proc.returncode is not None:
                break
                
        stdout, stderr = await proc.communicate()
        if proc.returncode != 0:
            err_msg = stderr.decode('utf-8', errors='ignore').strip()
            logging.error(f"aria2c error (code {proc.returncode}): {err_msg}")
            raise RuntimeError(f"aria2c failed with code {proc.returncode}: {err_msg}")
            
        return dest_path.exists() and dest_path.stat().st_size > 0
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_aria2_engine.py -v`
Expected: PASS.

- [ ] **Step 5: Review & Stage**

Review `Aria2Engine` error propagation and command construction against edge cases (whitespace in paths, proxy flags).

---

### Task 3: Orchestrator Integration & Auto-Acceleration

**Files:**
- Modify: `main/orchestrator.py:210-335`
- Test: `tests/test_aria2_engine.py`

**Interfaces:**
- Consumes: `main.aria2_engine.Aria2Engine`
- Produces: Seamless dispatch inside `Orchestrator.download_file` to Aria2 when enabled/available, automatic fallback to native engine on error or absence.

- [ ] **Step 1: Write orchestrator integration tests in `tests/test_aria2_engine.py`**

```python
@pytest.mark.asyncio
async def test_orchestrator_delegates_to_aria2(tmp_path):
    from main.orchestrator import Orchestrator
    from main.app import TrackItem, WorkMetadata
    from main.config import ConfigManager, ConfigSchema
    from main.db import DatabaseManager
    from unittest.mock import MagicMock, AsyncMock, patch

    cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path), use_aria2=True))
    db = MagicMock(spec=DatabaseManager)
    db.file_state_get.return_value = None
    kernel = MagicMock()
    
    orc = Orchestrator(kernel, cfg, db)
    
    track = TrackItem(
        title="test_track.mp3",
        url="https://example.com/test_track.mp3",
        size=1024,
        type="audio",
        save_path=tmp_path / "test_track.mp3"
    )
    meta = WorkMetadata(rj_id="RJ010101", title="Sample Work", circle="Circle")
    prog = MagicMock()
    prog.add_task.return_value = "file_task_1"
    
    with patch("main.aria2_engine.Aria2Engine.is_available", return_value=True), \
         patch("main.aria2_engine.Aria2Engine.download", new_callable=AsyncMock) as mock_dl:
        # Simulate successful aria2 download
        def create_file(*args, **kwargs):
            track.save_path.write_bytes(b"x" * 1024)
            return True
        mock_dl.side_effect = create_file
        
        await orc.download_file(track, meta, prog, "main_task", tmp_path / "cover.jpg")
        
        mock_dl.assert_called_once()
        db.file_state_update.assert_called_with("RJ010101", str(track.save_path), 1024, 1024, 'completed')
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_aria2_engine.py -k "orchestrator" -v`
Expected: FAIL because `Orchestrator.download_file` does not yet call `Aria2Engine`.

- [ ] **Step 3: Modify `main/orchestrator.py`**

Import `Aria2Engine` in `main/orchestrator.py`:
```python
from main.aria2_engine import Aria2Engine
```
Initialize in `Orchestrator.__init__`:
```python
self.aria2 = Aria2Engine(self.config)
```
In `Orchestrator.download_file`, before or within the attempt loop:
Check if `self.config.use_aria2 and self.aria2.is_available()`:
```python
use_aria2 = getattr(self.config, 'use_aria2', True) and self.aria2.is_available()
if use_aria2:
    try:
        logging.debug(f"[{meta.rj_id}] Downloading {track.title} using aria2c engine")
        def on_advance(chunk_len: int):
            prog.update_task(main_task, advance=chunk_len)
            prog.update_task(file_task, advance=chunk_len)
            self.stats.bytes_downloaded += chunk_len
            
        await self.aria2.download(
            url=track.url,
            dest_path=path,
            progress_callback=on_advance
        )
        # Proceed with post-processing (tagging, unpack, db update)
        if self.config.tag_audio and track.type == 'audio':
            await asyncio.to_thread(AudioProcessor.apply_tags, path, meta, cover)
        self._extract_and_flatten_archive(path)
        self.db.file_state_update(meta.rj_id, str(path), track.size, track.size, 'completed')
        self.stats.success += 1
        prog.remove_task(file_task)
        return
    except Exception as e:
        logging.warning(f"Aria2 download failed for {track.title}: {e}. Falling back to native downloader.")
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_aria2_engine.py -v`
Expected: PASS.

- [ ] **Step 5: Review & Stage**

Confirm fallback to native engine works if `aria2c` encounters network failure or is missing.

---

### Task 4: CLI Flags, Settings Menu & Changelog

**Files:**
- Modify: `main.py:194-245`
- Modify: `main/menus/main_menu.py:302-350`
- Modify: `CHANGELOG.md`
- Test: `tests/test_aria2_engine.py`

**Interfaces:**
- Consumes: `typer.Option`, `main.menus.main_menu`
- Produces: CLI `--aria2/--no-aria2` flag support, Settings menu display and toggle, updated changelog.

- [ ] **Step 1: Write CLI argument test in `tests/test_aria2_engine.py`**

```python
def test_cli_aria2_flags():
    from typer.testing import CliRunner
    from main import app
    runner = CliRunner()
    result = runner.invoke(app, ["download", "--help"])
    assert result.exit_code == 0
    assert "--aria2" in result.output
    assert "--no-aria2" in result.output
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_aria2_engine.py -k "cli" -v`
Expected: FAIL because `--aria2 / --no-aria2` option is not yet added to `main.py`.

- [ ] **Step 3: Update `main.py` and `main/menus/main_menu.py`**

In `main.py`:
```python
@app.command("download")
def download_cmd(
    rj_codes: List[str] = typer.Argument(None, help="Directly download specific work codes"),
    batch: Optional[Path] = typer.Option(None, "-b", "--batch", help="Path to a text file containing work codes"),
    all_auto: bool = typer.Option(False, "-a", "--all", help="Download all files automatically"),
    dry_run: bool = typer.Option(False, "--dry-run", help="Show what would be downloaded without actually downloading"),
    aria2: Optional[bool] = typer.Option(None, "--aria2/--no-aria2", help="Force enable or disable aria2 download acceleration"),
):
    """Download specific ASMR works or a batch from a file."""
    app_instance = get_mainframe(all_auto=all_auto, dry_run=dry_run)
    if aria2 is not None:
        app_instance.config.use_aria2 = aria2
    ...
```

In `main/menus/main_menu.py`:
Add Aria2 status to the settings display panel:
```python
aria2_status = "Enabled" if getattr(ctx.config, 'use_aria2', True) else "Disabled"
if not Aria2Engine.is_available():
    aria2_status += " (aria2c not installed - using native engine)"
```
Add confirm toggle in `Edit settings?`:
```python
if Confirm.ask(f"Toggle Aria2 Acceleration (currently: {getattr(ctx.config, 'use_aria2', True)})?"):
    ctx.config.use_aria2 = not getattr(ctx.config, 'use_aria2', True)
    ctx.config.save()
```

In `CHANGELOG.md`:
Add entries under `[Unreleased]` for Aria2 acceleration, automated engine selection, and `--aria2 / --no-aria2` CLI options.

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_aria2_engine.py -v`
Expected: PASS.
Run: `pytest tests`
Expected: PASS (all tests green).

- [ ] **Step 5: Full verification & review**

Run `python verify.py -w RJ01568205` and full regression tests to ensure end-to-end reliability.

