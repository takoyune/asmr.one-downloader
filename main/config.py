import json
import logging
from pathlib import Path
from typing import List, Optional
from pydantic import BaseModel, Field, ValidationError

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
    dns: str = Field(default="1.1.1.1")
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

class ConfigManager:
    """Manages application configuration."""
    def __init__(self, data: ConfigSchema = None):
        if data is None:
            data = ConfigSchema()
        self.output_dir = Path(data.output_dir)
        self.max_concurrent = data.max_concurrent
        self.proxy = data.proxy
        self.mirror = data.mirror
        self.tag_audio = data.tag_audio
        self.sort_files = data.sort_files
        self.dir_template = data.dir_template
        self.timeout = data.timeout
        self.dns = data.dns
        self.bandwidth_limit_mbps = data.bandwidth_limit_mbps
        self.create_playlist = getattr(data, 'create_playlist', True)
        self.audio_language_priority = getattr(data, 'audio_language_priority', ["ja-jp", "en-us", "zh-cn"])
        self.tag_language_priority = getattr(data, 'tag_language_priority', ["ja-jp", "en-us", "zh-cn"])
        self.format_priority = data.format_priority
        self.last_update_check = data.last_update_check
        self.segmented_download_threshold_mb = getattr(data, 'segmented_download_threshold_mb', 50)
        self.segmented_download_chunks = getattr(data, 'segmented_download_chunks', 4)
        self.auto_extract_archives = getattr(data, 'auto_extract_archives', True)
        self.throttle_enabled = getattr(data, 'throttle_enabled', False)
        self.throttle_active_hours = getattr(data, 'throttle_active_hours', "09:00-18:00")
        self.throttle_limit_mbps = getattr(data, 'throttle_limit_mbps', 2.0)
        self.auto_transcode_enabled = getattr(data, 'auto_transcode_enabled', False)
        self.transcode_format = getattr(data, 'transcode_format', "mp3")
        self.transcode_bitrate = getattr(data, 'transcode_bitrate', "320k")
        self.normalize_loudness = getattr(data, 'normalize_loudness', True)
        self.target_lufs = getattr(data, 'target_lufs', -16.0)
        self.delete_original_after_transcode = getattr(data, 'delete_original_after_transcode', False)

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
                current_keys = set(schema.model_fields.keys())
                loaded_keys = set(raw_data.keys())
                if not current_keys.issubset(loaded_keys):
                    instance.save()
                return instance
                    
            except ValidationError as e:
                logging.error("Configuration validation failed!")
                for err in e.errors():
                    logging.error(f"  Field '{err['loc'][0]}': {err['msg']}")
                logging.warning("Falling back to default configuration due to invalid config.json.")
            except (json.JSONDecodeError, KeyError, ValueError, IOError) as e:
                logging.warning(f"Config load error: {e}, using defaults")
        
        instance = cls()
        instance.save()
        return instance

    def save(self) -> None:
        """Save configuration to file."""
        data = {
            "output_dir": str(self.output_dir),
            "max_concurrent": self.max_concurrent,
            "proxy": self.proxy,
            "mirror": self.mirror,
            "tag_audio": self.tag_audio,
            "sort_files": self.sort_files,
            "dir_template": self.dir_template,
            "timeout": self.timeout,
            "dns": self.dns,
            "bandwidth_limit_mbps": self.bandwidth_limit_mbps,
            "create_playlist": self.create_playlist,
            "audio_language_priority": self.audio_language_priority,
            "tag_language_priority": self.tag_language_priority,
            "format_priority": self.format_priority,
            "last_update_check": self.last_update_check,
            "segmented_download_threshold_mb": self.segmented_download_threshold_mb,
            "segmented_download_chunks": self.segmented_download_chunks,
            "auto_extract_archives": self.auto_extract_archives,
            "throttle_enabled": self.throttle_enabled,
            "throttle_active_hours": self.throttle_active_hours,
            "throttle_limit_mbps": self.throttle_limit_mbps
        }
        try:
            with open(CONFIG_FILE, 'w', encoding='utf-8') as f:
                json.dump(data, f, indent=4, ensure_ascii=False)
        except IOError as e:
            logging.error(f"Failed to save config: {e}")
