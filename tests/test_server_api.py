import asyncio
import importlib.util
import json
import sqlite3
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

pytest.importorskip("server.main_server")

from fastapi import FastAPI
from fastapi.testclient import TestClient
from typer.testing import CliRunner

import main.config as config_mod
import main.constants as constants_mod
from main.config import ConfigManager, ConfigSchema
from main.db import LibraryVault
from main.models import WorkMetadata
from server.deps import (
    active_tool_tasks,
    get_config,
    get_db,
    get_kernel,
    get_ws_hub,
    queue_pause_event,
)
from server.errors import (
    AppAPIError,
    BadRequestError,
    ForbiddenError,
    NotFoundError,
    register_exception_handlers,
)
from server.main_server import app, parse_rj_id
from server.schemas import serialize_config
from server.ws_hub import WebSocketHub, WebSocketProgressReporter, ws_hub


def _load_cli_main():
    main_path = Path(__file__).resolve().parent.parent / "main.py"
    spec = importlib.util.spec_from_file_location("asmr_cli_main", main_path)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_cli_web_command_exists():
    import re
    mod = _load_cli_main()
    runner = CliRunner()
    result = runner.invoke(mod.app, ["web", "--help"], env={"NO_COLOR": "1", "TERM": "dumb"})
    assert result.exit_code == 0
    clean_output = re.sub(r"\x1b\[[0-9;]*[A-Za-z]", "", result.output)
    assert "--port" in clean_output
    assert "--host" in clean_output
    assert "--no-open" in clean_output


def test_cli_web_command_invokes_uvicorn(monkeypatch):
    mod = _load_cli_main()
    called = {}

    def fake_run(target, host, port, log_level):
        called["target"] = target
        called["host"] = host
        called["port"] = port
        called["log_level"] = log_level

    import uvicorn

    monkeypatch.setattr(uvicorn, "run", fake_run)
    runner = CliRunner()
    result = runner.invoke(mod.app, ["web", "--host", "0.0.0.0", "--port", "9090", "--no-open"])
    assert result.exit_code == 0
    assert called == {
        "target": "server.main_server:app",
        "host": "0.0.0.0",
        "port": 9090,
        "log_level": "info",
    }


def test_cli_web_command_positional_port_and_validation(monkeypatch):
    mod = _load_cli_main()
    called = []

    def fake_run(target, host, port, log_level):
        called.append((target, host, port, log_level))

    import uvicorn

    monkeypatch.setattr(uvicorn, "run", fake_run)
    runner = CliRunner()

    res_pos = runner.invoke(mod.app, ["web", "8750", "--no-open"])
    assert res_pos.exit_code == 0
    assert called[-1] == ("server.main_server:app", "127.0.0.1", 8750, "info")

    res_default = runner.invoke(mod.app, ["web", "--no-open"])
    assert res_default.exit_code == 0
    assert called[-1] == ("server.main_server:app", "127.0.0.1", 8000, "info")

    res_invalid = runner.invoke(mod.app, ["web", "70000", "--no-open"])
    assert res_invalid.exit_code != 0


def test_error_envelope_and_settings_serialization(tmp_path):
    test_cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path)))
    app.dependency_overrides[get_config] = lambda: test_cfg
    try:
        client = TestClient(app)

        resp = client.get("/api/settings")
        assert resp.status_code == 200
        data = resp.json()
        assert data["output_dir"] == str(tmp_path)
        assert "use_aria2" in data
        assert set(ConfigSchema.model_fields.keys()).issubset(set(data.keys()))

        err_resp = client.get("/api/works/NOT_A_CODE")
        assert err_resp.status_code == 400
        body = err_resp.json()
        assert body["error"]["code"] == "bad_request"
        assert "message" in body["error"]
    finally:
        app.dependency_overrides.clear()


def test_post_settings_updates_and_validates(tmp_path, monkeypatch):
    monkeypatch.setattr(config_mod, "CONFIG_FILE", tmp_path / "config.json")
    test_cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path)))
    app.dependency_overrides[get_config] = lambda: test_cfg
    try:
        client = TestClient(app)
        new_dir = str(tmp_path / "out")

        resp = client.post(
            "/api/settings",
            json={"output_dir": new_dir, "use_aria2": False, "aria2_connections": 8},
        )
        assert resp.status_code == 200
        payload = resp.json()
        assert payload["output_dir"] == new_dir
        assert payload["use_aria2"] is False
        assert payload["aria2_connections"] == 8
        assert isinstance(test_cfg.output_dir, Path)
        assert (tmp_path / "config.json").exists()

        bad = client.post("/api/settings", json={"aria2_connections": 999})
        assert bad.status_code == 422
        assert bad.json()["error"]["code"] == "validation_error"
    finally:
        app.dependency_overrides.clear()


def test_error_handlers_all_envelopes():
    mini_app = FastAPI()
    register_exception_handlers(mini_app)

    @mini_app.get("/not-found")
    def _nf():
        raise NotFoundError("Missing item", details={"id": 1})

    @mini_app.get("/forbidden")
    def _fb():
        raise ForbiddenError("Denied")

    @mini_app.get("/custom")
    def _custom():
        raise AppAPIError(409, "conflict", "Already exists")

    @mini_app.get("/crash")
    def _crash():
        raise RuntimeError("secret-db-password")

    client = TestClient(mini_app, raise_server_exceptions=False)

    r_nf = client.get("/not-found")
    assert r_nf.status_code == 404
    assert r_nf.json() == {"error": {"code": "not_found", "message": "Missing item", "details": {"id": 1}}}

    r_fb = client.get("/forbidden")
    assert r_fb.status_code == 403
    assert r_fb.json()["error"]["code"] == "forbidden"

    r_custom = client.get("/custom")
    assert r_custom.status_code == 409
    assert r_custom.json()["error"]["code"] == "conflict"

    r_404 = client.get("/does-not-exist")
    assert r_404.status_code == 404
    assert r_404.json()["error"]["code"] == "not_found"

    r_500 = client.get("/crash")
    assert r_500.status_code == 500
    body_500 = r_500.json()
    assert body_500["error"]["code"] == "internal_error"
    assert "secret-db-password" not in r_500.text


def test_parse_rj_id_supports_rj_and_vj():
    assert parse_rj_id("rj01234567") == "RJ01234567"
    assert parse_rj_id("vj123456") == "VJ123456"
    assert parse_rj_id("12345678") == "12345678"
    for invalid in ["NOT_A_CODE", "LOCAL", "", "RJ123", "RJ123456_bad"]:
        with pytest.raises(BadRequestError):
            parse_rj_id(invalid)


def test_ws_hub_and_progress_reporter():
    assert get_ws_hub() is ws_hub
    assert isinstance(queue_pause_event, asyncio.Event)
    assert isinstance(active_tool_tasks, dict)

    hub = WebSocketHub()
    sent = []

    async def _run():
        ws = MagicMock()

        async def accept():
            return None

        async def send_json(data):
            sent.append(data)

        ws.accept = accept
        ws.send_json = send_json
        await hub.connect(ws)
        assert ws in hub.active_connections

        reporter = WebSocketProgressReporter("RJ01234567", hub=hub)
        task_id = reporter.add_task("[cyan]track.mp3[/cyan]", 100.0)
        reporter.update_task(task_id, advance=50.0)
        reporter.emit_progress("[bold green]track.mp3[/bold green]", 100.0, 100.0)
        reporter.remove_task(task_id)
        await asyncio.sleep(0)

        hub.disconnect(ws)
        assert ws not in hub.active_connections

    asyncio.run(_run())
    assert len(sent) == 3
    assert sent[0] == {
        "type": "file_progress",
        "rj_id": "RJ01234567",
        "file_id": "track.mp3",
        "bytes": 50.0,
        "total": 100.0,
    }
    assert sent[1]["bytes"] == 100.0
    assert sent[1]["file_id"] == "track.mp3"
    assert sent[2] == {
        "type": "file_completed",
        "rj_id": "RJ01234567",
        "file_id": "track.mp3",
        "bytes": 100.0,
        "total": 100.0,
    }


def test_websocket_progress_endpoint():
    client = TestClient(app)
    with client.websocket_connect("/ws/progress") as ws:
        assert ws_hub.loop is not None
        ws.send_text("ping")


def test_serialize_config_converts_path(tmp_path):
    cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path)))
    data = serialize_config(cfg)
    assert isinstance(data["output_dir"], str)
    assert data["output_dir"] == str(tmp_path)


def _create_memory_vault() -> LibraryVault:
    vault = LibraryVault.__new__(LibraryVault)
    vault.conn = sqlite3.connect(":memory:", check_same_thread=False)
    vault.conn.row_factory = sqlite3.Row
    vault._summary_cache_time = 0.0
    vault._summary_cache = (0, 0)
    vault._init_schema()
    return vault


def _make_work_meta(rj_id: str, title: str = "Sample Work", circle: str = "CircleA", tags=None) -> WorkMetadata:
    return WorkMetadata(
        rj_id=rj_id,
        title=title,
        circle=circle,
        cv=["VA1"],
        tags=tags or ["Ear Cleaning", "Whispering"],
        price=1100,
        dl_count=500,
        source_url=f"https://www.dlsite.com/maniax/work/=/product_id/{rj_id}.html",
        rating=4.8,
        release_date="2025-01-01",
        cover_url="https://example.com/cover.jpg",
    )


def test_favorites_crud(tmp_path):
    vault = _create_memory_vault()
    vault.register(_make_work_meta("RJ012345"), 2048, tmp_path / "RJ012345")
    app.dependency_overrides[get_db] = lambda: vault
    try:
        client = TestClient(app)

        add_resp = client.post("/api/favorites/RJ012345")
        assert add_resp.status_code == 200
        assert add_resp.json()["is_favorite"] is True

        list_resp = client.get("/api/favorites")
        assert list_resp.status_code == 200
        payload = list_resp.json()
        items = payload["items"] if isinstance(payload, dict) else payload
        assert any(item["rj_id"] == "RJ012345" for item in items)

        del_resp = client.delete("/api/favorites/RJ012345")
        assert del_resp.status_code == 200
        assert del_resp.json()["is_favorite"] is False

        list_after = client.get("/api/favorites")
        assert list_after.status_code == 200
        payload_after = list_after.json()
        items_after = payload_after["items"] if isinstance(payload_after, dict) else payload_after
        assert items_after == []
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_selective_queue_creates_cache_file(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    vault = _create_memory_vault()
    app.dependency_overrides[get_db] = lambda: vault
    try:
        client = TestClient(app)
        resp = client.post(
            "/api/queue",
            json={
                "rj_ids": ["RJ012345"],
                "selected_paths": {"RJ012345": ["Audio/01.mp3"]},
            },
        )
        assert resp.status_code == 200

        cache_file = tmp_path / ".cache" / "RJ012345.json"
        assert cache_file.exists()
        assert json.loads(cache_file.read_text(encoding="utf-8")) == ["Audio/01.mp3"]

        queue_items = client.get("/api/queue").json()
        assert len(queue_items) == 1
        assert queue_items[0]["rj_id"] == "RJ012345"
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_parse_batch_extracts_codes_and_library_duplicates(tmp_path):
    vault = _create_memory_vault()
    vault.register(_make_work_meta("RJ012345"), 1024, tmp_path / "RJ012345")
    app.dependency_overrides[get_db] = lambda: vault
    try:
        client = TestClient(app)
        resp = client.post(
            "/api/download/parse-batch",
            json={"text": "https://asmr.one/work/RJ012345\nVJ01002074"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["codes"] == ["RJ012345", "VJ01002074"]
        assert data["already_in_library"] == ["RJ012345"]
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_local_works_filtering_sorting_and_favorites(tmp_path):
    vault = _create_memory_vault()
    vault.register(_make_work_meta("RJ012345", title="Alpha Rain", circle="CircleA"), 1000, tmp_path / "RJ012345")
    vault.register(_make_work_meta("VJ01002074", title="Beta Breeze", circle="CircleB"), 5000, tmp_path / "VJ01002074")
    vault.favorite_add("VJ01002074")
    app.dependency_overrides[get_db] = lambda: vault
    try:
        client = TestClient(app)

        all_resp = client.get("/api/works/local", params={"sort": "size_bytes", "order": "desc"})
        assert all_resp.status_code == 200
        all_data = all_resp.json()
        assert all_data["total"] == 2
        assert [i["rj_id"] for i in all_data["items"]] == ["VJ01002074", "RJ012345"]
        assert all_data["items"][0]["is_favorite"] is True
        assert all_data["items"][1]["is_favorite"] is False

        fav_resp = client.get("/api/works/local", params={"favorites_only": "true"})
        assert fav_resp.status_code == 200
        fav_data = fav_resp.json()
        assert fav_data["total"] == 1
        assert fav_data["items"][0]["rj_id"] == "VJ01002074"

        query_resp = client.get("/api/works/local", params={"query": "Alpha"})
        assert query_resp.status_code == 200
        assert query_resp.json()["total"] == 1
        assert query_resp.json()["items"][0]["rj_id"] == "RJ012345"
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_stats_returns_enriched_summary(tmp_path):
    vault = _create_memory_vault()
    vault.register(_make_work_meta("RJ012345", circle="CircleA", tags=["ASMR", "Binaural"]), 1000, tmp_path / "a")
    vault.register(_make_work_meta("RJ012346", circle="CircleA", tags=["ASMR", "Sleep"]), 3000, tmp_path / "b")
    vault.queue_add("RJ999999")
    vault.favorite_add("RJ012345")
    app.dependency_overrides[get_db] = lambda: vault
    try:
        client = TestClient(app)
        resp = client.get("/api/stats")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total_works"] == 2
        assert data["total_size"] == 4000
        assert data["queue_length"] == 1
        assert data["avg_size"] == 2000
        assert data["favorites_count"] == 1
        assert data["top_circles"][0]["name"] == "CircleA"
        assert data["top_circles"][0]["count"] == 2
        assert data["top_tags"][0]["name"] == "ASMR"
        assert data["top_tags"][0]["count"] == 2
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_system_info_and_logs(tmp_path, monkeypatch):
    log_path = tmp_path / "singularity.log"
    log_path.write_text(
        "2026-11-22 12:00:00 | INFO     | main.app:boot:1 - Booted\n"
        "2026-11-22 12:00:01 | WARNING  | main.net:fetch:2 - Slow mirror\n"
        "2026-11-22 12:00:02 | ERROR    | main.dl:run:3 - Timeout\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(constants_mod, "LOG_FILE", log_path)

    client = TestClient(app)

    info_resp = client.get("/api/system/info")
    assert info_resp.status_code == 200
    info = info_resp.json()
    assert info["version"] == constants_mod.APP_VERSION
    assert set(info["capabilities"].keys()) == {"aria2c", "ffmpeg", "mutagen", "pillow", "rapidfuzz", "pygame"}

    logs_resp = client.get("/api/system/logs", params={"lines": 50})
    assert logs_resp.status_code == 200
    assert len(logs_resp.json()["lines"]) == 3

    err_logs_resp = client.get("/api/system/logs", params={"lines": 50, "level": "ERROR"})
    assert err_logs_resp.status_code == 200
    assert err_logs_resp.json()["lines"] == ["2026-11-22 12:00:02 | ERROR    | main.dl:run:3 - Timeout"]

    info_logs_resp = client.get("/api/system/logs", params={"lines": 50, "level": "INFO"})
    assert info_logs_resp.status_code == 200
    assert info_logs_resp.json()["lines"] == ["2026-11-22 12:00:00 | INFO     | main.app:boot:1 - Booted"]


def test_start_queue_handles_sqlite_row_and_selective_cache(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    vault = _create_memory_vault()
    cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path / "out"), sort_files=False, create_playlist=False, auto_transcode_enabled=False))

    fake_kernel = MagicMock()

    async def fake_fetch(endpoint, params=None):
        if endpoint == "/api/workInfo/RJ012345":
            return {
                "id": 12345,
                "source_id": "RJ012345",
                "title": "Selective Work",
                "circle": {"name": "CircleX"},
                "vas": [{"name": "CV1"}],
                "tags": [{"name": "Whisper"}],
                "price": 500,
                "dl_count": 10,
                "rate_average_2dp": 4.9,
                "release_date": "2025-01-01",
                "mainCoverUrl": "",
            }
        if endpoint == "/api/tracks/12345?v=2":
            return [
                {
                    "type": "folder",
                    "title": "Audio",
                    "children": [
                        {"id": "t1", "type": "audio", "title": "01.mp3", "size": 5, "mediaDownloadUrl": "https://cdn.example/01.mp3"},
                        {"id": "t2", "type": "audio", "title": "02.mp3", "size": 5, "mediaDownloadUrl": "https://cdn.example/02.mp3"},
                    ],
                }
            ]
        return None

    fake_kernel.fetch = AsyncMock(side_effect=fake_fetch)

    downloaded_titles = []

    async def fake_download_file(self, track, meta, reporter, main_task, cover):
        downloaded_titles.append(track.title)
        track.save_path.parent.mkdir(parents=True, exist_ok=True)
        track.save_path.write_bytes(b"12345")

    app.dependency_overrides[get_db] = lambda: vault
    app.dependency_overrides[get_config] = lambda: cfg
    app.dependency_overrides[get_kernel] = lambda: fake_kernel
    try:
        with patch("server.routes.queue.Orchestrator.download_file", new=fake_download_file), TestClient(app) as client:
            q_resp = client.post(
                "/api/queue",
                json={
                    "rj_ids": ["RJ012345"],
                    "selected_paths": {"RJ012345": ["Audio/01.mp3"]},
                },
            )
            assert q_resp.status_code == 200
            assert (tmp_path / ".cache" / "RJ012345.json").exists()

            start_resp = client.post("/api/queue/start")
            assert start_resp.status_code == 200
            assert start_resp.json()["status"] == "started"

            # Wait briefly for background task to complete
            import time
            for _ in range(50):
                q_rows = client.get("/api/queue").json()
                if q_rows and q_rows[0]["status"] == "completed":
                    break
                time.sleep(0.02)

            assert downloaded_titles == ["01.mp3"]
            assert vault.get_work("RJ012345") is not None
            assert not (tmp_path / ".cache" / "RJ012345.json").exists()
            queue_rows = client.get("/api/queue").json()
            assert queue_rows[0]["status"] == "completed"
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_post_settings_rejects_null_on_non_nullable_field(tmp_path, monkeypatch):
    monkeypatch.setattr(config_mod, "CONFIG_FILE", tmp_path / "config.json")
    test_cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path)))
    app.dependency_overrides[get_config] = lambda: test_cfg
    try:
        client = TestClient(app)
        bad = client.post("/api/settings", json={"max_concurrent": None})
        assert bad.status_code == 422
        assert bad.json()["error"]["code"] == "validation_error"
        assert test_cfg.max_concurrent == 3
    finally:
        app.dependency_overrides.clear()


def test_post_settings_translation_fields_roundtrip_and_validation(tmp_path, monkeypatch):
    monkeypatch.setattr(config_mod, "CONFIG_FILE", tmp_path / "config.json")
    test_cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path)))
    app.dependency_overrides[get_config] = lambda: test_cfg
    try:
        client = TestClient(app)

        initial = client.get("/api/settings")
        assert initial.status_code == 200
        init_data = initial.json()
        assert init_data["translate_target_lang"] == "en"
        assert init_data["translate_cjk_only"] is True
        assert init_data["translate_fields"] == ["title", "circle", "tracks"]
        assert init_data["translate_auto_page"] is False

        updated = client.post(
            "/api/settings",
            json={
                "translate_target_lang": "  zh-TW  ",
                "translate_cjk_only": False,
                "translate_fields": ["tags", "title", "tags", "cv"],
                "translate_auto_page": True,
            },
        )
        assert updated.status_code == 200
        payload = updated.json()
        assert payload["translate_target_lang"] == "zh-TW"
        assert payload["translate_cjk_only"] is False
        assert payload["translate_fields"] == ["tags", "title", "cv"]
        assert payload["translate_auto_page"] is True

        reloaded = ConfigManager.load()
        assert reloaded.translate_target_lang == "zh-TW"
        assert reloaded.translate_cjk_only is False
        assert reloaded.translate_fields == ["tags", "title", "cv"]
        assert reloaded.translate_auto_page is True

        bad_fields = client.post(
            "/api/settings",
            json={"translate_fields": ["title", "unknown_field"]},
        )
        assert bad_fields.status_code == 422
        assert bad_fields.json()["error"]["code"] == "validation_error"

        bad_lang = client.post(
            "/api/settings",
            json={"translate_target_lang": "   "},
        )
        assert bad_lang.status_code == 422
        assert bad_lang.json()["error"]["code"] == "validation_error"
    finally:
        app.dependency_overrides.clear()


def test_search_tracks_preview_tools_and_spa_fallback(tmp_path, monkeypatch):
    monkeypatch.setattr(config_mod, "CONFIG_FILE", tmp_path / "config.json")
    vault = _create_memory_vault()
    out_dir = tmp_path / "out"
    out_dir.mkdir()
    work_dir = out_dir / "RJ012345 Sample"
    work_dir.mkdir()
    (work_dir / "01.mp3").write_bytes(b"AUDIO")
    vault.register(_make_work_meta("RJ012345"), 5, work_dir)
    cfg = ConfigManager(ConfigSchema(output_dir=str(out_dir)))

    fake_kernel = MagicMock()

    seen_search_calls = []

    async def fake_fetch(endpoint, params=None):
        if endpoint in ("/api/works", "/api/search/whisper"):
            seen_search_calls.append((endpoint, dict(params or {})))
            return {
                "works": [
                    {
                        "id": 12345,
                        "source_id": "RJ012345",
                        "title": "Sample Work",
                        "circle": {"name": "CircleA"},
                        "vas": [{"name": "VA1"}],
                        "tags": [{"name": "Whisper", "i18n": {"en-us": {"name": "Whispering"}}}],
                        "mainCoverUrl": "https://example.com/c.jpg",
                        "rate_average_2dp": 4.9,
                        "price": 1100,
                        "dl_count": 500,
                        "release": "2024-05-01",
                    }
                ],
                "pagination": {"totalCount": 1, "pageSize": 20},
            }
        if endpoint == "/api/workInfo/RJ012345":
            return {"id": 12345, "source_id": "RJ012345", "title": "Sample Work", "circle": {"name": "CircleA"}, "vas": [], "tags": []}
        if endpoint == "/api/tracks/12345?v=2":
            return [{"id": "t1", "type": "audio", "title": "01.mp3", "size": 5, "mediaDownloadUrl": "https://cdn.example/01.mp3"}]
        return None

    fake_kernel.fetch = AsyncMock(side_effect=fake_fetch)
    fake_kernel.fetch_online_audio_preview = AsyncMock(return_value=[{"title": "[RJ012345] 01.mp3", "url": "https://cdn.example/01.mp3"}])

    app.dependency_overrides[get_db] = lambda: vault
    app.dependency_overrides[get_config] = lambda: cfg
    app.dependency_overrides[get_kernel] = lambda: fake_kernel
    try:
        client = TestClient(app)

        browse_resp = client.get("/api/search", params={"page": 1, "sort": "dl_count", "order": "desc"})
        assert browse_resp.status_code == 200
        assert seen_search_calls[-1] == (
            "/api/works",
            {"page": "1", "subtitle": "0", "order": "dl_count", "sort": "desc"},
        )

        search_resp = client.get(
            "/api/search",
            params={
                "keyword": "whisper",
                "page": 1,
                "sort": "release_date",
                "order": "asc",
                "subtitled": "true",
            },
        )
        assert search_resp.status_code == 200
        assert seen_search_calls[-1] == (
            "/api/search/whisper",
            {"page": "1", "subtitle": "1", "order": "release", "sort": "asc"},
        )
        s_data = search_resp.json()
        assert s_data["total_count"] == 1
        assert s_data["works"][0]["rj_id"] == "RJ012345"
        assert s_data["works"][0]["release_date"] == "2024-05-01"

        hist_resp = client.get("/api/search/history")
        assert hist_resp.status_code == 200
        assert hist_resp.json()["history"][0]["query"] == "whisper"

        tracks_resp = client.get("/api/works/RJ012345/tracks")
        assert tracks_resp.status_code == 200
        tracks = tracks_resp.json()
        assert isinstance(tracks[0]["url"], str)
        assert tracks[0]["save_path"] == "01.mp3"

        prev_resp = client.get("/api/works/RJ012345/preview")
        assert prev_resp.status_code == 200
        assert len(prev_resp.json()["streams"]) == 1

        audit_resp = client.get("/api/tools/audit-health")
        assert audit_resp.status_code == 200
        assert audit_resp.json() == {"missing": [], "corrupted": [], "duplicates": []}

        tc_status = client.get("/api/transcoder/status")
        assert tc_status.status_code == 200
        assert "ffmpeg_available" in tc_status.json()

        # Unknown /api/* still returns JSON error envelope
        api_404 = client.get("/api/definitely-missing")
        assert api_404.status_code == 404
        assert api_404.json()["error"]["code"] == "not_found"
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_ws_progress_reporter_unique_task_ids():
    hub = WebSocketHub()
    reporter = WebSocketProgressReporter("RJ012345", hub=hub)
    id1 = reporter.add_task("track.mp3", 100.0)
    id2 = reporter.add_task("track.mp3", 200.0)
    assert id1 != id2
    reporter.remove_task(id1)
    assert id2 in reporter._tasks


def test_scan_library_uses_output_dir_for_rj_and_vj(tmp_path):
    vault = _create_memory_vault()
    out_dir = tmp_path / "downloads"
    rj_dir = out_dir / "RJ012345 Work"
    vj_dir = out_dir / "VJ01002074 Visual"
    rj_dir.mkdir(parents=True)
    vj_dir.mkdir(parents=True)
    (rj_dir / "01.mp3").write_bytes(b"123")
    (vj_dir / "02.mp3").write_bytes(b"456")

    cfg = ConfigManager(ConfigSchema(output_dir=str(out_dir), dir_template="{rj_id} {title}"))
    fake_kernel = MagicMock()
    fake_kernel.fetch_work_info.side_effect = lambda code: _make_work_meta(code, title=f"Title {code}")

    app.dependency_overrides[get_db] = lambda: vault
    app.dependency_overrides[get_config] = lambda: cfg
    app.dependency_overrides[get_kernel] = lambda: fake_kernel
    try:
        with TestClient(app) as client:
            resp = client.post("/api/works/scan")
            assert resp.status_code == 200
            assert resp.json()["added"] == 2

            import time
            for _ in range(50):
                if vault.get_work("RJ012345") and vault.get_work("VJ01002074"):
                    break
                time.sleep(0.02)

            assert vault.get_work("RJ012345") is not None
            assert vault.get_work("VJ01002074") is not None
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_delete_work_and_transcoder_path_containment(tmp_path):
    vault = _create_memory_vault()
    out_dir = tmp_path / "out"
    work_dir = out_dir / "RJ012345"
    outside_dir = tmp_path / "outside"
    work_dir.mkdir(parents=True)
    outside_dir.mkdir(parents=True)
    (work_dir / "01.mp3").write_bytes(b"ABC")

    vault.register(_make_work_meta("RJ012345"), 3, work_dir)
    vault.register(_make_work_meta("RJ099999"), 3, outside_dir)
    cfg = ConfigManager(ConfigSchema(output_dir=str(out_dir)))

    app.dependency_overrides[get_db] = lambda: vault
    app.dependency_overrides[get_config] = lambda: cfg
    try:
        client = TestClient(app)

        # Reject deleting files outside output_dir
        bad_del = client.delete("/api/works/RJ099999", params={"delete_files": "true"})
        assert bad_del.status_code == 403
        assert bad_del.json()["error"]["code"] == "forbidden"

        # Allow deleting files inside output_dir
        ok_del = client.delete("/api/works/RJ012345", params={"delete_files": "true"})
        assert ok_del.status_code == 200
        assert ok_del.json()["deleted_files"] is True
        assert not work_dir.exists()
        assert vault.get_work("RJ012345") is None

        # Reject transcoder run outside output_dir
        bad_tc = client.post("/api/transcoder/run", json={"path_or_code": str(outside_dir)})
        assert bad_tc.status_code == 403
        assert bad_tc.json()["error"]["code"] == "forbidden"
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_batch_delete_local_works_partial_and_containment(tmp_path):
    vault = _create_memory_vault()
    out_dir = tmp_path / "out"
    work_a = out_dir / "RJ111111"
    work_b = out_dir / "RJ222222"
    outside_dir = tmp_path / "outside"
    work_a.mkdir(parents=True)
    work_b.mkdir(parents=True)
    outside_dir.mkdir(parents=True)
    (work_a / "01.mp3").write_bytes(b"AAA")
    (work_b / "01.mp3").write_bytes(b"BBB")

    vault.register(_make_work_meta("RJ111111"), 3, work_a)
    vault.register(_make_work_meta("RJ222222"), 3, work_b)
    vault.register(_make_work_meta("RJ333333"), 3, outside_dir)
    cfg = ConfigManager(ConfigSchema(output_dir=str(out_dir)))

    app.dependency_overrides[get_db] = lambda: vault
    app.dependency_overrides[get_config] = lambda: cfg
    try:
        client = TestClient(app)

        # Empty list rejected by Pydantic validation
        empty_resp = client.post("/api/works/batch-delete", json={"rj_ids": []})
        assert empty_resp.status_code == 422

        # Mixed valid, duplicate, missing, invalid, and out-of-root works
        resp = client.post(
            "/api/works/batch-delete",
            json={
                "rj_ids": ["RJ111111", "rj111111", "RJ222222", "RJ333333", "RJ404404", "BAD_ID"],
                "delete_files": True,
            },
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "ok"
        assert body["deleted_files"] is True
        assert set(body["deleted"]) == {"RJ111111", "RJ222222"}
        failed_ids = {item["rj_id"] for item in body["failed"]}
        assert failed_ids == {"RJ333333", "RJ404404", "BAD_ID"}

        assert not work_a.exists()
        assert not work_b.exists()
        assert outside_dir.exists()
        assert vault.get_work("RJ111111") is None
        assert vault.get_work("RJ222222") is None
        assert vault.get_work("RJ333333") is not None
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_stream_tree_falls_back_to_zero_padded_8_digit_rj():
    seen_paths = []

    class _FakeKernel:
        async def fetch(self, path: str):
            seen_paths.append(path)
            if path == "/api/workInfo/RJ01238178":
                return {"id": 1238178, "source_id": "RJ01238178", "title": "Sample"}
            if path == "/api/tracks/1238178?v=2":
                return [{"type": "audio", "title": "01.wav", "mediaStreamUrl": "https://cdn/01.wav"}]
            return None

    app.dependency_overrides[get_kernel] = lambda: _FakeKernel()
    try:
        client = TestClient(app)
        resp = client.get("/api/works/RJ1238178/stream-tree")
        assert resp.status_code == 200
        body = resp.json()
        assert body["rj_id"] == "RJ01238178"
        assert len(body["tree"]) == 1
        assert "/api/workInfo/RJ1238178" in seen_paths
        assert "/api/workInfo/RJ01238178" in seen_paths
    finally:
        app.dependency_overrides.clear()


def test_queue_pause_priority_remove_and_spa_static_serving(tmp_path, monkeypatch):
    vault = _create_memory_vault()
    dist_dir = tmp_path / "dist"
    (dist_dir / "assets").mkdir(parents=True)
    (dist_dir / "index.html").write_text("<html><body>SPA_INDEX</body></html>", encoding="utf-8")
    (dist_dir / "assets" / "app.js").write_text("console.log('ok');", encoding="utf-8")
    (dist_dir / "assets" / "index-AbCd1234.js").write_text("console.log('hashed');", encoding="utf-8")

    monkeypatch.setattr("server.main_server.get_spa_dist_dir", lambda: dist_dir)
    app.dependency_overrides[get_db] = lambda: vault
    try:
        client = TestClient(app)

        client.post("/api/queue", json={"rj_ids": ["RJ012345", "VJ01002074"]})
        assert client.patch("/api/queue/RJ012345", json={"priority": 10}).status_code == 200
        assert client.post("/api/queue/pause").status_code == 200
        assert queue_pause_event.is_set()
        queue_pause_event.clear()
        assert client.delete("/api/queue/VJ01002074").status_code == 200
        assert len(client.get("/api/queue").json()) == 1

        # SPA static serving & fallback
        root_resp = client.get("/")
        assert root_resp.status_code == 200
        assert "SPA_INDEX" in root_resp.text
        assert "no-store" in root_resp.headers.get("cache-control", "")
        assert "no-cache" in root_resp.headers.get("cache-control", "")

        route_resp = client.get("/discover")
        assert route_resp.status_code == 200
        assert "SPA_INDEX" in route_resp.text
        assert "no-store" in route_resp.headers.get("cache-control", "")

        asset_resp = client.get("/assets/app.js")
        assert asset_resp.status_code == 200
        assert "console.log('ok');" in asset_resp.text
        assert "no-store" in asset_resp.headers.get("cache-control", "")

        hashed_asset_resp = client.get("/assets/index-AbCd1234.js")
        assert hashed_asset_resp.status_code == 200
        assert "immutable" in hashed_asset_resp.headers.get("cache-control", "")

        api_missing = client.get("/api/not-a-real-route")
        assert api_missing.status_code == 404
        assert api_missing.json()["error"]["code"] == "not_found"

        api_post_missing = client.post("/api/does-not-exist")
        assert api_post_missing.status_code == 404
        assert api_post_missing.json()["error"]["code"] == "not_found"

        spa_post_disallowed = client.post("/discover")
        assert spa_post_disallowed.status_code == 405
        assert spa_post_disallowed.json()["error"]["code"] == "method_not_allowed"
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_sync_metadata_uses_ephemeral_kernel_and_preserves_main_session(tmp_path):
    from main.network import NetworkKernel

    vault = _create_memory_vault()
    vault.register(_make_work_meta("RJ012345"), 1024, tmp_path / "RJ012345")
    cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path)))

    main_kernel = NetworkKernel(cfg)
    main_session_sentinel = MagicMock()
    main_session_sentinel.closed = False
    main_kernel.session = main_session_sentinel

    mock_resp = MagicMock()
    mock_resp.status = 200
    mock_resp.raise_for_status = MagicMock()
    mock_resp.json = AsyncMock(
        return_value={
            "id": 12345,
            "source_id": "RJ012345",
            "title": "Updated Title",
            "circle": {"name": "UpdatedCircle"},
            "vas": [],
            "tags": [],
        }
    )
    mock_resp.__aenter__ = AsyncMock(return_value=mock_resp)
    mock_resp.__aexit__ = AsyncMock(return_value=None)

    app.dependency_overrides[get_db] = lambda: vault
    app.dependency_overrides[get_config] = lambda: cfg
    app.dependency_overrides[get_kernel] = lambda: main_kernel
    try:
        with patch("aiohttp.ClientSession.get", return_value=mock_resp), TestClient(app) as client:
            resp = client.post("/api/tools/sync-metadata")
            assert resp.status_code == 200
            assert resp.json()["status"] == "started"

            import time
            for _ in range(50):
                row = vault.get_work("RJ012345")
                if row and row["title"] == "Updated Title":
                    break
                time.sleep(0.02)

            row = vault.get_work("RJ012345")
            assert row is not None and row["title"] == "Updated Title"
            assert main_kernel.session is main_session_sentinel
            main_session_sentinel.close.assert_not_called()
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_start_queue_resilient_to_auto_transcode_failure(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    vault = _create_memory_vault()
    cfg = ConfigManager(
        ConfigSchema(
            output_dir=str(tmp_path / "out"),
            sort_files=False,
            create_playlist=True,
            auto_transcode_enabled=True,
        )
    )
    fake_kernel = MagicMock()

    async def fake_fetch(endpoint, params=None):
        if endpoint == "/api/workInfo/RJ012345":
            return {
                "id": 12345,
                "source_id": "RJ012345",
                "title": "Resilient Work",
                "circle": {"name": "CircleX"},
                "vas": [],
                "tags": [],
                "mainCoverUrl": "",
            }
        if endpoint == "/api/tracks/12345?v=2":
            return [
                {"id": "t1", "type": "audio", "title": "01.mp3", "size": 5, "mediaDownloadUrl": "https://cdn.example/01.mp3"}
            ]
        return None

    fake_kernel.fetch = AsyncMock(side_effect=fake_fetch)

    async def fake_download_file(self, track, meta, reporter, main_task, cover):
        track.save_path.parent.mkdir(parents=True, exist_ok=True)
        track.save_path.write_bytes(b"12345")

    app.dependency_overrides[get_db] = lambda: vault
    app.dependency_overrides[get_config] = lambda: cfg
    app.dependency_overrides[get_kernel] = lambda: fake_kernel
    try:
        with patch("server.routes.queue.Orchestrator.download_file", new=fake_download_file), \
             patch("server.routes.queue.AudioTranscoderManager.transcode_work_folder", side_effect=RuntimeError("ffmpeg crashed")), \
             TestClient(app) as client:
            client.post("/api/queue", json={"rj_ids": ["RJ012345"]})
            assert client.post("/api/queue/start").status_code == 200

            import time
            for _ in range(50):
                q_rows = client.get("/api/queue").json()
                if q_rows and q_rows[0]["status"] == "completed":
                    break
                time.sleep(0.02)

            work_row = vault.get_work("RJ012345")
            assert work_row is not None
            assert any(Path(work_row["local_path"]).glob("*.m3u"))
            assert client.get("/api/queue").json()[0]["status"] == "completed"
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_start_queue_marks_error_when_downloads_fail(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    vault = _create_memory_vault()
    cfg = ConfigManager(
        ConfigSchema(
            output_dir=str(tmp_path / "out"),
            sort_files=False,
            create_playlist=False,
            auto_transcode_enabled=False,
        )
    )
    fake_kernel = MagicMock()

    async def fake_fetch(endpoint, params=None):
        if endpoint == "/api/workInfo/RJ012345":
            return {
                "id": 12345,
                "source_id": "RJ012345",
                "title": "Failing Work",
                "circle": {"name": "CircleX"},
                "vas": [],
                "tags": [],
                "mainCoverUrl": "",
            }
        if endpoint == "/api/tracks/12345?v=2":
            return [
                {"id": "t1", "type": "audio", "title": "01.mp3", "size": 5, "mediaDownloadUrl": "https://cdn.example/01.mp3"}
            ]
        return None

    fake_kernel.fetch = AsyncMock(side_effect=fake_fetch)

    async def fake_failing_download_file(self, track, meta, reporter, main_task, cover):
        self.stats.failed += 1

    app.dependency_overrides[get_db] = lambda: vault
    app.dependency_overrides[get_config] = lambda: cfg
    app.dependency_overrides[get_kernel] = lambda: fake_kernel
    try:
        with patch("server.routes.queue.Orchestrator.download_file", new=fake_failing_download_file), \
             TestClient(app) as client:
            client.post(
                "/api/queue",
                json={"rj_ids": ["RJ012345"], "selected_paths": {"RJ012345": ["01.mp3"]}},
            )
            assert client.post("/api/queue/start").status_code == 200

            import time
            for _ in range(50):
                q_rows = client.get("/api/queue").json()
                if q_rows and q_rows[0]["status"] == "error":
                    break
                time.sleep(0.02)

            assert client.get("/api/queue").json()[0]["status"] == "error"
            assert (tmp_path / ".cache" / "RJ012345.json").exists()
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_queue_retry_endpoint():
    vault = _create_memory_vault()
    app.dependency_overrides[get_db] = lambda: vault
    try:
        client = TestClient(app)

        missing_resp = client.post("/api/queue/RJ999999/retry")
        assert missing_resp.status_code == 404
        assert missing_resp.json()["error"]["code"] == "not_found"

        client.post("/api/queue", json={"rj_ids": ["RJ012345"]})
        vault.queue_update_status("RJ012345", "error")

        retry_resp = client.post("/api/queue/RJ012345/retry")
        assert retry_resp.status_code == 200
        assert retry_resp.json() == {"status": "ok"}
        queue_rows = client.get("/api/queue").json()
        assert queue_rows[0]["status"] == "pending"
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_lifespan_closes_instantiated_kernel_and_db(monkeypatch):
    import server.deps as deps

    fake_kernel = MagicMock()
    fake_kernel.shutdown = AsyncMock()
    fake_db = MagicMock()
    monkeypatch.setattr(deps, "_kernel", fake_kernel)
    monkeypatch.setattr(deps, "_db", fake_db)

    with TestClient(app):
        pass

    fake_kernel.shutdown.assert_awaited_once()
    fake_db.close.assert_called_once()
    assert deps._kernel is None
    assert deps._db is None


def test_tools_status_and_companion_lrc_retention_and_queue_active_preserve(tmp_path):
    from main.orchestrator import Orchestrator

    vault = _create_memory_vault()
    vault.queue_add("RJ012345", priority=0)
    vault.queue_update_status("RJ012345", "active")
    # Re-adding an active item must preserve 'active' status while updating priority
    vault.queue_add("RJ012345", priority=5)
    rows = vault.queue_get_all()
    assert len(rows) == 1
    assert rows[0]["status"] == "active"
    assert rows[0]["priority"] == 5

    cfg = ConfigManager(
        ConfigSchema(
            output_dir=str(tmp_path),
            format_priority=[".flac", ".mp3"],
            audio_language_priority=["JPN", "ENG"],
        )
    )
    orch = Orchestrator(MagicMock(), cfg, vault)
    sample_tree = [
        {
            "type": "folder",
            "title": "ENG Version",
            "children": [
                {"id": "e1", "type": "audio", "title": "01.mp3", "size": 100, "mediaDownloadUrl": "https://api.asmr.one/e1.mp3"},
            ],
        },
        {
            "type": "folder",
            "title": "JPN Version",
            "children": [
                {"id": "j1", "type": "audio", "title": "01.flac", "size": 500, "mediaDownloadUrl": "https://api.asmr.one/01.flac"},
                {"id": "j2", "type": "audio", "title": "01.mp3", "size": 100, "mediaDownloadUrl": "https://api.asmr.one/01.mp3"},
                {"id": "j3", "type": "text", "title": "01.lrc", "size": 20, "mediaDownloadUrl": "https://api.asmr.one/01.lrc"},
                {"id": "j4", "type": "image", "title": "01.jpg", "size": 40, "mediaDownloadUrl": "https://api.asmr.one/01.jpg"},
            ],
        },
    ]
    parsed = orch.parse_hierarchy(sample_tree, tmp_path, tmp_path)
    # Language sorting puts JPN Version first
    assert parsed[0].title == "JPN Version"
    jpn_titles = [c.title for c in parsed[0].children]
    # Audio deduplicated to 01.flac, while companion 01.lrc and 01.jpg are preserved
    assert "01.flac" in jpn_titles
    assert "01.mp3" not in jpn_titles
    assert "01.lrc" in jpn_titles
    assert "01.jpg" in jpn_titles

    fake_kernel = MagicMock()
    fake_kernel.fetch = AsyncMock(return_value=[])
    app.dependency_overrides[get_kernel] = lambda: fake_kernel
    try:
        client = TestClient(app)
        status_resp = client.get("/api/tools/status")
        assert status_resp.status_code == 200
        assert "tools" in status_resp.json()

        tags_resp = client.get("/api/tags")
        assert tags_resp.status_code == 200
        tags_list = tags_resp.json()["tags"]
        assert len(tags_list) >= 29
        assert any(t["name"] == "耳かき" and t["en"] == "Ear Cleaning" for t in tags_list)

        vas_resp = client.get("/api/vas")
        assert vas_resp.status_code == 200
        assert "vas" in vas_resp.json()

        # Transcoder status key alignment: both 'transcoder' and 'transcode' keys exist
        tools_payload = status_resp.json()["tools"]
        assert "transcoder" in tools_payload
        assert "transcode" in tools_payload
    finally:
        app.dependency_overrides.pop(get_kernel, None)
        vault.close()


def test_archive_extraction_staging_preserves_existing_dir_and_flattens_nested_same_name(tmp_path):
    import zipfile
    from main.orchestrator import Orchestrator

    vault = LibraryVault(":memory:")
    cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path), auto_extract_archives=True))
    orch = Orchestrator(MagicMock(), cfg, vault)

    # 1. Nested same-name folder archive.zip -> archive/archive/hello.txt should flatten cleanly without self-destruction
    zip_path = tmp_path / "archive.zip"
    with zipfile.ZipFile(zip_path, "w") as zf:
        zf.writestr("archive/hello.txt", "nested content")

    orch._extract_and_flatten_archive(zip_path)
    out_dir = tmp_path / "archive"
    assert (out_dir / "hello.txt").read_text(encoding="utf-8") == "nested content"

    # 2. Corrupt/unsafe archive rollback must NOT delete pre-existing files in out_dir
    bad_zip = tmp_path / "archive.zip"
    with zipfile.ZipFile(bad_zip, "w") as zf:
        zf.writestr("../escape.txt", "bad")

    orch._extract_and_flatten_archive(bad_zip)
    assert (out_dir / "hello.txt").exists()
    vault.close()


def test_proactor_disconnect_filter_suppresses_winerror_10054_and_delegates_real_errors():
    from server.main_server import _install_proactor_disconnect_filter

    async def _exercise():
        loop = asyncio.get_running_loop()
        delegated: list[dict] = []
        loop.set_exception_handler(lambda _loop, ctx: delegated.append(ctx))
        prev, installed = _install_proactor_disconnect_filter(loop)
        try:
            assert loop.get_exception_handler() is installed
            reset_exc = ConnectionResetError(10054, "An existing connection was forcibly closed by the remote host")
            loop.call_exception_handler({
                "message": "Exception in callback _ProactorBasePipeTransport._call_connection_lost()",
                "exception": reset_exc,
                "handle": "<Handle _ProactorBasePipeTransport._call_connection_lost()>",
            })
            assert delegated == []

            real_exc = RuntimeError("unexpected failure")
            loop.call_exception_handler({
                "message": "Exception in callback some_other_task()",
                "exception": real_exc,
            })
            assert len(delegated) == 1
            assert delegated[0]["exception"] is real_exc
        finally:
            loop.set_exception_handler(prev)

    asyncio.run(_exercise())


def test_bilingual_tag_resolution_zh_ja_dedup_and_search_tag_items():
    import server.routes.works as works_route
    from main.constants import get_localized_tag_name, resolve_tag_english
    from main.network import build_asmr_search_request

    # Simplified & Traditional Chinese variants resolve cleanly to English
    assert resolve_tag_english("掏耳") == "Ear Cleaning"
    assert resolve_tag_english("雙聲道") == "Binaural / Dummy Head"
    assert resolve_tag_english("催眠") == "Hypnosis Voice"
    assert resolve_tag_english("手交") == "Handjob"
    assert resolve_tag_english("环绕音") == "Binaural / Dummy Head"
    assert resolve_tag_english("异种奸") == "Monster Girl / Interspecies"
    assert resolve_tag_english("言语侵犯") == "Verbal Humiliation / Teasing"
    assert resolve_tag_english("雌小鬼") == "Mesugaki / Bratty"
    assert resolve_tag_english("怀孕") == "Pregnancy"
    assert resolve_tag_english("连续高潮") == "Multiple Orgasms"
    assert resolve_tag_english("乳头刺激") == "Nipple Play / Teasing"
    assert resolve_tag_english("兽人") == "Furry / Beastkin"
    assert resolve_tag_english("出轨") == "Cheating / Affair"
    assert resolve_tag_english("吞精") == "Swallowing / Gokkun"
    assert resolve_tag_english("啊哦淫叫") == "Ecstasy Moans / Ahegao"
    assert resolve_tag_english("处女") == "Virgin"
    assert resolve_tag_english("女儿") == "Daughter"
    assert resolve_tag_english("姐妹") == "Sisters"
    assert resolve_tag_english("婊子") == "Slutty / Provocative"
    assert resolve_tag_english("少女") == "Young Girl / Shoujo"
    assert resolve_tag_english("萝莉老太婆") == "Legal Loli / Ageless"
    assert resolve_tag_english("ラブラブ") == "Lovey Dovey / Sweet Love"
    assert resolve_tag_english("サキュバス") == "Demon / Succubus"
    assert get_localized_tag_name({"name": "舔耳", "i18n": {"zh-cn": {"name": "舔耳"}}}, ["en-us"]) == "Ear Licking"

    # Case-insensitive $price guard does not duplicate existing price syntax
    ep, _params = build_asmr_search_request(keyword="$tag:耳かき$ $PRICE:0$", min_price=500)
    assert "$price:500" not in ep.lower()

    # Legacy -$...$ exclusion syntax is normalized to official ASMR.ONE $-...$
    from urllib.parse import unquote
    ep_exc, _ = build_asmr_search_request(keyword="$tagw:純愛$ -$tagw:Decadent / Immoral$")
    assert "$-tagw:Decadent / Immoral$" in unquote(ep_exc)

    vault = _create_memory_vault()
    vault.register(
        WorkMetadata(
            rj_id="RJ900001",
            title="Bilingual Test Work",
            circle="CircleA",
            cv=["CV1"],
            tags=["掏耳", "雙聲道", "Ear Cleaning", "Decadent / Immoral", "CustomLocalOnlyTag"],
            price=0,
            dl_count=10,
            source_url="https://example.com",
            rating=4.9,
            release_date="2026-01-01",
            cover_url="",
        ),
        2048,
        Path("D:/tmp/RJ900001"),
    )

    fake_kernel = MagicMock()
    fake_kernel.fetch = AsyncMock(
        side_effect=lambda ep, **_kw: (
            [
                {
                    "id": 101,
                    "name": "耳かき",
                    "count": 5000,
                    "i18n": {
                        "ja-jp": {"name": "耳かき"},
                        "zh-cn": {"name": "掏耳"},
                        "en-us": {"name": "Ear Cleaning"},
                    },
                },
                {
                    "id": 102,
                    "name": "催眠",
                    "count": 300,
                    "i18n": {"zh-cn": {"name": "催眠"}},
                },
                {
                    "id": 6,
                    "name": "颓废/背德",
                    "count": 2859,
                    "i18n": {
                        "zh-cn": {"name": "颓废/背德"},
                        "ja-jp": {"name": "退廃/背徳/インモラル"},
                        "en-us": {"name": "Decadent / Immoral"},
                    },
                },
            ]
            if ep == "/api/tags/"
            else {
                "works": [
                    {
                        "id": 900002,
                        "source_id": "RJ900002",
                        "title": "Online Test",
                        "circle": {"name": "OnlineCircle"},
                        "vas": [{"name": "CV2"}],
                        "tags": [
                            {"name": "耳かき", "i18n": {"ja-jp": {"name": "耳かき"}, "en-us": {"name": "Ear Cleaning"}}},
                            {"name": "舔耳", "i18n": {"zh-cn": {"name": "舔耳"}}},
                        ],
                        "price": 0,
                        "dl_count": 50,
                        "rate_average_2dp": 4.8,
                        "release": "2026-02-01",
                        "has_subtitle": True,
                    }
                ],
                "pagination": {"totalCount": 1, "pageSize": 20},
            }
        )
    )

    prev_cache = works_route._tags_cache
    works_route._tags_cache = (0.0, [])
    app.dependency_overrides[get_db] = lambda: vault
    app.dependency_overrides[get_kernel] = lambda: fake_kernel
    try:
        client = TestClient(app)
        tags_resp = client.get("/api/tags")
        assert tags_resp.status_code == 200
        tags = tags_resp.json()["tags"]
        by_name = {t["name"]: t for t in tags}

        # Chinese-only upstream tag resolves to English via alias fallback
        assert by_name["催眠"]["en"] == "Hypnosis Voice"
        # Duplicate local aliases ("掏耳", "雙聲道", "Ear Cleaning", "Decadent / Immoral") do NOT spawn count=1 rows
        assert "掏耳" not in by_name
        assert "雙聲道" not in by_name
        assert "Ear Cleaning" not in by_name
        assert "Decadent / Immoral" not in by_name
        assert by_name["颓废/背德"]["en"] == "Decadent / Immoral"
        # Unique unknown local tags still appear under local category
        assert by_name["CustomLocalOnlyTag"]["category"] == "local"

        # /api/search preserves canonical query name & provides resolved English in tag_items
        search_resp = client.get("/api/search", params={"keyword": "$tagw:耳かき$ $rate:4.5$"})
        assert search_resp.status_code == 200
        work = search_resp.json()["works"][0]
        assert work["tag_items"][0]["name"] == "耳かき"
        assert work["tag_items"][0]["en"] == "Ear Cleaning"
        assert work["tag_items"][1]["name"] == "舔耳"
        assert work["tag_items"][1]["en"] == "Ear Licking"

        # /api/works/local includes enriched tag_items
        local_resp = client.get("/api/works/local")
        assert local_resp.status_code == 200
        local_item = local_resp.json()["items"][0]
        assert local_item["tag_items"][0]["en"] == "Ear Cleaning"
        assert local_item["tag_items"][1]["en"] == "Binaural / Dummy Head"
    finally:
        works_route._tags_cache = prev_cache
        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(get_kernel, None)
        vault.close()


def test_v2_release_work_tag_items_circles_cache_invalidation_and_sql_status_filter(tmp_path):
    import server.routes.works as works_route
    from main.constants import APP_VERSION
    from server.main_server import app

    assert APP_VERSION == "v2.0.10"
    assert app.version == "2.0.10"

    vault = _create_memory_vault()
    vault.register(
        _make_work_meta("RJ100001", title="Unheard Work", circle="CircleAlpha", tags=["耳かき"]),
        1024,
        tmp_path / "RJ100001",
    )
    vault.register(
        _make_work_meta("RJ100002", title="In Progress Work", circle="CircleBeta", tags=["ささやき"]),
        2048,
        tmp_path / "RJ100002",
    )
    vault.register(
        _make_work_meta("RJ100003", title="Heard Only Work", circle="CircleAlpha", tags=["催眠"]),
        4096,
        tmp_path / "RJ100003",
    )
    vault.favorite_add("100002")  # deliberately un-prefixed to verify ID-variant SQL match
    vault.play_history_upsert("100002", title="In Progress Work", position_sec=42.0)
    vault.play_history_upsert("RJ100003", title="Heard Only Work", position_sec=0.0)

    fake_kernel = MagicMock()
    fake_kernel.fetch = AsyncMock(
        side_effect=lambda ep, **_kw: (
            {
                "id": 100001,
                "source_id": "RJ100001",
                "title": "Online Detail",
                "circle": {"name": "CircleAlpha"},
                "vas": [{"name": "CV1"}],
                "tags": [
                    {"name": "耳かき", "i18n": {"ja-jp": {"name": "耳かき"}, "en-us": {"name": "Ear Cleaning"}}},
                    {"name": "雌小鬼", "i18n": {"zh-cn": {"name": "雌小鬼"}}},
                ],
                "price": 0,
                "dl_count": 10,
                "rate_average_2dp": 4.9,
                "release": "2026-01-01",
            }
            if ep in ("/api/workInfo/100001", "/api/workInfo/RJ100001")
            else [{"id": 5, "name": "UpstreamCircle", "count": 900}]
            if ep == "/api/circles/"
            else []
        )
    )

    prev_tags_cache = works_route._tags_cache
    prev_circles_cache = getattr(works_route, "_circles_cache", (0.0, []))
    works_route.invalidate_catalog_caches()
    app.dependency_overrides[get_db] = lambda: vault
    app.dependency_overrides[get_kernel] = lambda: fake_kernel
    try:
        client = TestClient(app)

        # Single-work GET /api/works/{rj_code} emits bilingual tag_items
        detail_resp = client.get("/api/works/RJ100001")
        assert detail_resp.status_code == 200
        tag_items = detail_resp.json()["tag_items"]
        assert tag_items[0]["en"] == "Ear Cleaning"
        assert tag_items[1]["en"] == "Mesugaki / Bratty"

        # GET /api/circles merges upstream and local circles
        circles_resp = client.get("/api/circles")
        assert circles_resp.status_code == 200
        circles = {c["name"]: c for c in circles_resp.json()["circles"]}
        assert circles["CircleAlpha"]["count"] == 2
        assert circles["CircleBeta"]["count"] == 1
        assert circles["UpstreamCircle"]["count"] == 900

        # SQLite-level status and favorites_only pagination filters
        unheard = client.get("/api/works/local", params={"status": "unheard"})
        assert unheard.status_code == 200
        assert [i["rj_id"] for i in unheard.json()["items"]] == ["RJ100001"]
        assert unheard.json()["total"] == 1

        in_prog = client.get("/api/works/local", params={"status": "in_progress"})
        assert in_prog.status_code == 200
        assert [i["rj_id"] for i in in_prog.json()["items"]] == ["RJ100002"]

        heard = client.get("/api/works/local", params={"status": "heard"})
        assert heard.status_code == 200
        assert heard.json()["total"] == 2
        assert {i["rj_id"] for i in heard.json()["items"]} == {"RJ100002", "RJ100003"}

        fav_in_prog = client.get("/api/works/local", params={"status": "in_progress", "favorites_only": "true"})
        assert fav_in_prog.status_code == 200
        assert fav_in_prog.json()["total"] == 1

        # Latest variant row completed (position_sec=0) overrides older position_sec=42
        vault.play_history_upsert("RJ100002", title="In Progress Work", position_sec=0.0)
        in_prog_after = client.get("/api/works/local", params={"status": "in_progress"})
        assert in_prog_after.status_code == 200
        assert in_prog_after.json()["total"] == 0

        # Deleting a local work invalidates cached circles/tags
        del_resp = client.delete("/api/works/RJ100003")
        assert del_resp.status_code == 200
        assert works_route._circles_cache == (0.0, [])
    finally:
        works_route._tags_cache = prev_tags_cache
        works_route._circles_cache = prev_circles_cache
        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(get_kernel, None)
        vault.close()


def test_local_library_facets_bilingual_tag_search_and_bug_report_redaction(tmp_path, monkeypatch):
    import main.constants as constants_mod
    from main.models import WorkMetadata
    from server.main_server import app

    vault = _create_memory_vault()
    vault.register(
        WorkMetadata(
            rj_id="RJ200001",
            title="Gentle Ear Cleaning",
            circle="CozyCircle",
            cv=["Aoi", "Rin"],
            tags=["掏耳", "ささやき"],
            price=0,
            dl_count=5,
            source_url="https://example.com",
            rating=4.9,
            release_date="2026-01-01",
            cover_url="",
        ),
        1024,
        tmp_path / "RJ200001",
    )
    vault.register(
        WorkMetadata(
            rj_id="RJ200002",
            title="Intense Drama",
            circle="DramaCircle",
            cv=["Ren"],
            tags=["颓废/背德", "ささやき"],
            price=0,
            dl_count=5,
            source_url="https://example.com",
            rating=4.2,
            release_date="2026-01-02",
            cover_url="",
        ),
        2048,
        tmp_path / "RJ200002",
    )

    fake_log = tmp_path / "singularity.log"
    fake_log.write_text(
        "2026-12-29 12:00:00 | ERROR | test:1 - Failed path C:\\Users\\secret_user\\Downloads\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(constants_mod, "LOG_FILE", fake_log)

    app.dependency_overrides[get_db] = lambda: vault
    try:
        client = TestClient(app)

        facets = client.get("/api/works/local/facets")
        assert facets.status_code == 200
        facets_json = facets.json()
        tag_map = {t["name"]: t for t in facets_json["tags"]}
        assert tag_map["耳かき"]["count"] == 1
        assert tag_map["ささやき"]["count"] == 2
        assert tag_map["颓废/背德"]["en"] == "Decadent / Immoral"
        assert tag_map["颓废/背德"]["ja"]
        assert tag_map["颓废/背德"]["zh_cn"]
        assert tag_map["颓废/背德"]["zh_tw"]
        assert tag_map["ささやき"]["ja"] == "ささやき"
        assert tag_map["ささやき"]["zh_cn"]

        # Free-text query matches CV + English tag aliases even when title differs
        cv_search = client.get("/api/works/local", params={"query": "Aoi"})
        assert cv_search.status_code == 200
        assert [i["rj_id"] for i in cv_search.json()["items"]] == ["RJ200001"]

        en_tag_search = client.get("/api/works/local", params={"query": "Decadent"})
        assert en_tag_search.status_code == 200
        assert [i["rj_id"] for i in en_tag_search.json()["items"]] == ["RJ200002"]

        # Structured tag include + exclude + CV/Circle filtering
        exc_search = client.get(
            "/api/works/local",
            params=[("tag", "ささやき"), ("exclude_tag", "Decadent / Immoral")],
        )
        assert exc_search.status_code == 200
        assert [i["rj_id"] for i in exc_search.json()["items"]] == ["RJ200001"]

        circle_search = client.get("/api/works/local", params={"circle": "DramaCircle", "cv": "Ren"})
        assert circle_search.status_code == 200
        assert [i["rj_id"] for i in circle_search.json()["items"]] == ["RJ200002"]

        # Bug report endpoint redacts Windows user directories and formats markdown snippet
        report = client.get("/api/system/logs/report")
        assert report.status_code == 200
        rjson = report.json()
        assert "secret_user" not in rjson["report_text"]
        assert "<user>" in rjson["report_text"]
        assert rjson["error_count"] == 1
        assert "<details>" in rjson["markdown_snippet"]
    finally:
        app.dependency_overrides.pop(get_db, None)
        vault.close()


def test_system_update_check_releases_list_and_graceful_shutdown(monkeypatch):
    import server.routes.system as sys_route
    from fastapi.testclient import TestClient
    from main import constants as constants_mod
    from main.updater import GitHubUpdater
    from server.main_server import app

    sys_route._clear_update_cache()

    fake_releases = [
        {
            "tag_name": "v9.9.9",
            "name": "v9.9.9 - Next Update",
            "published_at": "2026-12-30T00:00:00Z",
            "html_url": "https://github.com/takoyune/asmr.one-downloader/releases/tag/v9.9.9",
            "body": "### What's New\n- **Feature:** Release notes list",
            "draft": False,
            "prerelease": False,
            "assets": [
                {
                    "name": "asmr-one-downloader-v9.9.9.zip",
                    "browser_download_url": "https://example.invalid/asmr-one-downloader-v9.9.9.zip",
                }
            ],
        },
        {
            "tag_name": constants_mod.APP_VERSION,
            "name": f"{constants_mod.APP_VERSION} - Current",
            "published_at": "2026-12-29T00:00:00Z",
            "html_url": f"https://github.com/takoyune/asmr.one-downloader/releases/tag/{constants_mod.APP_VERSION}",
            "body": "- Current baseline",
            "draft": False,
            "prerelease": False,
            "assets": [],
        },
    ]

    monkeypatch.setattr(GitHubUpdater, "fetch_recent_releases", lambda self, limit=5: fake_releases)
    client = TestClient(app)

    res = client.get("/api/system/update-check", params={"refresh": "true"})
    assert res.status_code == 200
    payload = res.json()
    assert payload["reachable"] is True
    assert payload["has_update"] is True
    assert payload["latest_version"] == "v9.9.9"
    assert len(payload["releases"]) == 2
    assert payload["releases"][0]["is_newer"] is True
    assert payload["releases"][1]["is_current"] is True

    # Offline error reports reachable=False cleanly without claiming up-to-date
    sys_route._clear_update_cache()
    monkeypatch.setattr(GitHubUpdater, "fetch_recent_releases", lambda self, limit=5: None)
    monkeypatch.setattr(GitHubUpdater, "fetch_latest_release", lambda self: None)
    offline = client.get("/api/system/update-check", params={"refresh": "true"})
    assert offline.status_code == 200
    offline_payload = offline.json()
    assert offline_payload["reachable"] is False
    assert offline_payload["has_update"] is False
    assert offline_payload["error"]

    # Shutdown and Restart endpoints schedule process control & broadcast WS events
    scheduled_delays = []
    scheduled_restarts = []
    broadcast_events = []

    class DummyHub:
        def broadcast_threadsafe(self, event):
            broadcast_events.append(event)

    monkeypatch.setattr(sys_route, "_schedule_process_shutdown", lambda delay=0.25: scheduled_delays.append(delay))
    monkeypatch.setattr(
        sys_route,
        "_schedule_process_restart",
        lambda host, port, delay=0.25: scheduled_restarts.append((host, port, delay)),
    )
    app.dependency_overrides[sys_route.get_ws_hub] = lambda: DummyHub()
    try:
        stop_res = client.post("/api/system/shutdown")
        assert stop_res.status_code == 200
        assert stop_res.json()["status"] == "stopping"
        assert scheduled_delays == [0.25]

        restart_res = client.post("/api/system/restart")
        assert restart_res.status_code == 200
        assert restart_res.json()["status"] == "restarting"
        assert len(scheduled_restarts) == 1
        assert scheduled_restarts[0][2] == 0.25
        assert broadcast_events == [
            {"type": "server_shutting_down"},
            {"type": "server_restarting"},
        ]
    finally:
        app.dependency_overrides.pop(sys_route.get_ws_hub, None)
        sys_route._clear_update_cache()


def test_dlsite_parser_cache_and_endpoint(monkeypatch):
    import server.routes.works as works_route
    from main.dlsite import normalize_dlsite_locale, parse_dlsite_product_payload
    from server.main_server import app

    assert normalize_dlsite_locale("en") == "en_US"
    assert normalize_dlsite_locale("ja") == "ja_JP"
    assert normalize_dlsite_locale("zh-CN") == "zh_CN"
    assert normalize_dlsite_locale("zh-TW") == "zh_TW"

    parsed = parse_dlsite_product_payload(
        "RJ0123456",
        site="maniax",
        locale="en",
        product_json=[
            {
                "work_name": "<b>Ear Cleaning <script>alert(1)</script>Session</b>",
                "maker_name": "Studio Test",
                "series_name": "Sleep Series",
                "age_category_string": "R18",
                "work_type_string": "Voice / ASMR",
                "regist_date": "2026-03-14 00:00:00",
                "price": 1320,
                "official_price": 1650,
                "discount_rate": 20,
                "rate_average_2dp": 4.92,
                "rate_count": 48,
                "dl_count": 1200,
                "intro_s": "Warm <i>binaural</i> whisper.",
                "genres": [{"name": "Ear Cleaning"}, {"name": "Whispering"}],
                "cregit": {"voice_by": [{"name": "CV Alpha"}]},
                "image_main": {"url": "//img.dlsite.jp/modpub/images2/work/doujin/RJ0123000/RJ0123456_img_main.jpg"},
                "image_samples": [
                    {"url": "//img.dlsite.jp/modpub/images2/work/doujin/RJ0123000/RJ0123456_img_smp1.jpg"},
                    {"url": "javascript:alert(1)"},
                    {"url": "https://evil.example.com/bad.jpg"},
                ],
            }
        ],
        ajax_json={"RJ0123456": {"price": 990, "discount_rate": 40}},
    )
    assert parsed is not None
    assert parsed["locale"] == "en_US"
    assert parsed["title"] == "Ear Cleaning alert(1)Session"
    assert parsed["intro"] == "Warm binaural whisper."
    assert parsed["series"] == "Sleep Series"
    assert parsed["price"] == 990
    assert parsed["discount_rate"] == 40
    assert parsed["genres"] == ["Ear Cleaning", "Whispering"]
    assert parsed["cv"] == ["CV Alpha"]
    assert parsed["cover_url"] == "https://img.dlsite.jp/modpub/images2/work/doujin/RJ0123000/RJ0123456_img_main.jpg"
    assert parsed["sample_images"] == [
        "https://img.dlsite.jp/modpub/images2/work/doujin/RJ0123000/RJ0123456_img_smp1.jpg"
    ]

    vault = _create_memory_vault()
    calls = []

    async def fake_fetch_dlsite(work_code: str, *, locale=None, proxy=None, timeout=20):
        calls.append((work_code, locale))
        if work_code == "RJ999999":
            return None
        return {
            **parsed,
            "work_code": work_code,
            "locale": normalize_dlsite_locale(locale),
            "cached": False,
        }

    monkeypatch.setattr(works_route, "fetch_dlsite_work_info", fake_fetch_dlsite)
    app.dependency_overrides[get_db] = lambda: vault
    try:
        client = TestClient(app)

        first = client.get("/api/works/RJ0123456/dlsite", params={"locale": "zh-CN"})
        assert first.status_code == 200
        assert first.json()["locale"] == "zh_CN"
        assert first.json()["cached"] is False
        assert len(calls) == 1

        # Second call hits SQLite dlsite_cache
        second = client.get("/api/works/RJ0123456/dlsite", params={"locale": "zh-CN"})
        assert second.status_code == 200
        assert second.json()["cached"] is True
        assert len(calls) == 1

        # refresh=true bypasses cache
        third = client.get("/api/works/RJ0123456/dlsite", params={"locale": "zh-CN", "refresh": "true"})
        assert third.status_code == 200
        assert third.json()["cached"] is False
        assert len(calls) == 2

        # Missing product returns structured 404 not_found
        missing = client.get("/api/works/RJ999999/dlsite")
        assert missing.status_code == 404
        assert missing.json()["error"]["code"] == "not_found"
    finally:
        app.dependency_overrides.pop(get_db, None)
        vault.close()


def test_settings_null_dns_save_and_mirror_up_status(tmp_path, monkeypatch):
    import main.config as config_mod
    from main.config import ConfigManager
    from main.network import NetworkDiagnostics
    from server.main_server import app

    monkeypatch.setattr(config_mod, "CONFIG_FILE", tmp_path / "config.json")
    cfg = ConfigManager()

    async def fake_latencies(proxy=None, dns=None):
        return [
            ("https://api.asmr-300.com", 0.155, None, None),
            ("https://api.asmr-200.com", float("inf"), "Timeout", "UP"),
        ]

    monkeypatch.setattr(NetworkDiagnostics, "get_all_latencies", fake_latencies)
    app.dependency_overrides[get_config] = lambda: cfg
    try:
        client = TestClient(app)

        # Issue #12: saving preferences with dns=None succeeds cleanly instead of 422
        payload = client.get("/api/settings").json()
        payload["dns"] = None
        save_resp = client.post("/api/settings", json=payload)
        assert save_resp.status_code == 200
        assert save_resp.json()["dns"] == ""

        # Issue #10: healthy live probe reports UP without UNKNOWN; local failure reports DOWN even if UptimeRobot says UP
        mirrors = client.get("/api/mirrors")
        assert mirrors.status_code == 200
        rows = {m["url"]: m for m in mirrors.json()}
        assert rows["https://api.asmr-300.com"]["status"] == "UP"
        assert rows["https://api.asmr-300.com"]["latency_ms"] == 155
        assert rows["https://api.asmr-200.com"]["status"] == "DOWN"
        assert rows["https://api.asmr-200.com"]["error"] == "Timeout"

        # Issue #10 follow-up: Find Fastest refreshes mirror rows even when all mirrors fail
        async def all_down_latencies(proxy=None, dns=None):
            return [
                ("https://api.asmr-300.com", float("inf"), "Timeout", None),
                ("https://api.asmr-200.com", float("inf"), "Connection Refused", "UP"),
            ]

        monkeypatch.setattr(NetworkDiagnostics, "get_all_latencies", all_down_latencies)
        select_down = client.post("/api/mirrors/select-fastest")
        assert select_down.status_code == 200
        select_payload = select_down.json()
        assert select_payload["status"] == "error"
        assert [m["status"] for m in select_payload["mirrors"]] == ["DOWN", "DOWN"]
        assert select_payload["mirrors"][1]["error"] == "Connection Refused"
    finally:
        app.dependency_overrides.pop(get_config, None)


def test_system_logs_filter_finds_errors_across_large_log(tmp_path, monkeypatch):
    import main.constants as constants_mod
    from server.main_server import app

    fake_log = tmp_path / "singularity.log"
    lines = [
        "2026-12-29 18:00:00 | ERROR    | main:10 - Boom error",
        "Traceback (most recent call last):",
        "  File 'main/app.py', line 42, in run",
    ]
    # Append >150 KB of INFO lines after the error (beyond old 100 KB tail cap)
    lines.extend([f"2026-12-29 18:01:00 | INFO     | worker:{i} - {'x' * 120}" for i in range(1200)])
    fake_log.write_text("\n".join(lines) + "\n", encoding="utf-8")
    monkeypatch.setattr(constants_mod, "LOG_FILE", fake_log)

    client = TestClient(app)
    resp = client.get("/api/system/logs", params={"lines": 50, "level": "ERROR"})
    assert resp.status_code == 200
    out = resp.json()["lines"]
    assert len(out) == 3
    assert "Boom error" in out[0]
    assert "Traceback" in out[1]


def test_dlsite_geo_blocked_detection_and_endpoint_message(monkeypatch):
    import server.routes.works as works_route
    from main.dlsite import DLsiteGeoBlockedError, is_dlsite_geo_blocked_html
    from server.main_server import app

    assert is_dlsite_geo_blocked_html(
        '<div class="error_container"><div class="error_box_inner">'
        "This product is not available in your country or region.</div></div>"
    ) is True
    assert is_dlsite_geo_blocked_html('<div itemprop="description">Normal text</div>') is False

    vault = _create_memory_vault()

    async def fake_geo_blocked(work_code: str, *, locale=None, proxy=None, timeout=20):
        raise DLsiteGeoBlockedError(work_code)

    monkeypatch.setattr(works_route, "fetch_dlsite_work_info", fake_geo_blocked)
    app.dependency_overrides[get_db] = lambda: vault
    try:
        client = TestClient(app)
        resp = client.get("/api/works/RJ01670872/dlsite", params={"locale": "en"})
        assert resp.status_code == 404
        body = resp.json()
        assert body["error"]["code"] == "not_found"
        assert "geo-restricted" in body["error"]["message"].lower()
    finally:
        app.dependency_overrides.pop(get_db, None)
        vault.close()








