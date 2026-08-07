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
