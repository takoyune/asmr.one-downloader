from pathlib import Path
from unittest.mock import patch
import verify


def test_verify_rapidfuzz_does_not_touch_live_db(tmp_path):
    runner = verify.TestRunner()
    fake_db = tmp_path / "should_not_exist.db"
    with patch("main.db.DB_FILE", fake_db):
        runner.run_rapidfuzz_tests()

    assert not fake_db.exists()
    assert runner.total_failed == 0


def test_verify_does_not_reference_missing_find_fastest_mirror():
    verify_src = Path("verify.py").read_text(encoding="utf-8")
    assert "find_fastest_mirror" not in verify_src
