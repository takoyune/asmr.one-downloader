import pytest
from unittest.mock import MagicMock
from pathlib import Path
from main.library import LibraryManager

def test_check_quality_upgrades_finds_lossless_available(tmp_path):
    vault = MagicMock()
    work_folder = tmp_path / "RJ000001"
    work_folder.mkdir()
    # User only has MP3 locally
    (work_folder / "01.mp3").write_bytes(b"dummy mp3")
    
    vault.conn.execute.return_value.fetchall.return_value = [
        {"rj_id": "RJ000001", "local_path": str(work_folder), "title": "Test Work"}
    ]
    
    network = MagicMock()
    # Server has flac and wav available
    network.fetch_tracks_raw.return_value = [
        {"title": "01.mp3", "type": "audio", "size": 10000000},
        {"title": "01.flac", "type": "audio", "size": 40000000}
    ]
    
    mgr = LibraryManager(vault, network)
    upgrades = mgr.check_quality_upgrades()
    assert len(upgrades) == 1
    assert upgrades[0]["rj_id"] == "RJ000001"
    assert upgrades[0]["current_formats"] == ["mp3"]
    assert "flac" in upgrades[0]["available_lossless"]

def test_check_quality_upgrades_skips_when_already_lossless(tmp_path):
    vault = MagicMock()
    work_folder = tmp_path / "RJ000002"
    work_folder.mkdir()
    # User already has FLAC locally
    (work_folder / "01.flac").write_bytes(b"dummy flac")
    
    vault.conn.execute.return_value.fetchall.return_value = [
        {"rj_id": "RJ000002", "local_path": str(work_folder), "title": "Lossless Work"}
    ]
    
    network = MagicMock()
    mgr = LibraryManager(vault, network)
    upgrades = mgr.check_quality_upgrades()
    assert len(upgrades) == 0


def test_library_tools_loop_creates_kernel_when_ctx_kernel_is_none(tmp_path):
    from unittest.mock import patch
    from main.context import AppContext
    from main.config import ConfigManager, ConfigSchema
    from main.menus.library import library_tools_loop

    cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path)))
    vault = MagicMock()
    player = MagicMock()
    ctx = AppContext(config=cfg, db=vault, console=MagicMock(), player=player, kernel=None)

    captured = {}

    class FakeLibraryManager:
        def __init__(self, db, kernel):
            captured["kernel"] = kernel

    with patch("main.library.LibraryManager", FakeLibraryManager), \
         patch("main.menus.library.clear"), \
         patch("main.menus.library.draw_header"), \
         patch("main.menus.library.Prompt.ask", return_value="x"):
        library_tools_loop(ctx)

    assert captured.get("kernel") is not None


def test_network_kernel_fetch_work_info_multiple_sync_calls():
    from unittest.mock import AsyncMock, patch
    from main.config import ConfigManager
    from main.network import NetworkKernel

    cfg = ConfigManager()
    kernel = NetworkKernel(cfg)

    mock_resp = MagicMock()
    mock_resp.status = 200
    mock_resp.raise_for_status = MagicMock()
    mock_resp.json = AsyncMock(return_value={"title": "Test", "circle": {"name": "C"}, "vas": [], "tags": []})
    mock_resp.__aenter__ = AsyncMock(return_value=mock_resp)
    mock_resp.__aexit__ = AsyncMock(return_value=None)

    with patch("aiohttp.ClientSession.get", return_value=mock_resp):
        m1 = kernel.fetch_work_info("RJ010001")
        m2 = kernel.fetch_work_info("RJ010002")

    assert m1 is not None and m1.title == "Test"
    assert m2 is not None and m2.title == "Test"
    assert kernel.session is None or kernel.session.closed


def test_library_vault_thread_safety(tmp_path):
    import sqlite3
    from concurrent.futures import ThreadPoolExecutor
    from main.db import LibraryVault

    db_path = tmp_path / "concurrent.db"
    vault = LibraryVault.__new__(LibraryVault)
    vault.conn = sqlite3.connect(db_path, check_same_thread=False, timeout=30.0)
    vault.conn.row_factory = sqlite3.Row
    vault._summary_cache_time = 0.0
    vault._summary_cache = (0, 0)
    vault._init_schema()

    def worker(idx: int) -> None:
        rj = f"RJ{100000 + idx}"
        vault.work_add_or_update(rj, f"Title {idx}", "Circle", str(tmp_path / rj), 1024)
        vault.queue_add(rj, priority=idx)
        assert vault.get_work(rj) is not None
        vault.get_summary()
        if idx % 5 == 0:
            ok, msg = vault.repair_database()
            assert ok, msg

    try:
        with ThreadPoolExecutor(max_workers=6) as pool:
            list(pool.map(worker, range(20)))
        assert len(vault.queue_get_all()) == 20
    finally:
        vault.close()


