import os
import io
import zipfile
import pytest
from unittest.mock import MagicMock, patch
from pathlib import Path
from tempfile import TemporaryDirectory
from main.updater import GitHubUpdater

def test_zip_slip_protection():
    updater = GitHubUpdater()
    
    with TemporaryDirectory() as tmp_target_dir:
        target_path = Path(tmp_target_dir)
        
        # Create a zip with path traversal member
        zip_buffer = io.BytesIO()
        with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
            zip_file.writestr("../malicious.py", "print('hacked')")
            zip_file.writestr("safe_file.txt", "safe content")
            
        zip_bytes = zip_buffer.getvalue()
        
        with patch("urllib.request.urlopen") as mock_urlopen:
            mock_resp = MagicMock()
            mock_resp.read.side_effect = [zip_bytes, b""]
            mock_urlopen.return_value.__enter__.return_value = mock_resp
            
            success = updater.perform_self_update("http://example.com/update.zip", target_dir=target_path)
            
            assert success is True
            # Safe file should exist
            assert (target_path / "safe_file.txt").exists()
            # Malicious file should NOT be written outside target dir
            assert not (target_path.parent / "malicious.py").exists()

def test_corrupt_zip_integrity_check():
    updater = GitHubUpdater()
    
    with TemporaryDirectory() as tmp_target_dir:
        target_path = Path(tmp_target_dir)
        
        # Create a compressed zip archive
        zip_buffer = io.BytesIO()
        with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
            zip_file.writestr("test.txt", "some content to compress for CRC verification")
        
        raw_bytes = bytearray(zip_buffer.getvalue())
        # Tamper with the compressed file payload to force a CRC mismatch
        if len(raw_bytes) > 50:
            raw_bytes[45] ^= 0xFF
            raw_bytes[46] ^= 0xFF
            
        with patch("urllib.request.urlopen") as mock_urlopen:
            mock_resp = MagicMock()
            mock_resp.read.side_effect = [bytes(raw_bytes), b""]
            mock_urlopen.return_value.__enter__.return_value = mock_resp
            
            # Should fail due to corrupt zip integrity check
            success = updater.perform_self_update("http://example.com/update.zip", target_dir=target_path)
            assert success is False


def test_orchestrator_archive_extraction_blocks_zip_slip(tmp_path):
    from main.config import ConfigManager, ConfigSchema
    from main.orchestrator import Orchestrator

    cfg = ConfigManager(ConfigSchema(output_dir=str(tmp_path), auto_extract_archives=True))
    orc = Orchestrator(MagicMock(), cfg, MagicMock())

    work_dir = tmp_path / "RJ012345"
    work_dir.mkdir()
    archive_path = work_dir / "malicious.zip"
    with zipfile.ZipFile(archive_path, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("../../escaped.txt", "pwned")
        zf.writestr("safe.txt", "ok")

    orc._extract_and_flatten_archive(archive_path)

    assert not (tmp_path / "escaped.txt").exists()
    assert not (work_dir / "escaped.txt").exists()
    assert not (work_dir / "malicious" / "safe.txt").exists()


def test_select_release_zip_url_prefers_release_zip_asset():
    data = {
        "tag_name": "v2.0.0",
        "zipball_url": "https://api.github.com/repos/takoyune/asmr.one-downloader/zipball/v2.0.0",
        "assets": [
            {"name": "checksums.txt", "browser_download_url": "https://example.com/checksums.txt"},
            {
                "name": "asmr-one-downloader-v2.0.0.zip",
                "browser_download_url": "https://github.com/takoyune/asmr.one-downloader/releases/download/v2.0.0/asmr-one-downloader-v2.0.0.zip",
            },
        ],
    }
    url = GitHubUpdater.select_release_zip_url(data, "takoyune/asmr.one-downloader", "v2.0.0")
    assert url.endswith("asmr-one-downloader-v2.0.0.zip")


def test_perform_self_update_backups_and_protects_user_data(tmp_path):
    (tmp_path / "config.json").write_text('{"output_dir": "Custom"}', encoding="utf-8")
    (tmp_path / "history.db").write_bytes(b"sqlite-original")

    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("pkg/config.json", '{"output_dir": "Overwritten"}')
        zf.writestr("pkg/history.db", b"corrupt")
        zf.writestr("pkg/web/dist/index.html", "<html>v2</html>")

    with patch("urllib.request.urlopen") as mock_urlopen:
        mock_resp = MagicMock()
        mock_resp.read.side_effect = [zip_buffer.getvalue(), b""]
        mock_urlopen.return_value.__enter__.return_value = mock_resp

        updater = GitHubUpdater()
        assert updater.perform_self_update("https://example.com/release.zip", target_dir=tmp_path) is True

    assert '"Custom"' in (tmp_path / "config.json").read_text(encoding="utf-8")
    assert (tmp_path / "history.db").read_bytes() == b"sqlite-original"
    assert (tmp_path / "web" / "dist" / "index.html").read_text(encoding="utf-8") == "<html>v2</html>"
    backups = list((tmp_path / ".update_backup").glob("*/config.json"))
    assert len(backups) == 1
    assert '"Custom"' in backups[0].read_text(encoding="utf-8")


def test_cli_update_check_exits_cleanly_when_up_to_date():
    import importlib.util
    from typer.testing import CliRunner
    from main.constants import APP_VERSION

    main_path = Path(__file__).resolve().parent.parent / "main.py"
    spec = importlib.util.spec_from_file_location("asmr_cli_main_updater_test", main_path)
    assert spec is not None and spec.loader is not None
    cli_mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(cli_mod)

    runner = CliRunner()
    with patch("main.updater.GitHubUpdater.check_for_updates", return_value=(False, APP_VERSION, "Notes", "https://example.com/r.zip")):
        result = runner.invoke(cli_mod.app, ["update", "--check"], env={"NO_COLOR": "1", "TERM": "dumb"})

    assert result.exit_code == 0
    assert APP_VERSION in result.output
