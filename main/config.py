import json
import logging
from pathlib import Path
from typing import List, Optional
from pydantic import BaseModel, Field, ValidationError, field_validator

from main.constants import HOSTNAME_MIRRORS, CONFIG_FILE

class ConfigSchema(BaseModel):
    output_dir: str = Field(default="Downloads")
    max_concurrent: int = Field(default=3, gt=0, le=20)
    proxy: Optional[str] = Field(default=None)
    mirror: str = Field(default=HOSTNAME_MIRRORS[0])
    tag_audio: bool = Field(default=True)
    sort_files: bool = Field(default=False)
    dir_template: str = Field(default="{rj_id} {title}")
    timeout: int = Field(default=60, gt=0)
    dns: str = Field(default="")
    bandwidth_limit_mbps: float = Field(default=0.0, ge=0.0)
    create_playlist: bool = Field(default=True)
    audio_language_priority: List[str] = Field(default_factory=lambda: ["ja-jp", "en-us", "zh-cn"])
    tag_language_priority: List[str] = Field(default_factory=lambda: ["ja-jp", "en-us", "zh-cn"])
    format_priority: List[str] = Field(default_factory=lambda: ["flac", "wav", "mp3", "m4a", "ogg"])
    last_update_check: float = Field(default=0.0)
    segmented_download_threshold_mb: int = Field(default=50, ge=5)
    segmented_download_chunks: int = Field(default=4, ge=1, le=16)
    auto_extract_archives: bool = Field(default=True)
    throttle_enabled: bool = Field(default=False)
    throttle_active_hours: str = Field(default="09:00-18:00")
    throttle_limit_mbps: float = Field(default=2.0, ge=0.0)
    auto_transcode_enabled: bool = Field(default=False)
    transcode_format: str = Field(default="mp3")
    transcode_bitrate: str = Field(default="320k")
    normalize_loudness: bool = Field(default=True)
    target_lufs: float = Field(default=-16.0)
    delete_original_after_transcode: bool = Field(default=False)
    use_aria2: bool = Field(default=True)
    aria2_connections: int = Field(default=16, ge=1, le=64)
    aria2_split: int = Field(default=16, ge=1, le=64)
    aria2_min_split_size: str = Field(default="1M")
    translate_target_lang: str = Field(default="en")
    translate_cjk_only: bool = Field(default=True)
    translate_fields: List[str] = Field(default_factory=lambda: ["title", "circle", "tracks"])
    translate_auto_page: bool = Field(default=False)

    @field_validator("dns", mode="before")
    @classmethod
    def coerce_none_dns(cls, v: object) -> str:
        if v is None:
            return ""
        return str(v).strip()

class ConfigManager:
    """Manages application configuration."""
    def __init__(self, data: Optional[ConfigSchema] = None):
        if data is None:
            data = ConfigSchema()
        for key in ConfigSchema.model_fields:
            val = getattr(data, key)
            if key == "output_dir":
                setattr(self, key, Path(val))
            elif isinstance(val, list):
                setattr(self, key, list(val))
            else:
                setattr(self, key, val)

    @classmethod
    def load(cls) -> 'ConfigManager':
        """Load configuration from file or create default."""
        if CONFIG_FILE.exists():
            try:
                with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
                    raw_data = json.load(f)

                schema = ConfigSchema(**raw_data)
                instance = cls(schema)
                # Only re-save if the file is missing new schema keys (migration)
                current_keys = set(ConfigSchema.model_fields.keys())
                loaded_keys = set(raw_data.keys())
                if not current_keys.issubset(loaded_keys):
                    instance.save()
                return instance

            except ValidationError as e:
                logging.error("Configuration validation failed!")
                for err in e.errors():
                    logging.error(f"  Field '{err['loc'][0]}': {err['msg']}")
                logging.warning("Falling back to default configuration without overwriting invalid config.json.")
                return cls()
            except (json.JSONDecodeError, KeyError, ValueError, IOError) as e:
                logging.warning(f"Config load error: {e}, using defaults without overwriting config.json")
                return cls()

        instance = cls()
        instance.save()
        return instance

    def save(self, raise_on_error: bool = False) -> None:
        """Save configuration to file."""
        # Bug 1 Fix: derive keys from schema so we don't accidentally drop new fields
        data = {}
        for key in ConfigSchema.model_fields.keys():
            val = getattr(self, key, None)
            if isinstance(val, Path):
                val = str(val)
            data[key] = val
        try:
            tmp_file = CONFIG_FILE.with_suffix(".json.tmp")
            with open(tmp_file, 'w', encoding='utf-8') as f:
                json.dump(data, f, indent=4, ensure_ascii=False)
            tmp_file.replace(CONFIG_FILE)
        except IOError as e:
            logging.error(f"Failed to save config: {e}")
            if raise_on_error:
                raise
