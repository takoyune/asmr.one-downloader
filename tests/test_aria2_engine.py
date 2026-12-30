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
    dest_file = Path("Downloads/RJ012345/sample.flac")
    cmd = engine.build_command(
        url="https://raw.kiko-play-niptan.one/media/sample.flac",
        dest_path=dest_file,
        headers={"User-Agent": "TestUA"}
    )
    cmd_str = " ".join(cmd)
    assert "-x8" in cmd or "-x 8" in cmd_str
    assert "-s8" in cmd or "-s 8" in cmd_str
    assert "-k2M" in cmd or "-k 2M" in cmd_str
    assert any("Referer: https://asmr.one/" in arg for arg in cmd)
    assert any("Origin: https://asmr.one" in arg for arg in cmd)
    assert any("User-Agent: TestUA" in arg for arg in cmd)
    assert str(dest_file.parent) in cmd_str
    assert dest_file.name in cmd_str

@pytest.mark.asyncio
async def test_aria2_download_success(tmp_path):
    cfg = ConfigManager()
    engine = Aria2Engine(cfg)
    dest_path = tmp_path / "test.mp3"
    
    mock_proc = AsyncMock()
    mock_proc.communicate.return_value = (b"", b"")
    mock_proc.returncode = 0
    mock_proc.stdout = None
    
    with patch("shutil.which", return_value="C:\\path\\aria2c.exe"), \
         patch("asyncio.create_subprocess_exec", return_value=mock_proc):
        # Create dummy file to simulate aria2 writing output
        dest_path.write_bytes(b"dummy data")
        success = await engine.download(
            url="https://example.com/audio.mp3",
            dest_path=dest_path
        )
        assert success is True

@pytest.mark.asyncio
async def test_aria2_download_failure(tmp_path):
    cfg = ConfigManager()
    engine = Aria2Engine(cfg)
    dest_path = tmp_path / "fail.mp3"
    
    mock_proc = AsyncMock()
    mock_proc.communicate.return_value = (b"", b"error: connection failed")
    mock_proc.returncode = 1
    mock_proc.stdout = None
    
    with patch("shutil.which", return_value="C:\\path\\aria2c.exe"), \
         patch("asyncio.create_subprocess_exec", return_value=mock_proc):
        with pytest.raises(RuntimeError, match="aria2c failed"):
            await engine.download(
                url="https://example.com/audio.mp3",
                dest_path=dest_path
            )

@pytest.mark.asyncio
async def test_orchestrator_delegates_to_aria2(tmp_path):
    from main.orchestrator import Orchestrator
    from main.app import TrackItem, WorkMetadata
    from main.db import LibraryVault

    cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path), use_aria2=True))
    db = MagicMock(spec=LibraryVault)
    db.file_state_get.return_value = None
    kernel = MagicMock()
    
    orc = Orchestrator(kernel, cfg, db)
    
    target_file = tmp_path / "RJ010101" / "test_track.mp3"
    track = TrackItem(
        id="track_1",
        title="test_track.mp3",
        type="audio",
        url="https://example.com/test_track.mp3",
        size=1024,
        save_path=target_file
    )
    meta = WorkMetadata(
        rj_id="RJ010101",
        title="Sample Work",
        circle="Circle",
        cv=["CV"],
        tags=["Tag"],
        price=1000,
        dl_count=10,
        source_url="",
        rating=4.5,
        release_date="2026-01-01",
        cover_url=""
    )
    prog = MagicMock()
    prog.add_task.return_value = "file_task_1"
    
    with patch("main.aria2_engine.Aria2Engine.is_available", return_value=True), \
         patch("main.aria2_engine.Aria2Engine.download", new_callable=AsyncMock) as mock_dl:
        def create_file(*args, **kwargs):
            target_file.parent.mkdir(parents=True, exist_ok=True)
            target_file.write_bytes(b"x" * 1024)
            return True
        mock_dl.side_effect = create_file
        
        await orc.download_file(track, meta, prog, "main_task", tmp_path / "cover.jpg")
        
        mock_dl.assert_called_once()
        db.file_state_update.assert_called_with("RJ010101", str(target_file), 1024, 1024, 'completed')

@pytest.mark.asyncio
async def test_orchestrator_aria2_fallback_to_native(tmp_path):
    from main.orchestrator import Orchestrator
    from main.app import TrackItem, WorkMetadata
    from main.db import LibraryVault

    cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path), use_aria2=True))
    db = MagicMock(spec=LibraryVault)
    db.file_state_get.return_value = None
    
    # Mock kernel.stream
    kernel = MagicMock()
    mock_resp = AsyncMock()
    mock_resp.status = 200
    
    async def async_iter_chunks(chunk_size):
        yield b"x" * 512
        yield b"x" * 512
    mock_resp.content.iter_chunked = async_iter_chunks
    
    # Configure kernel.stream as async context manager returning mock_resp
    class StreamContext:
        async def __aenter__(self):
            return mock_resp
        async def __aexit__(self, *args):
            pass
            
    kernel.stream = AsyncMock(return_value=StreamContext())
    
    orc = Orchestrator(kernel, cfg, db)
    
    target_file = tmp_path / "RJ010101" / "fallback_track.mp3"
    track = TrackItem(
        id="track_2",
        title="fallback_track.mp3",
        type="audio",
        url="https://example.com/fallback_track.mp3",
        size=1024,
        save_path=target_file
    )
    meta = WorkMetadata(
        rj_id="RJ010101",
        title="Sample Work",
        circle="Circle",
        cv=["CV"],
        tags=["Tag"],
        price=1000,
        dl_count=10,
        source_url="",
        rating=4.5,
        release_date="2026-01-01",
        cover_url=""
    )
    prog = MagicMock()
    prog.add_task.return_value = "file_task_2"
    
    with patch("main.aria2_engine.Aria2Engine.is_available", return_value=True), \
         patch("main.aria2_engine.Aria2Engine.download", side_effect=RuntimeError("aria2 network glitch")):
        
        await orc.download_file(track, meta, prog, "main_task", tmp_path / "cover.jpg")
        
        # Verify fallback to native stream was executed and file completed
        kernel.stream.assert_called_once()
        db.file_state_update.assert_called_with("RJ010101", str(target_file), 1024, 1024, 'completed')

def test_cli_aria2_flags():
    import importlib.util
    import re
    from typer.testing import CliRunner
    
    root_main = Path(__file__).resolve().parent.parent / "main.py"
    spec = importlib.util.spec_from_file_location("root_main", root_main)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    app = mod.app

    runner = CliRunner()
    result = runner.invoke(app, ["download", "--help"], env={"NO_COLOR": "1", "TERM": "dumb"})
    assert result.exit_code == 0
    clean_output = re.sub(r"\x1b\[[0-9;]*[A-Za-z]", "", result.output)
    assert "--aria2" in clean_output
    assert "--no-aria2" in clean_output


def test_aria2_build_command_bandwidth_limit():
    cfg = ConfigManager(ConfigSchema(bandwidth_limit_mbps=2.5))
    engine = Aria2Engine(cfg)
    cmd = engine.build_command(
        url="https://example.com/audio.mp3",
        dest_path=Path("Downloads/RJ012345/audio.mp3"),
    )
    assert any(arg.startswith("--max-download-limit=") for arg in cmd)

    cfg_unlimited = ConfigManager(ConfigSchema(bandwidth_limit_mbps=0.0))
    engine_unlimited = Aria2Engine(cfg_unlimited)
    cmd_unlimited = engine_unlimited.build_command(
        url="https://example.com/audio.mp3",
        dest_path=Path("Downloads/RJ012345/audio.mp3"),
    )
    assert not any(arg.startswith("--max-download-limit=") for arg in cmd_unlimited)


@pytest.mark.asyncio
async def test_orchestrator_aria2_429_cooldown_and_single_stream_recovery(tmp_path):
    from main.orchestrator import Orchestrator
    from main.app import TrackItem, WorkMetadata
    from main.db import LibraryVault

    cfg = ConfigManager(
        ConfigSchema(
            output_dir=str(tmp_path),
            use_aria2=True,
            max_concurrent=4,
            aria2_connections=16,
            aria2_split=16,
            segmented_download_threshold_mb=5,
        )
    )
    db = MagicMock(spec=LibraryVault)
    db.file_state_get.return_value = None

    # Mock kernel.stream: first returns HTTP 429 with Retry-After, then HTTP 200 full body
    kernel = MagicMock()
    resp_429 = AsyncMock()
    resp_429.status = 429
    resp_429.headers = {"Retry-After": "3"}

    payload_bytes = b"z" * (6 * 1024 * 1024)
    resp_200 = AsyncMock()
    resp_200.status = 200
    resp_200.headers = {}

    async def async_iter_chunks(chunk_size):
        yield payload_bytes

    resp_200.content.iter_chunked = async_iter_chunks

    class StreamContext:
        def __init__(self, resp):
            self.resp = resp

        async def __aenter__(self):
            return self.resp

        async def __aexit__(self, *args):
            pass

    responses = [StreamContext(resp_429), StreamContext(resp_200)]
    kernel.stream = AsyncMock(side_effect=lambda *args, **kwargs: responses.pop(0))

    orc = Orchestrator(kernel, cfg, db)
    target_file = tmp_path / "RJ01603537" / "large.wav"
    track = TrackItem(
        id="track_429",
        title="large.wav",
        type="file",
        url="https://large.kiko-play-niptan.one/large.wav",
        size=len(payload_bytes),
        save_path=target_file,
    )
    meta = WorkMetadata(
        rj_id="RJ01603537",
        title="Work",
        circle="Circle",
        cv=[],
        tags=[],
        price=0,
        dl_count=0,
        source_url="",
        rating=0.0,
        release_date="2026-01-01",
        cover_url="",
    )
    prog = MagicMock()
    prog.add_task.return_value = "file_task_429"

    seen_conns = []

    async def fake_aria2_download(*args, **kwargs):
        seen_conns.append((kwargs.get("connections"), kwargs.get("split")))
        raise RuntimeError("aria2c failed with code 22: status=429")

    with patch("main.aria2_engine.Aria2Engine.is_available", return_value=True), \
         patch("main.aria2_engine.Aria2Engine.download", side_effect=fake_aria2_download), \
         patch("asyncio.sleep", new_callable=AsyncMock) as mock_sleep:
        await orc.download_file(track, meta, prog, "main_task", tmp_path / "cover.jpg")

        # Connections scaled for max_concurrent=4 (16 // 4 = 4) and cooldown set after code 22
        assert seen_conns == [(4, 4)]
        assert orc._aria2_cooldown_until > 0
        # Cooldown forced single-stream fallback (2 requests, not 4 parallel segmented workers)
        assert kernel.stream.call_count == 2
        mock_sleep.assert_awaited()
        assert target_file.exists() and target_file.stat().st_size == len(payload_bytes)
        db.file_state_update.assert_called_with(
            "RJ01603537", str(target_file), len(payload_bytes), len(payload_bytes), "completed"
        )



