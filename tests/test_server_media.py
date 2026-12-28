import sqlite3
from pathlib import Path
from unittest.mock import patch

import pytest

pytest.importorskip("server.main_server")

from fastapi.testclient import TestClient

from main.db import LibraryVault
from main.models import WorkMetadata
from server.deps import get_db
from server.errors import BadRequestError, ForbiddenError
from server.main_server import app
from server.media_utils import (
    build_local_file_tree,
    classify_media_type,
    find_companion_lyrics,
    parse_lyrics_entries,
    resolve_safe_work_path,
)


def _make_meta(rj_id: str, title: str) -> WorkMetadata:
    return WorkMetadata(
        rj_id=rj_id,
        title=title,
        circle="TestCircle",
        cv=[],
        tags=[],
        price=0,
        dl_count=0,
        source_url="",
        rating=0.0,
        release_date="",
        cover_url="",
    )


def _create_memory_vault() -> LibraryVault:
    vault = LibraryVault.__new__(LibraryVault)
    vault.conn = sqlite3.connect(":memory:", check_same_thread=False)
    vault.conn.row_factory = sqlite3.Row
    vault._summary_cache_time = 0.0
    vault._summary_cache = (0, 0)
    vault._init_schema()
    return vault


@pytest.fixture
def media_env(tmp_path: Path):
    work_dir = tmp_path / "RJ012345"
    sub_dir = work_dir / "Track 02"
    plain_dir = work_dir / "Extras"
    sub_dir.mkdir(parents=True)
    plain_dir.mkdir(parents=True)

    (work_dir / "01.mp3").write_bytes(b"0123456789ABCDEFGHIJKLMNOPQRST")  # 30 bytes
    (work_dir / "01.lrc").write_text(
        "[00:00.00]Hello\n[00:02.50]World\n", encoding="utf-8"
    )
    (plain_dir / "02.mp3").write_bytes(b"NO_LYRICS_AUDIO_DATA")
    (work_dir / "cover.jpg").write_bytes(b"\xff\xd8\xff\xe0JPEG")
    (work_dir / "bonus.mp4").write_bytes(b"\x00\x00\x00\x18ftypmp42")
    (work_dir / "readme.txt").write_text("track notes", encoding="utf-8")
    (work_dir / "archive.bin").write_bytes(b"\x01\x02\x03")
    (sub_dir / "10.flac").write_bytes(b"fLaC123456")
    (sub_dir / "10.vtt").write_text(
        "WEBVTT\n\n00:00:01.000 --> 00:00:03.500\nSubtitled line\n",
        encoding="utf-8",
    )

    vault = _create_memory_vault()
    meta = _make_meta("RJ012345", "Test Media Work")
    vault.register(meta, 1024, work_dir)

    app.dependency_overrides[get_db] = lambda: vault
    try:
        yield vault, work_dir
    finally:
        app.dependency_overrides.clear()
        vault.close()


def test_resolve_safe_work_path_blocks_traversal_and_absolute(tmp_path: Path):
    work_root = tmp_path / "RJ012345"
    work_root.mkdir()
    target = work_root / "01.mp3"
    target.write_bytes(b"abc")

    assert resolve_safe_work_path(work_root, "01.mp3") == target.resolve()

    for bad_rel in [
        "../../secret.txt",
        "../outside",
        "/etc/passwd",
        r"C:\Windows\win.ini",
        r"\\server\share\file.txt",
    ]:
        with pytest.raises((ForbiddenError, BadRequestError)):
            resolve_safe_work_path(work_root, bad_rel)

    with pytest.raises(BadRequestError):
        resolve_safe_work_path(work_root, "")


def test_classify_media_type():
    assert classify_media_type(Path("a.MP3")) == "audio"
    assert classify_media_type(Path("b.flac")) == "audio"
    assert classify_media_type(Path("c.webp")) == "image"
    assert classify_media_type(Path("d.mp4")) == "video"
    assert classify_media_type(Path("e.lrc")) == "text"
    assert classify_media_type(Path("f.vtt")) == "text"
    assert classify_media_type(Path("g.pdf")) == "text"
    assert classify_media_type(Path("h.bin")) == "other"


def test_work_files_tree_and_counts(media_env):
    _vault, work_dir = media_env
    client = TestClient(app)

    resp = client.get("/api/works/RJ012345/files")
    assert resp.status_code == 200
    payload = resp.json()

    assert payload["rj_id"] == "RJ012345"
    assert payload["local_path"] == str(work_dir)
    assert payload["counts"] == {
        "audio": 3,   # 01.mp3, Extras/02.mp3, Track 02/10.flac
        "image": 1,   # cover.jpg
        "video": 1,   # bonus.mp4
        "text": 3,    # 01.lrc, readme.txt, Track 02/10.vtt
        "other": 1,   # archive.bin
    }

    tree = payload["tree"]
    folders = {n["name"]: n for n in tree if n["type"] == "folder"}
    assert list(folders.keys()) == ["Extras", "Track 02"]
    assert folders["Extras"]["children"][0]["has_lyrics"] is False
    assert folders["Track 02"]["children"][0]["has_lyrics"] is True

    root_files = {n["rel_path"]: n for n in tree if n["type"] != "folder"}
    assert root_files["01.mp3"]["has_lyrics"] is True


def test_media_stream_full_range_invalid_and_traversal(media_env):
    client = TestClient(app)

    # Full 200 response
    full = client.get("/api/media/stream", params={"work_code": "RJ012345", "rel_path": "01.mp3"})
    assert full.status_code == 200
    assert full.headers.get("accept-ranges") == "bytes"
    assert full.content == b"0123456789ABCDEFGHIJKLMNOPQRST"

    # Partial 206 Range response
    partial = client.get(
        "/api/media/stream",
        params={"work_code": "RJ012345", "rel_path": "01.mp3"},
        headers={"Range": "bytes=0-9"},
    )
    assert partial.status_code == 206
    assert partial.content == b"0123456789"
    assert partial.headers.get("accept-ranges") == "bytes"
    assert partial.headers.get("content-range") == "bytes 0-9/30"
    assert partial.headers.get("content-length") == "10"

    # Suffix Range response
    suffix = client.get(
        "/api/media/stream",
        params={"work_code": "RJ012345", "rel_path": "01.mp3"},
        headers={"Range": "bytes=-5"},
    )
    assert suffix.status_code == 206
    assert suffix.content == b"PQRST"
    assert suffix.headers.get("content-range") == "bytes 25-29/30"

    # Unsatisfiable 416 Range response
    invalid_range = client.get(
        "/api/media/stream",
        params={"work_code": "RJ012345", "rel_path": "01.mp3"},
        headers={"Range": "bytes=99999-"},
    )
    assert invalid_range.status_code == 416
    assert invalid_range.json()["error"]["code"] == "range_not_satisfiable"

    # Path traversal blocked with 403
    escape = client.get(
        "/api/media/stream",
        params={"work_code": "RJ012345", "rel_path": "../../escape.txt"},
    )
    assert escape.status_code == 403
    assert escape.json()["error"]["code"] == "forbidden"


def test_media_lyrics_lrc_vtt_and_missing(media_env, tmp_path: Path):
    vault, _work_dir = media_env
    client = TestClient(app)

    # Discovers 01.lrc for 01.mp3
    lrc_resp = client.get(
        "/api/media/lyrics",
        params={"work_code": "RJ012345", "rel_path": "01.mp3"},
    )
    assert lrc_resp.status_code == 200
    assert lrc_resp.json() == {
        "found": True,
        "source_file": "01.lrc",
        "lines": [
            {"ms": 0, "text": "Hello"},
            {"ms": 2500, "text": "World"},
        ],
    }

    # Discovers Track 02/10.vtt for Track 02/10.flac
    vtt_resp = client.get(
        "/api/media/lyrics",
        params={"work_code": "RJ012345", "rel_path": "Track 02/10.flac"},
    )
    assert vtt_resp.status_code == 200
    assert vtt_resp.json() == {
        "found": True,
        "source_file": "Track 02/10.vtt",
        "lines": [
            {"ms": 1000, "text": "Subtitled line"},
        ],
    }

    # Missing lyrics returns found=False
    missing_resp = client.get(
        "/api/media/lyrics",
        params={"work_code": "RJ012345", "rel_path": "Extras/02.mp3"},
    )
    assert missing_resp.status_code == 200
    assert missing_resp.json() == {"found": False, "source_file": None, "lines": []}

    # Double-extension .mp3.lrc and stripped numeric ID DB fallback
    double_dir = tmp_path / "099999"
    double_dir.mkdir()
    audio_file = double_dir / "track.mp3"
    audio_file.write_bytes(b"MP3")
    (double_dir / "track.mp3.lrc").write_text("[00:01.00]Double ext\n", encoding="utf-8")
    vault.register(_make_meta("099999", "Numeric Key"), 3, double_dir)

    assert find_companion_lyrics(audio_file, double_dir) == double_dir / "track.mp3.lrc"
    assert parse_lyrics_entries(double_dir / "track.mp3.lrc") == [{"ms": 1000, "text": "Double ext"}]

    fallback_resp = client.get(
        "/api/media/lyrics",
        params={"work_code": "RJ099999", "rel_path": "track.mp3"},
    )
    assert fallback_resp.status_code == 200
    assert fallback_resp.json()["found"] is True
    assert fallback_resp.json()["source_file"] == "track.mp3.lrc"


def test_open_folder_loopback_guard(media_env):
    _vault, work_dir = media_env

    # Non-loopback client IP must be rejected with 403
    remote_client = TestClient(app, client=("192.168.1.50", 50000))
    denied = remote_client.post("/api/works/RJ012345/open-folder")
    assert denied.status_code == 403
    assert denied.json()["error"]["code"] == "forbidden"

    # Loopback client IP succeeds and invokes OS opener
    local_client = TestClient(app, client=("127.0.0.1", 50000))
    with patch("server.routes.media.open_directory_in_os") as mock_open:
        ok = local_client.post("/api/works/RJ012345/open-folder")
        assert ok.status_code == 200
        assert ok.json()["status"] == "ok"
        mock_open.assert_called_once_with(work_dir)


def test_media_work_not_found_and_invalid_code(media_env):
    client = TestClient(app)

    not_found = client.get("/api/works/RJ888888/files")
    assert not_found.status_code == 404
    assert not_found.json()["error"]["code"] == "not_found"

    bad_code = client.get("/api/works/NOT_A_CODE/files")
    assert bad_code.status_code == 400
    assert bad_code.json()["error"]["code"] == "bad_request"


def test_build_local_file_tree_skips_escaping_and_cyclic_symlinks(tmp_path: Path, monkeypatch):
    work_root = tmp_path / "RJ012345"
    work_root.mkdir()
    outside_dir = tmp_path / "outside"
    outside_dir.mkdir()
    (outside_dir / "secret.mp3").write_bytes(b"SECRET")
    outside_file = tmp_path / "secret.txt"
    outside_file.write_text("secret", encoding="utf-8")

    safe_audio = work_root / "01.mp3"
    safe_audio.write_bytes(b"SAFE")
    escape_dir = work_root / "escape_dir"
    escape_dir.mkdir()
    cycle_dir = work_root / "cycle_dir"
    cycle_dir.mkdir()
    escape_file = work_root / "escape_file.txt"
    escape_file.write_text("x", encoding="utf-8")
    broken_stat_file = work_root / "unreadable.mp3"
    broken_stat_file.write_bytes(b"DATA")

    orig_resolve = Path.resolve
    orig_stat = Path.stat

    def fake_resolve(self: Path, strict: bool = False) -> Path:
        if self == escape_dir:
            return outside_dir.resolve()
        if self == cycle_dir:
            return work_root.resolve()
        if self == escape_file:
            return outside_file.resolve()
        return orig_resolve(self, strict=strict)

    def fake_stat(self: Path, *, follow_symlinks: bool = True):
        if self == broken_stat_file:
            raise OSError("Simulated stat failure")
        return orig_stat(self, follow_symlinks=follow_symlinks)

    monkeypatch.setattr(Path, "resolve", fake_resolve)
    monkeypatch.setattr(Path, "stat", fake_stat)

    tree, counts = build_local_file_tree(work_root)
    assert counts == {"audio": 1, "image": 0, "video": 0, "text": 0, "other": 0}
    assert [node["name"] for node in tree] == ["01.mp3"]


def test_media_range_case_insensitive_and_missing_lyrics_target(media_env):
    client = TestClient(app)

    partial = client.get(
        "/api/media/stream",
        params={"work_code": "RJ012345", "rel_path": "01.mp3"},
        headers={"Range": "Bytes=0-4"},
    )
    assert partial.status_code == 206
    assert partial.content == b"01234"

    missing_target = client.get(
        "/api/media/lyrics",
        params={"work_code": "RJ012345", "rel_path": "nonexistent.mp3"},
    )
    assert missing_target.status_code == 200
    assert missing_target.json() == {"found": False, "source_file": None, "lines": []}


def test_media_stream_head_and_unsafe_html_headers(media_env):
    _vault, work_dir = media_env
    (work_dir / "note.html").write_text("<h1>Hello</h1>", encoding="utf-8")
    client = TestClient(app)

    head_resp = client.head(
        "/api/media/stream",
        params={"work_code": "RJ012345", "rel_path": "01.mp3"},
    )
    assert head_resp.status_code == 200
    assert head_resp.headers.get("x-content-type-options") == "nosniff"

    html_resp = client.get(
        "/api/media/stream",
        params={"work_code": "RJ012345", "rel_path": "note.html"},
    )
    assert html_resp.status_code == 200
    assert html_resp.headers.get("x-content-type-options") == "nosniff"
    assert "attachment" in (html_resp.headers.get("content-disposition") or "")


def test_online_stream_tree_proxy_lyrics_and_play_history(media_env):
    from unittest.mock import AsyncMock, MagicMock
    from server.deps import get_kernel

    client = TestClient(app)

    # 1. Play history endpoints
    save_resp = client.post(
        "/api/history/play",
        json={
            "rj_id": "RJ012345",
            "title": "Test Work",
            "cover_url": "https://api.asmr-200.com/cover.jpg",
            "track_path": "SEあり/01.wav",
            "track_title": "01.wav",
            "position_sec": 42.5,
        },
    )
    assert save_resp.status_code == 200
    hist_resp = client.get("/api/history/play")
    assert hist_resp.status_code == 200
    items = hist_resp.json()["items"]
    assert len(items) == 1
    assert items[0]["track_path"] == "SEあり/01.wav"
    assert items[0]["position_sec"] == 42.5

    # 2. Online stream tree & tracks?mode=stream
    fake_kernel = MagicMock()
    sample_tracks = [
        {
            "type": "folder",
            "title": "SEあり",
            "children": [
                {
                    "type": "audio",
                    "title": "01.wav",
                    "mediaStreamUrl": "https://api.asmr-200.com/stream/01.wav",
                    "streamLowQualityUrl": "https://api.asmr-200.com/stream/01.m4a",
                    "duration": 120.0,
                    "size": 1000,
                }
            ],
        },
        {
            "type": "folder",
            "title": "字幕",
            "children": [
                {
                    "type": "text",
                    "title": "01.lrc",
                    "mediaDownloadUrl": "https://api.asmr-200.com/dl/01.lrc",
                    "size": 50,
                }
            ],
        },
    ]

    async def fake_fetch(endpoint, params=None):
        if "workInfo" in endpoint:
            return {"id": 12345, "source_id": "RJ012345", "title": "Test Media Work"}
        if "tracks" in endpoint:
            return sample_tracks
        return None

    fake_kernel.fetch = AsyncMock(side_effect=fake_fetch)

    async def fake_stream(url, headers=None):
        resp = MagicMock()
        resp.close = MagicMock()
        url_str = str(url)
        if "01.lrc" in url_str:
            resp.status = 200
            resp.headers = {"Content-Type": "text/plain"}
            # Shift-JIS encoded LRC
            sjis_bytes = "[00:01.00]こんにちは\n".encode("cp932")
            resp.read = AsyncMock(return_value=sjis_bytes)
        else:
            is_range = bool(headers and "Range" in headers)
            resp.status = 206 if is_range else 200
            resp.headers = {
                "Content-Type": "audio/wav",
                "Content-Length": "4" if is_range else "8",
                "Accept-Ranges": "bytes",
            }
            if is_range:
                resp.headers["Content-Range"] = "bytes 0-3/8"

            async def _iter_chunked(_size):
                yield b"RIFF" if is_range else b"RIFFWAVE"

            resp.content.iter_chunked = _iter_chunked
        return resp

    fake_kernel.stream = fake_stream
    app.dependency_overrides[get_kernel] = lambda: fake_kernel
    try:
        tree_resp = client.get("/api/works/RJ012345/stream-tree")
        assert tree_resp.status_code == 200
        tree_data = tree_resp.json()
        assert tree_data["source"] == "online"
        assert tree_data["counts"]["audio"] == 1
        audio_node = tree_data["tree"][0]["children"][0]
        assert audio_node["has_lyrics"] is True
        assert audio_node["lyrics_url"] == "https://api.asmr-200.com/dl/01.lrc"

        mode_resp = client.get("/api/works/RJ012345/tracks", params={"mode": "stream"})
        assert mode_resp.status_code == 200
        assert isinstance(mode_resp.json(), list)
        assert mode_resp.json()[0]["name"] == "SEあり"

        # Forbidden host blocked by allowlist
        bad_proxy = client.get("/api/media/proxy", params={"url": "https://evil.example.com/a.mp3"})
        assert bad_proxy.status_code == 403

        # Valid proxy 200 & 206 Range
        ok_proxy = client.get(
            "/api/media/proxy",
            params={"url": "https://api.asmr-200.com/stream/01.wav"},
        )
        assert ok_proxy.status_code == 200
        assert ok_proxy.content == b"RIFFWAVE"

        range_proxy = client.get(
            "/api/media/proxy",
            params={"url": "https://api.asmr-200.com/stream/01.wav"},
            headers={"Range": "bytes=0-3"},
        )
        assert range_proxy.status_code == 206
        assert range_proxy.content == b"RIFF"

        # Online Shift-JIS lyrics decoding
        lyr_resp = client.get(
            "/api/media/online-lyrics",
            params={"url": "https://api.asmr-200.com/dl/01.lrc"},
        )
        assert lyr_resp.status_code == 200
        lyr_data = lyr_resp.json()
        assert lyr_data["found"] is True
        assert lyr_data["lines"] == [{"ms": 1000, "text": "こんにちは"}]
    finally:
        app.dependency_overrides.pop(get_kernel, None)


def test_play_history_toggle_and_is_played_flag(media_env):
    client = TestClient(app)

    initial = client.get("/api/works/local")
    assert initial.status_code == 200
    assert initial.json()["items"][0]["rj_id"] == "RJ012345"
    assert initial.json()["items"][0]["is_played"] is False

    mark_resp = client.post(
        "/api/history/play",
        json={
            "rj_id": "RJ012345",
            "title": "Test Media Work",
            "cover_url": "",
            "track_path": "",
            "track_title": "Manual mark",
            "position_sec": 0.0,
        },
    )
    assert mark_resp.status_code == 200
    assert mark_resp.json()["is_played"] is True

    after_mark = client.get("/api/works/local")
    assert after_mark.status_code == 200
    assert after_mark.json()["items"][0]["is_played"] is True

    del_resp = client.delete("/api/history/play/RJ012345")
    assert del_resp.status_code == 200
    assert del_resp.json()["is_played"] is False

    hist_after = client.get("/api/history/play")
    assert hist_after.status_code == 200
    assert hist_after.json()["items"] == []

    after_unmark = client.get("/api/works/local")
    assert after_unmark.status_code == 200
    assert after_unmark.json()["items"][0]["is_played"] is False


