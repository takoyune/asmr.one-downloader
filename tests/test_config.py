import os
import json
import pytest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from main.config import ConfigManager, ConfigSchema

def test_config_defaults_and_roundtrip():
    with TemporaryDirectory() as tmpdir:
        tmp_config_file = Path(tmpdir) / "config.json"
        
        with patch("main.config.CONFIG_FILE", tmp_config_file):
            # Test default creation
            cfg = ConfigManager.load()
            assert cfg.max_concurrent == 3
            assert cfg.auto_extract_archives is True
            assert tmp_config_file.exists()
            
            # Modify and save
            cfg.max_concurrent = 8
            cfg.proxy = "http://127.0.0.1:8080"
            cfg.save()
            
            # Reload and verify round-trip
            reloaded = ConfigManager.load()
            assert reloaded.max_concurrent == 8
            assert reloaded.proxy == "http://127.0.0.1:8080"
            assert reloaded.auto_extract_archives is True

def test_config_migration_new_keys():
    with TemporaryDirectory() as tmpdir:
        tmp_config_file = Path(tmpdir) / "config.json"
        # Legacy config missing new schema keys
        legacy_data = {
            "output_dir": "OldDownloads",
            "max_concurrent": 2
        }
        with open(tmp_config_file, "w", encoding="utf-8") as f:
            json.dump(legacy_data, f)
            
        with patch("main.config.CONFIG_FILE", tmp_config_file):
            cfg = ConfigManager.load()
            assert str(cfg.output_dir) == "OldDownloads"
            assert cfg.max_concurrent == 2
            # Should have populated missing schema defaults
            assert cfg.segmented_download_chunks == 4
            assert cfg.auto_extract_archives is True
            
            # Verify file was updated with new schema fields
            with open(tmp_config_file, "r", encoding="utf-8") as f:
                saved_data = json.load(f)
            assert "segmented_download_chunks" in saved_data

def test_aria2_config_defaults():
    cfg = ConfigManager()
    assert cfg.use_aria2 is True
    assert cfg.aria2_connections == 16
    assert cfg.aria2_split == 16
    assert cfg.aria2_min_split_size == "1M"

def test_aria2_config_custom_values():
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


def test_translation_config_defaults_and_custom_values():
    default_cfg = ConfigManager()
    assert default_cfg.translate_target_lang == "en"
    assert default_cfg.translate_cjk_only is True
    assert default_cfg.translate_fields == ["title", "circle", "tracks"]
    assert default_cfg.translate_auto_page is False

    schema = ConfigSchema(
        translate_target_lang="zh-TW",
        translate_cjk_only=False,
        translate_fields=["title", "tags", "cv"],
        translate_auto_page=True,
    )
    custom_cfg = ConfigManager(schema)
    assert custom_cfg.translate_target_lang == "zh-TW"
    assert custom_cfg.translate_cjk_only is False
    assert custom_cfg.translate_fields == ["title", "tags", "cv"]
    assert custom_cfg.translate_auto_page is True


