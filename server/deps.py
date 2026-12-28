import asyncio
import threading
from typing import Any, Dict, List, Optional

from main.config import ConfigManager
from main.constants import get_circle_name, get_localized_tag_name, normalize_work_code
from main.db import LibraryVault
from main.models import WorkMetadata
from main.network import NetworkKernel
from server.errors import BadRequestError
from server.ws_hub import WebSocketHub, ws_hub

_deps_lock = threading.RLock()
_config: Optional[ConfigManager] = None
_db: Optional[LibraryVault] = None
_kernel: Optional[NetworkKernel] = None

queue_pause_event: asyncio.Event = asyncio.Event()
active_tool_tasks: Dict[str, asyncio.Task] = {}
active_tool_progress: Dict[str, Dict[str, Any]] = {}


def get_config() -> ConfigManager:
    global _config
    with _deps_lock:
        if _config is None:
            _config = ConfigManager.load()
        return _config


def get_db() -> LibraryVault:
    global _db
    with _deps_lock:
        if _db is None:
            _db = LibraryVault()
        return _db


def get_kernel() -> NetworkKernel:
    global _kernel
    with _deps_lock:
        if _kernel is None:
            _kernel = NetworkKernel(get_config())
        return _kernel


async def reset_kernel() -> None:
    """Close and recreate the active NetworkKernel session after network settings change."""
    global _kernel
    with _deps_lock:
        old_kernel = _kernel
        _kernel = NetworkKernel(get_config())
    if old_kernel is not None:
        try:
            await old_kernel.shutdown()
        except Exception:
            pass


def get_ws_hub() -> WebSocketHub:
    return ws_hub


def get_queue_pause_event() -> asyncio.Event:
    return queue_pause_event


def create_worker_kernel(kernel: NetworkKernel, config: ConfigManager) -> NetworkKernel:
    """Create an ephemeral NetworkKernel for worker-thread execution when given a
    real NetworkKernel, preserving injected non-NetworkKernel test doubles.
    """
    if isinstance(kernel, NetworkKernel):
        return NetworkKernel(config)
    return kernel


def parse_rj_id(rj_code: str) -> str:
    """Validate and normalize a DLsite work code (supporting RJ, VJ, BJ, and numeric IDs).
    Raises BadRequestError for invalid input (e.g. 'LOCAL', empty strings).
    """
    cleaned = rj_code.strip()
    normalized = normalize_work_code(cleaned)
    if not normalized or normalized != cleaned.upper():
        raise BadRequestError(
            f"Invalid work code: '{rj_code}'. Must be a numeric ID like RJ01234567, VJ01234567, or BJ01234567."
        )
    return normalized


def build_work_metadata(
    meta_raw: dict,
    work_code: str,
    tag_language_priority: Optional[List[str]] = None,
) -> WorkMetadata:
    """Construct a WorkMetadata instance from a raw ASMR.ONE API work payload."""
    return WorkMetadata(
        rj_id=work_code,
        title=meta_raw.get("title", "Unknown"),
        circle=get_circle_name(meta_raw),
        cv=[v["name"] for v in (meta_raw.get("vas") or []) if isinstance(v, dict) and v.get("name")],
        tags=[
            get_localized_tag_name(t, tag_language_priority)
            for t in (meta_raw.get("tags") or [])
        ],
        price=meta_raw.get("price", 0) or 0,
        source_url=meta_raw.get("source_url", ""),
        dl_count=meta_raw.get("dl_count", 0) or 0,
        rating=meta_raw.get("rate_average_2dp", 0.0) or 0.0,
        release_date=meta_raw.get("release_date") or meta_raw.get("release", ""),
        cover_url=meta_raw.get("mainCoverUrl") or meta_raw.get("thumbnailCoverUrl") or "",
    )
