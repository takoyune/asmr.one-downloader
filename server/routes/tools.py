import asyncio
import logging
from pathlib import Path
from typing import Any, Awaitable, Callable, Dict

from fastapi import APIRouter, Depends, Request

from main.config import ConfigManager
from main.constants import normalize_work_code
from main.db import LibraryVault
from main.library import LibraryManager
from main.network import NetworkKernel
from main.transcoder import AudioTranscoderManager, FFmpegEngine
from server.deps import (
    active_tool_progress,
    active_tool_tasks,
    create_worker_kernel,
    get_config,
    get_db,
    get_kernel,
    get_ws_hub,
)
from server.errors import BadRequestError, ForbiddenError, NotFoundError
from server.routes.media import _LOOPBACK_HOSTS
from server.routes.works import invalidate_catalog_caches
from server.schemas import AutoImportRequest, SmartPlaylistRequest, TranscodeRunRequest
from server.ws_hub import WebSocketHub

logger = logging.getLogger(__name__)
router = APIRouter(tags=["tools"])


def _resolve_output_root(config: ConfigManager) -> Path:
    base_dir = Path(config.output_dir)
    if not base_dir.is_absolute():
        base_dir = Path.cwd() / base_dir
    return base_dir.resolve()


def _record_tool_progress(key: str, **fields: Any) -> None:
    entry = dict(active_tool_progress.get(key) or {})
    entry.update(fields)
    active_tool_progress[key] = entry


def _launch_background_tool(
    key: str,
    runner_coro: Callable[[], Awaitable[None]],
    hub: WebSocketHub,
) -> dict:
    existing = active_tool_tasks.get(key)
    if existing and not existing.done():
        return {"status": "already_running", "tool": key}

    _record_tool_progress(key, running=True, error=None)
    hub.set_loop(asyncio.get_running_loop())
    active_tool_tasks[key] = asyncio.create_task(runner_coro())
    return {"status": "started", "tool": key}


def _start_worker_tool(
    key: str,
    worker_fn: Callable[[], Any],
    hub: WebSocketHub,
) -> dict:
    async def _runner() -> None:
        try:
            result = await asyncio.to_thread(worker_fn)
            _record_tool_progress(key, running=False, result=result, error=None)
            hub.broadcast_threadsafe(
                {"type": "tool_completed", "tool": key, "result": result}
            )
        except Exception as exc:
            logger.exception("%s failed", key)
            _record_tool_progress(key, running=False, error=str(exc))
            hub.broadcast_threadsafe(
                {"type": "tool_completed", "tool": key, "error": str(exc)}
            )

    return _launch_background_tool(key, _runner, hub)


@router.get("/api/tools/status")
def get_tools_status():
    tools_info: Dict[str, Dict[str, Any]] = {}
    all_keys = set(active_tool_tasks.keys()) | set(active_tool_progress.keys()) | {
        "sync-metadata",
        "auto-import",
        "lossless-scan",
        "transcoder",
        "scan",
        "queue",
    }
    for key in sorted(all_keys):
        task = active_tool_tasks.get(key)
        is_running = bool(task and not task.done())
        meta = dict(active_tool_progress.get(key) or {})
        meta["running"] = is_running
        tools_info[key] = meta
    if "transcoder" in tools_info and "transcode" not in tools_info:
        tools_info["transcode"] = dict(tools_info["transcoder"])
    return {"tools": tools_info}


@router.post("/api/tools/sync-metadata")
async def sync_metadata(
    db: LibraryVault = Depends(get_db),
    config: ConfigManager = Depends(get_config),
    kernel: NetworkKernel = Depends(get_kernel),
    hub: WebSocketHub = Depends(get_ws_hub),
):
    def _on_progress(cur: int, tot: int, rj_id: str) -> None:
        _record_tool_progress("sync-metadata", running=True, current=cur, total=tot, rj_id=rj_id)
        hub.broadcast_threadsafe(
            {
                "type": "tool_progress",
                "tool": "sync-metadata",
                "current": cur,
                "total": tot,
                "rj_id": rj_id,
            }
        )

    def _run_sync() -> dict:
        worker_kernel = create_worker_kernel(kernel, config)
        mgr = LibraryManager(db, worker_kernel)
        res = mgr.sync_metadata(_on_progress)
        invalidate_catalog_caches()
        return res

    return _start_worker_tool("sync-metadata", _run_sync, hub)


@router.get("/api/tools/audit-health")
async def audit_health(
    db: LibraryVault = Depends(get_db),
    kernel: NetworkKernel = Depends(get_kernel),
):
    mgr = LibraryManager(db, kernel)
    return await asyncio.to_thread(mgr.audit_health)


@router.post("/api/tools/auto-import")
async def auto_import(
    req: AutoImportRequest,
    request: Request,
    db: LibraryVault = Depends(get_db),
    config: ConfigManager = Depends(get_config),
    kernel: NetworkKernel = Depends(get_kernel),
    hub: WebSocketHub = Depends(get_ws_hub),
):
    client_host = request.client.host if request.client else None
    if client_host not in _LOOPBACK_HOSTS:
        raise ForbiddenError("Auto-import is restricted to loopback clients.")

    target_dir = Path(req.directory.strip())
    if not req.directory.strip() or not target_dir.exists() or not target_dir.is_dir():
        raise BadRequestError(f"Directory does not exist: {req.directory}")

    def _on_progress(rj_id: str) -> None:
        _record_tool_progress("auto-import", running=True, rj_id=rj_id)
        hub.broadcast_threadsafe(
            {
                "type": "tool_progress",
                "tool": "auto-import",
                "rj_id": rj_id,
            }
        )

    def _run_sync() -> dict:
        worker_kernel = create_worker_kernel(kernel, config)
        mgr = LibraryManager(db, worker_kernel)
        res = mgr.auto_import(target_dir, _on_progress)
        invalidate_catalog_caches()
        return res

    return _start_worker_tool("auto-import", _run_sync, hub)


@router.post("/api/tools/smart-playlist")
async def generate_smart_playlist(
    req: SmartPlaylistRequest,
    db: LibraryVault = Depends(get_db),
    config: ConfigManager = Depends(get_config),
    kernel: NetworkKernel = Depends(get_kernel),
):
    output_root = _resolve_output_root(config)
    raw_name = req.output_name.strip() or "Smart_Collection.m3u"
    if not raw_name.lower().endswith(".m3u"):
        raw_name += ".m3u"
    out_path = (output_root / raw_name).resolve()
    if out_path == output_root or output_root not in out_path.parents:
        raise ForbiddenError("Playlist output path must remain inside output directory.")

    mgr = LibraryManager(db, kernel)
    filters = {
        "keyword": req.keyword,
        "favorites_only": req.favorites_only,
        "rating_min": req.rating_min,
    }
    count = await asyncio.to_thread(mgr.generate_smart_playlist, filters, out_path)
    return {"status": "ok", "tracks_count": count, "path": str(out_path)}


@router.post("/api/tools/lossless-scan")
async def lossless_scan(
    db: LibraryVault = Depends(get_db),
    config: ConfigManager = Depends(get_config),
    kernel: NetworkKernel = Depends(get_kernel),
    hub: WebSocketHub = Depends(get_ws_hub),
):
    def _on_progress(cur: int, tot: int, rj_id: str) -> None:
        _record_tool_progress("lossless-scan", running=True, current=cur, total=tot, rj_id=rj_id)
        hub.broadcast_threadsafe(
            {
                "type": "tool_progress",
                "tool": "lossless-scan",
                "current": cur,
                "total": tot,
                "rj_id": rj_id,
            }
        )

    def _run_sync() -> list:
        worker_kernel = create_worker_kernel(kernel, config)
        mgr = LibraryManager(db, worker_kernel)
        return mgr.check_quality_upgrades(_on_progress)

    return _start_worker_tool("lossless-scan", _run_sync, hub)


@router.get("/api/transcoder/status")
async def transcoder_status(config: ConfigManager = Depends(get_config)):
    available = await asyncio.to_thread(FFmpegEngine().is_available)
    return {
        "ffmpeg_available": available,
        "transcode_format": config.transcode_format,
        "transcode_bitrate": config.transcode_bitrate,
        "normalize_loudness": config.normalize_loudness,
        "target_lufs": config.target_lufs,
        "delete_original_after_transcode": config.delete_original_after_transcode,
    }


def _resolve_transcode_target(
    path_or_code: str,
    db: LibraryVault,
    config: ConfigManager,
) -> Path:
    raw = path_or_code.strip()
    if not raw:
        raise BadRequestError("path_or_code cannot be empty.")

    output_root = _resolve_output_root(config)
    normalized = normalize_work_code(raw)
    if normalized and normalized == raw.upper():
        row = db.get_work(normalized)
        if row is None and normalized.startswith(("RJ", "VJ", "BJ")):
            row = db.get_work(normalized[2:])
        if row is None or not row["local_path"]:
            raise NotFoundError(f"Work '{normalized}' not found in local library.")
        target = Path(row["local_path"]).resolve()
        if target != output_root and output_root not in target.parents:
            raise ForbiddenError("Transcoder path must be inside configured output directory.")
        if not target.exists():
            raise NotFoundError(f"Local path for '{normalized}' does not exist on disk.")
        return target

    candidate = Path(raw)
    resolved = candidate.resolve() if candidate.is_absolute() else (output_root / candidate).resolve()
    if resolved != output_root and output_root not in resolved.parents:
        raise ForbiddenError("Transcoder path must be inside configured output directory.")
    if not resolved.exists():
        raise NotFoundError(f"Target path not found: {path_or_code}")
    return resolved


@router.post("/api/transcoder/run")
async def run_transcoder(
    req: TranscodeRunRequest,
    db: LibraryVault = Depends(get_db),
    config: ConfigManager = Depends(get_config),
    hub: WebSocketHub = Depends(get_ws_hub),
):
    target_path = _resolve_transcode_target(req.path_or_code, db, config)

    def _on_tc_prog(cur: int, tot: int, fname: str) -> None:
        _record_tool_progress("transcoder", running=True, current=cur, total=tot, file=fname)
        hub.broadcast_threadsafe(
            {
                "type": "tool_progress",
                "tool": "transcoder",
                "current": cur,
                "total": tot,
                "file": fname,
            }
        )

    def _run_sync() -> dict:
        tm = AudioTranscoderManager()
        if target_path.is_file():
            _on_tc_prog(1, 1, target_path.name)
            res = tm.transcode_track(
                target_path,
                req.target_format,
                req.bitrate,
                req.normalize,
                req.target_lufs,
                req.delete_original,
            )
            return {
                "processed": 1 if res else 0,
                "failed": 0 if res else 1,
                "skipped": 0,
            }
        return tm.transcode_work_folder(
            target_path,
            req.target_format,
            req.bitrate,
            req.normalize,
            req.target_lufs,
            req.delete_original,
            _on_tc_prog,
        )

    return _start_worker_tool("transcoder", _run_sync, hub)
