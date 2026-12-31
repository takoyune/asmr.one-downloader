import re
from pathlib import Path
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, field_validator

from main.config import ConfigManager, ConfigSchema


class SettingsUpdate(BaseModel):
    """Partial update schema covering all configurable ConfigSchema fields."""

    output_dir: Optional[str] = None
    max_concurrent: Optional[int] = Field(default=None, gt=0, le=20)
    proxy: Optional[str] = None
    mirror: Optional[str] = None
    tag_audio: Optional[bool] = None
    sort_files: Optional[bool] = None
    dir_template: Optional[str] = None
    timeout: Optional[int] = Field(default=None, gt=0)
    dns: Optional[str] = None
    bandwidth_limit_mbps: Optional[float] = Field(default=None, ge=0.0)
    create_playlist: Optional[bool] = None
    audio_language_priority: Optional[List[str]] = None
    tag_language_priority: Optional[List[str]] = None
    format_priority: Optional[List[str]] = None
    segmented_download_threshold_mb: Optional[int] = Field(default=None, ge=5)
    segmented_download_chunks: Optional[int] = Field(default=None, ge=1, le=16)
    auto_extract_archives: Optional[bool] = None
    throttle_enabled: Optional[bool] = None
    throttle_active_hours: Optional[str] = None
    throttle_limit_mbps: Optional[float] = Field(default=None, ge=0.0)
    auto_transcode_enabled: Optional[bool] = None
    transcode_format: Optional[str] = None
    transcode_bitrate: Optional[str] = None
    normalize_loudness: Optional[bool] = None
    target_lufs: Optional[float] = Field(default=None, ge=-70.0, le=-5.0)
    delete_original_after_transcode: Optional[bool] = None
    use_aria2: Optional[bool] = None
    aria2_connections: Optional[int] = Field(default=None, ge=1, le=64)
    aria2_split: Optional[int] = Field(default=None, ge=1, le=64)
    aria2_min_split_size: Optional[str] = None
    translate_target_lang: Optional[str] = None
    translate_cjk_only: Optional[bool] = None
    translate_fields: Optional[List[str]] = None
    translate_auto_page: Optional[bool] = None

    @field_validator("translate_target_lang")
    @classmethod
    def validate_translate_target_lang(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        stripped = v.strip()
        if not stripped:
            raise ValueError("translate_target_lang cannot be empty")
        return stripped

    @field_validator("translate_fields")
    @classmethod
    def validate_translate_fields(cls, v: Optional[List[str]]) -> Optional[List[str]]:
        if v is None:
            return None
        allowed = {"title", "circle", "tracks", "tags", "cv"}
        deduped: List[str] = []
        seen = set()
        for item in v:
            if item not in allowed:
                raise ValueError(f"Unsupported translate_fields entry: {item}")
            if item not in seen:
                seen.add(item)
                deduped.append(item)
        return deduped


def serialize_config(config: ConfigManager) -> Dict[str, Any]:
    """Serialize all ConfigSchema fields from ConfigManager into JSON-safe primitives."""
    result: Dict[str, Any] = {}
    for key in ConfigSchema.model_fields.keys():
        val = getattr(config, key, None)
        if isinstance(val, Path):
            val = str(val)
        result[key] = val
    return result


class QueueAddRequest(BaseModel):
    rj_ids: List[str]
    selected_paths: Optional[Dict[str, List[str]]] = None


class QueuePriorityRequest(BaseModel):
    priority: int


class BatchParseRequest(BaseModel):
    text: str


class AutoImportRequest(BaseModel):
    directory: str


class SmartPlaylistRequest(BaseModel):
    keyword: str = ""
    favorites_only: bool = False
    rating_min: float = Field(default=0.0, ge=0.0, le=5.0)
    output_name: str = "Smart_Collection.m3u"


_ALLOWED_TRANSCODE_FORMATS = {"mp3", "aac", "m4a", "ogg", "opus", "flac", "wav"}
_BITRATE_RE = re.compile(r"^\d+[kKmM]?$")


class TranscodeRunRequest(BaseModel):
    path_or_code: str
    target_format: str = "mp3"
    bitrate: str = "320k"
    normalize: bool = True
    target_lufs: float = Field(default=-16.0, ge=-70.0, le=-5.0)
    delete_original: bool = False

    @field_validator("target_format")
    @classmethod
    def validate_target_format(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if cleaned not in _ALLOWED_TRANSCODE_FORMATS:
            raise ValueError(f"Unsupported target_format: {v}")
        return cleaned

    @field_validator("bitrate")
    @classmethod
    def validate_bitrate(cls, v: str) -> str:
        cleaned = v.strip()
        if not _BITRATE_RE.match(cleaned):
            raise ValueError(f"Invalid bitrate format: {v}")
        return cleaned


class PlayHistoryUpsertRequest(BaseModel):
    rj_id: str
    title: str = ""
    cover_url: str = ""
    track_path: str = ""
    track_title: str = ""
    position_sec: float = Field(default=0.0, ge=0.0)


class BatchDeleteWorksRequest(BaseModel):
    rj_ids: List[str] = Field(..., min_length=1, max_length=500)
    delete_files: bool = False
