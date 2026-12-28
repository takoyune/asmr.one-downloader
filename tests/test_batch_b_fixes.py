import asyncio
import json
import sqlite3
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

pytest.importorskip("server.main_server")

from fastapi.testclient import TestClient
from pydantic import ValidationError

import main.config as config_mod
from main.config import ConfigManager, ConfigSchema
from main.db import LibraryVault
from main.library import LibraryManager
from main.models import TrackItem, WorkMetadata
from main.orchestrator import Orchestrator
from server.deps import get_config, get_db, get_kernel
from server.errors import ForbiddenError
from server.main_server import app
from server.routes.media import _MAX_LYRICS_BYTES, _is_public_mirror_host, _validate_allowed_stream_url
from server.schemas import TranscodeRunRequest


def _create_memory_vault() -> LibraryVault:
    vault = LibraryVault.__new__(LibraryVault)
    vault.conn = sqlite3.connect(":memory:", check_same_thread=False)
    vault.conn.row_factory = sqlite3.Row
    vault._summary_cache_time = 0.0
    vault._summary_cache = (0, 0)
    vault._init_schema()
    return vault


def _make_meta(rj_id: str, title: str = "Sample") -> WorkMetadata:
    return WorkMetadata(
        rj_id=rj_id,
        title=title,
        circle="CircleA",
        cv=["VA1"],
        tags=["Tag1", "Tag2"],
        price=100,
        dl_count=10,
        source_url="",
        rating=4.5,
        release_date="2026-01-01",
        cover_url="",
    )


def test_config_load_preserves_corrupt_and_invalid_files(tmp_path: Path, monkeypatch):
    cfg_path = tmp_path / "config.json"
    monkeypatch.setattr(config_mod, "CONFIG_FILE", cfg_path)

    corrupt_text = "{not valid json!!!"
    cfg_path.write_text(corrupt_text, encoding="utf-8")
    loaded = ConfigManager.load()
    assert loaded.max_concurrent == 3
    assert cfg_path.read_text(encoding="utf-8") == corrupt_text

    invalid_schema_text = json.dumps({"max_concurrent": 999, "output_dir": "CustomOut"})
    cfg_path.write_text(invalid_schema_text, encoding="utf-8")
    loaded_invalid = ConfigManager.load()
    assert loaded_invalid.max_concurrent == 3
    assert cfg_path.read_text(encoding="utf-8") == invalid_schema_text


def test_transcode_run_request_validation():
    req = TranscodeRunRequest(path_or_code="RJ012345", target_format="OPUS", bitrate="192K")
    assert req.target_format == "opus"
    assert req.bitrate == "192K"

    req_num = TranscodeRunRequest(path_or_code="RJ012345", target_format="flac", bitrate="320")
    assert req_num.target_format == "flac"

    with pytest.raises(ValidationError):
        TranscodeRunRequest(path_or_code="RJ012345", target_format="exe")

    with pytest.raises(ValidationError):
        TranscodeRunRequest(path_or_code="RJ012345", bitrate="320k;rm -rf /")

    with pytest.raises(ValidationError):
        TranscodeRunRequest(path_or_code="RJ012345", bitrate="bad")


def test_language_folder_rank_avoids_substring_false_positives(tmp_path: Path):
    cfg = ConfigManager(
        ConfigSchema(
            output_dir=str(tmp_path),
            audio_language_priority=["en-us", "zh-cn", "ja-jp"],
        )
    )
    orch = Orchestrator(MagicMock(), cfg, MagicMock())

    # "Open" contains "en" and "Scene" contains "sc" & "en" — neither should match as language folders
    assert orch._language_folder_rank("Open") == 0
    assert orch._language_folder_rank("Scene 01") == 0
    assert orch._language_folder_rank("Script") == 0
    assert orch._language_folder_rank("Patch") == 0

    # Delimited ASCII tokens and CJK tokens should rank according to priority
    assert orch._language_folder_rank("[EN] Voice") < 0
    assert orch._language_folder_rank("Audio_EN") < 0
    assert orch._language_folder_rank("简体中文") > orch._language_folder_rank("[EN] Voice")
    assert orch._language_folder_rank("日本語音声") > orch._language_folder_rank("简体中文")


def test_db_id_variants_and_helpers(tmp_path: Path):
    vault = _create_memory_vault()
    try:
        vault.register(_make_meta("RJ012345"), 1024, tmp_path / "RJ012345")
        vault.favorite_add("012345")
        assert vault.is_favorite("RJ012345") is True
        assert vault.is_favorite("012345") is True
        assert "RJ012345" in vault.list_all_favorite_ids()
        assert "012345" in vault.list_all_favorite_ids()

        favs = vault.favorite_list()
        assert len(favs) == 1
        assert favs[0]["title"] == "Sample"

        vault.favorite_remove("RJ012345")
        assert vault.is_favorite("012345") is False

        vault.play_history_upsert("012345", title="Track")
        assert vault.play_history_get_work("RJ012345") is not None
        vault.play_history_remove("RJ012345")
        assert vault.play_history_get_work("012345") is None

        assert vault.list_tag_strings() == ["Tag1,Tag2"]
        assert vault.list_cv_strings() == ["VA1"]
        stats = vault.library_file_stats()
        assert stats["favorites_count"] == 0
        assert stats["top_circles"][0]["name"] == "CircleA"

        vault.queue_add("RJ099999")
        assert "099999" in vault.list_queue_ids()
        assert "RJ099999" in vault.list_queue_ids()
    finally:
        vault.close()


def test_library_audit_flags_zero_byte_audio(tmp_path: Path):
    vault = _create_memory_vault()
    try:
        work_dir = tmp_path / "RJ000111"
        work_dir.mkdir()
        (work_dir / "01.mp3").write_bytes(b"")
        vault.register(_make_meta("RJ000111"), 0, work_dir)

        mgr = LibraryManager(vault, None)
        report = mgr.audit_health()
        assert len(report["corrupted"]) == 1
        assert report["corrupted"][0]["rj_id"] == "RJ000111"
    finally:
        vault.close()


def test_mirror_ssrf_rejection_and_settings_rollback(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(config_mod, "CONFIG_FILE", tmp_path / "config.json")
    cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path)))
    app.dependency_overrides[get_config] = lambda: cfg
    try:
        client = TestClient(app)
        for bad_mirror in [
            "http://127.0.0.1:8080",
            "http://localhost:8000",
            "http://[::1]:8000",
            "http://169.254.169.254",
            "http://192.168.1.10",
            "http://10.0.0.5",
        ]:
            assert _is_public_mirror_host(bad_mirror) is False
            resp = client.post("/api/settings", json={"mirror": bad_mirror})
            assert resp.status_code == 422

        # Mutated private mirror cannot bypass _validate_allowed_stream_url
        cfg.mirror = "http://127.0.0.1:9999"
        with pytest.raises(ForbiddenError):
            _validate_allowed_stream_url("http://127.0.0.1:9999/secret.mp3", cfg)

        # Config rollback on OSError during save
        cfg.mirror = "https://api.asmr-200.com"
        prev_concurrent = cfg.max_concurrent
        with patch.object(cfg, "save", side_effect=OSError("disk full")):
            fail_resp = client.post("/api/settings", json={"max_concurrent": 9})
            assert fail_resp.status_code == 500
        assert cfg.max_concurrent == prev_concurrent
    finally:
        app.dependency_overrides.clear()


def test_host_header_dns_rebinding_guard():
    client = TestClient(app)
    bad_host = client.get("/api/system/info", headers={"Host": "evil.attacker.com:8000"})
    assert bad_host.status_code == 403
    assert bad_host.json()["error"]["code"] == "forbidden"

    for good_host in ["localhost:8000", "127.0.0.1:8000", "[::1]:8000", "testserver"]:
        ok = client.get("/api/system/info", headers={"Host": good_host})
        assert ok.status_code == 200


def test_online_lyrics_redirect_ssrf_and_size_cap():
    cfg = ConfigManager()
    fake_kernel = MagicMock()

    # 1. Redirect to evil/loopback host rejected with 403
    async def redirect_stream(url, headers=None, allow_redirects=True):
        resp = MagicMock()
        resp.status = 302
        resp.headers = {"Location": "http://127.0.0.1:8000/internal.lrc"}
        resp.close = MagicMock()
        return resp

    fake_kernel.stream = redirect_stream
    app.dependency_overrides[get_config] = lambda: cfg
    app.dependency_overrides[get_kernel] = lambda: fake_kernel
    try:
        client = TestClient(app)
        ssrf_resp = client.get(
            "/api/media/online-lyrics",
            params={"url": "https://api.asmr-200.com/dl/01.lrc"},
        )
        assert ssrf_resp.status_code == 403

        # 2. Empty redirect Location rejected with 400 cleanly on proxy
        async def empty_redirect_stream(url, headers=None, allow_redirects=True):
            resp = MagicMock()
            resp.status = 302
            resp.headers = {}
            resp.close = MagicMock()
            return resp

        fake_kernel.stream = empty_redirect_stream
        empty_loc_resp = client.get(
            "/api/media/proxy",
            params={"url": "https://api.asmr-200.com/stream/01.wav"},
        )
        assert empty_loc_resp.status_code == 400

        # 3. XML Content-Type downgraded to attachment
        async def xml_stream(url, headers=None, allow_redirects=True):
            resp = MagicMock()
            resp.status = 200
            resp.headers = {"Content-Type": "text/xml"}
            resp.close = MagicMock()

            async def _iter(_size):
                yield b"<svg/>"

            resp.content.iter_chunked = _iter
            return resp

        fake_kernel.stream = xml_stream
        xml_resp = client.get(
            "/api/media/proxy",
            params={"url": "https://api.asmr-200.com/stream/01.dat"},
        )
        assert xml_resp.status_code == 200
        assert xml_resp.headers.get("content-type", "").startswith("application/octet-stream")
        assert "attachment" in (xml_resp.headers.get("content-disposition") or "")

        # 4. Chunked lyrics size cap stops before reading unbounded payload
        chunks_yielded = 0

        async def huge_lyrics_stream(url, headers=None, allow_redirects=True):
            resp = MagicMock()
            resp.status = 200
            resp.headers = {"Content-Type": "text/plain"}
            resp.close = MagicMock()
            resp.read = AsyncMock(side_effect=AssertionError("unbounded read() should not be called"))

            async def _iter(_size):
                nonlocal chunks_yielded
                line = b"[00:01.00]Line\n"
                chunk = line * 4096
                for _ in range(100):
                    chunks_yielded += 1
                    yield chunk

            resp.content.iter_chunked = _iter
            return resp

        fake_kernel.stream = huge_lyrics_stream
        cap_resp = client.get(
            "/api/media/online-lyrics",
            params={"url": "https://api.asmr-200.com/dl/huge.lrc"},
        )
        assert cap_resp.status_code == 200
        assert len(cap_resp.json()["text"].encode("utf-8")) <= _MAX_LYRICS_BYTES
        assert chunks_yielded < 100
    finally:
        app.dependency_overrides.clear()


def test_queue_active_conflict_and_cache_cleanup(tmp_path: Path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    vault = _create_memory_vault()
    app.dependency_overrides[get_db] = lambda: vault
    try:
        client = TestClient(app)
        vault.queue_add("RJ012345")
        vault.queue_update_status("RJ012345", "active")

        del_active = client.delete("/api/queue/RJ012345")
        assert del_active.status_code == 409

        retry_active = client.post("/api/queue/RJ012345/retry")
        assert retry_active.status_code == 409

        # Both prefixed and stripped .cache files are removed on delete / clean_cache preserves queued
        cache_dir = tmp_path / ".cache"
        cache_dir.mkdir(exist_ok=True)
        (cache_dir / "RJ012345.json").write_text("[]", encoding="utf-8")
        (cache_dir / "012345.json").write_text("[]", encoding="utf-8")
        (cache_dir / "stale.tmp").write_text("x", encoding="utf-8")

        clean_resp = client.post("/api/system/cache/clean")
        assert clean_resp.status_code == 200
        assert (cache_dir / "RJ012345.json").exists()
        assert (cache_dir / "012345.json").exists()
        assert not (cache_dir / "stale.tmp").exists()

        vault.queue_update_status("RJ012345", "pending")
        del_ok = client.delete("/api/queue/RJ012345")
        assert del_ok.status_code == 200
        assert not (cache_dir / "RJ012345.json").exists()
        assert not (cache_dir / "012345.json").exists()
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_auto_import_loopback_guard(tmp_path: Path):
    remote_client = TestClient(app, client=("192.168.1.50", 50000))
    resp = remote_client.post("/api/tools/auto-import", json={"directory": str(tmp_path)})
    assert resp.status_code == 403
    assert resp.json()["error"]["code"] == "forbidden"


@pytest.mark.asyncio
async def test_orchestrator_fail_fast_404_and_segmented_cancel_rollback(tmp_path: Path):
    cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path), use_aria2=False, segmented_download_threshold_mb=5, segmented_download_chunks=2))
    db = MagicMock(spec=LibraryVault)
    db.file_state_get.return_value = None
    kernel = MagicMock()

    # 1. Permanent HTTP 404 fails fast on first attempt (called once, not 20 times)
    call_count = 0

    class Resp404:
        status = 404
        async def __aenter__(self):
            return self
        async def __aexit__(self, *args):
            pass

    async def stream_404(url, headers=None):
        nonlocal call_count
        call_count += 1
        return Resp404()

    kernel.stream = stream_404
    orch = Orchestrator(kernel, cfg, db)
    track = TrackItem(
        id="t1",
        title="missing.mp3",
        type="audio",
        url="https://api.asmr-200.com/missing.mp3",
        size=1024,
        save_path=tmp_path / "missing.mp3",
    )
    prog = MagicMock()
    prog.add_task.return_value = "ft1"
    await orch.download_file(track, _make_meta("RJ012345"), prog, "main", tmp_path / "c.jpg")
    assert call_count == 1
    assert orch.stats.failed == 1

    # 2. Segmented cancellation rolls back bytes_downloaded
    class CancelStream:
        status = 206

        class Content:
            @staticmethod
            async def iter_chunked(_size):
                yield b"a" * 100
                await asyncio.sleep(5)

        content = Content()

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

    async def stream_cancel(url, headers=None):
        return CancelStream()

    kernel.stream = stream_cancel
    orch2 = Orchestrator(kernel, cfg, db)
    big_track = TrackItem(
        id="t2",
        title="big.flac",
        type="audio",
        url="https://api.asmr-200.com/big.flac",
        size=10 * 1024 * 1024,
        save_path=tmp_path / "big.flac",
    )
    task = asyncio.create_task(
        orch2._download_segmented(big_track, _make_meta("RJ012345"), prog, "main", "ft2", tmp_path / "big.flac.tmp")
    )
    await asyncio.sleep(0.05)
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task
    assert orch2.stats.bytes_downloaded == 0
