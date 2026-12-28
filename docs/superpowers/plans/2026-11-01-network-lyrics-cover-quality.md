# Network Failover, Synced Lyrics, Cover Art & Quality Upgrade Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement 4 high-value enhancements to the ASMR.ONE Downloader:
1. Dynamic mid-session mirror auto-failover in `NetworkKernel` for 100% resilient API calls.
2. High-resolution ANSI truecolor album cover renderer for terminal viewing.
3. Live real-time synced lyrics display (`.lrc` parsing) in the CLI media player.
4. Library quality upgrade scanner to detect when lossless (FLAC/WAV) versions are available on ASMR.ONE for existing MP3 works.

**Architecture:**
- `NetworkKernel.fetch` rotates to alternate mirrors upon 5xx/timeout errors and updates `config.mirror` on success.
- `main/ui/art.py` uses `Pillow` to resample covers into half-block `▀` 24-bit RGB ANSI cells.
- `CLIPlayer` parses companion `.lrc` timestamps and returns current/upcoming lyric lines matching `get_pos()`.
- `LibraryManager.check_quality_upgrades` inspects local audio file extensions versus remote ASMR.ONE tracks to flag works eligible for lossless upgrades.

**Tech Stack:** Python 3.10+, `aiohttp`, `Pillow`, `pygame-ce`, `rich`, `pytest`, `pytest-asyncio`.

---

### Task 1: Dynamic Mid-Session Mirror Auto-Failover

**Files:**
- Modify: `main/network.py:83-115`
- Test: `tests/test_retry_backoff.py`

**Interfaces:**
- Consumes: `HOSTNAME_MIRRORS`, `self.config.mirror`
- Produces: `NetworkKernel.fetch` rotating mirrors on 5xx or `ClientError`/`TimeoutError`

- [ ] **Step 1: Write failing test in `tests/test_retry_backoff.py`**

```python
@pytest.mark.asyncio
async def test_network_kernel_dynamic_mirror_failover():
    config = ConfigManager()
    config.mirror = "https://api.broken-mirror.com"
    kernel = NetworkKernel(config)
    kernel.boot = AsyncMock()

    mock_session = MagicMock()
    kernel.session = mock_session

    resp_502 = MagicMock()
    resp_502.status = 502
    resp_502.__aenter__ = AsyncMock(return_value=resp_502)
    resp_502.__aexit__ = AsyncMock(return_value=None)

    resp_200 = MagicMock()
    resp_200.status = 200
    resp_200.raise_for_status = MagicMock()
    resp_200.json = AsyncMock(return_value={"status": "recovered"})
    resp_200.__aenter__ = AsyncMock(return_value=resp_200)
    resp_200.__aexit__ = AsyncMock(return_value=None)

    # First mirror fails with 502, second mirror succeeds with 200
    mock_session.get.side_effect = [resp_502, resp_200]

    with patch("asyncio.sleep", new_callable=AsyncMock):
        data = await kernel.fetch("/api/health")
        assert data == {"status": "recovered"}
        # Mirror was dynamically updated to working one
        assert config.mirror != "https://api.broken-mirror.com"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_retry_backoff.py -k "failover" -v`
Expected: FAIL.

- [ ] **Step 3: Implement dynamic failover in `main/network.py`**

Update `NetworkKernel.fetch` to iterate through mirror candidates:
```python
        mirrors = [self.config.mirror] + [m for m in HOSTNAME_MIRRORS if m != self.config.mirror]
        for mirror in mirrors:
            url = f"{mirror}{endpoint}"
            # try request...
            # if 200:
            if mirror != self.config.mirror:
                logging.warning(f"Switched active mirror to {mirror}")
                self.config.mirror = mirror
            return data
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_retry_backoff.py -v`
Expected: PASS.

---

### Task 2: ANSI Truecolor Cover Art Terminal Renderer

**Files:**
- Create: `main/ui/art.py`
- Modify: `main.py:340-370` (integrate into `list` command)
- Test: `tests/test_cover_art.py`

**Interfaces:**
- Produces: `render_cover_art(path: Path, max_width: int = 36, max_height: int = 18) -> str`

- [ ] **Step 1: Write failing test in `tests/test_cover_art.py`**

```python
import pytest
from pathlib import Path
from PIL import Image
from main.ui.art import render_cover_art

def test_render_cover_art(tmp_path):
    img_path = tmp_path / "test.jpg"
    img = Image.new("RGB", (100, 100), color=(255, 0, 0))
    img.save(img_path)
    
    art = render_cover_art(img_path, max_width=20, max_height=10)
    assert art != ""
    assert "\033[" in art  # Contains ANSI escape codes
    assert "▀" in art      # Half-block character

def test_render_cover_art_missing_file():
    art = render_cover_art(Path("non_existent.jpg"))
    assert art == ""
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_cover_art.py -v`
Expected: FAIL with ModuleNotFoundError.

- [ ] **Step 3: Implement `main/ui/art.py`**

Create `main/ui/art.py` using Pillow half-block rendering (`▀` \u2580) with 24-bit ANSI foreground (`\033[38;2;r;g;bm`) and background (`\033[48;2;r;g;bm`).

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_cover_art.py -v`
Expected: PASS.

---

### Task 3: Live Terminal Synced Lyrics in CLI Player

**Files:**
- Modify: `main/player.py:20-60`
- Modify: `main/menus/player.py:20-50`
- Test: `tests/test_lyrics.py`

**Interfaces:**
- Produces: `CLIPlayer.load_lyrics(track_path: Path)`, `CLIPlayer.get_current_lyrics() -> Tuple[Optional[str], Optional[str]]`

- [ ] **Step 1: Write failing test in `tests/test_lyrics.py`**

```python
import pytest
from pathlib import Path
from main.player import CLIPlayer

def test_lrc_parsing_and_timing(tmp_path):
    lrc_content = """[00:00.00]First line
[00:02.50]Second line
[00:05.00]Third line"""
    lrc_file = tmp_path / "track.lrc"
    lrc_file.write_text(lrc_content, encoding="utf-8")
    
    player = CLIPlayer()
    player.load_lyrics_file(lrc_file)
    assert len(player.lyrics) == 3
    
    curr, next_l = player.get_lyrics_at_ms(1000)
    assert curr == "First line"
    assert next_l == "Second line"
    
    curr, next_l = player.get_lyrics_at_ms(3000)
    assert curr == "Second line"
    assert next_l == "Third line"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_lyrics.py -v`
Expected: FAIL with AttributeError.

- [ ] **Step 3: Implement lyrics parser and timing in `main/player.py` and display in `main/menus/player.py`**

Add `load_lyrics_file`, companion `.lrc` auto-search, and `get_lyrics_at_ms(ms)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_lyrics.py -v`
Expected: PASS.

---

### Task 4: Library Quality Upgrade Scanner

**Files:**
- Modify: `main/library.py:100-180`
- Modify: `main/menus/library.py:10-70`
- Test: `tests/test_library.py`

**Interfaces:**
- Produces: `LibraryManager.check_quality_upgrades(...) -> List[Dict[str, Any]]`

- [ ] **Step 1: Write failing test in `tests/test_library.py`**

```python
import pytest
from unittest.mock import MagicMock
from pathlib import Path
from main.library import LibraryManager

def test_check_quality_upgrades(tmp_path):
    vault = MagicMock()
    # Mock work that only has mp3 locally
    work_folder = tmp_path / "RJ000001"
    work_folder.mkdir()
    (work_folder / "audio.mp3").write_bytes(b"dummy mp3")
    
    vault.conn.execute.return_value.fetchall.return_value = [
        {"rj_id": "RJ000001", "local_path": str(work_folder), "title": "Test Work"}
    ]
    
    network = MagicMock()
    # Server has flac available
    network.fetch_tracks_sync.return_value = [
        {"title": "audio.flac", "type": "audio", "size": 50000000}
    ]
    
    mgr = LibraryManager(vault, network)
    upgrades = mgr.check_quality_upgrades()
    assert len(upgrades) == 1
    assert upgrades[0]["rj_id"] == "RJ000001"
    assert upgrades[0]["available_format"] == "flac"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/test_library.py -k "quality" -v`
Expected: FAIL with AttributeError.

- [ ] **Step 3: Implement `check_quality_upgrades` in `main/library.py` and add menu option in `main/menus/library.py`**

Implement scan and interactive table presentation.

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/test_library.py -v`
Expected: PASS.

