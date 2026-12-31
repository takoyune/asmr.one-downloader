import asyncio
import json
import logging
import re
from pathlib import Path
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends

from main.app import fetch_work_info_with_fallback, get_source_code, get_track_lookup_id
from main.config import ConfigManager
from main.db import LibraryVault
from main.models import TrackItem
from main.network import NetworkKernel
from main.orchestrator import Orchestrator
from main.transcoder import AudioTranscoderManager
from server.deps import (
    active_tool_tasks,
    build_work_metadata,
    get_config,
    get_db,
    get_kernel,
    get_queue_pause_event,
    get_ws_hub,
    parse_rj_id,
)
from server.errors import ConflictError, NotFoundError
from server.routes.works import invalidate_catalog_caches
from server.schemas import BatchParseRequest, QueueAddRequest, QueuePriorityRequest
from server.ws_hub import WebSocketHub, WebSocketProgressReporter

logger = logging.getLogger(__name__)
router = APIRouter(tags=["queue"])

_MAX_COVER_BYTES = 15 * 1024 * 1024
_COVER_CT_EXT = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}
_VALID_COVER_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}

_BATCH_CODE_PATTERN = re.compile(
    r"(?<![A-Za-z0-9])((?:RJ|VJ|BJ)\d{6,}|\d{6,})(?![A-Za-z0-9])",
    re.IGNORECASE,
)


def _unlink_selection_caches(rj_id: str) -> None:
    cache_dir = Path(".cache")
    for variant in LibraryVault._id_variants(rj_id):
        selection_file = cache_dir / f"{variant}.json"
        if selection_file.exists():
            try:
                selection_file.unlink()
            except OSError:
                pass


def _infer_cover_extension(cover_url: str, content_type: Optional[str]) -> str:
    ct = (content_type or "").split(";")[0].strip().lower()
    if ct in _COVER_CT_EXT:
        return _COVER_CT_EXT[ct]
    url_ext = Path(cover_url.split("?")[0]).suffix.lower()
    if url_ext in _VALID_COVER_EXTS:
        return url_ext
    return ".jpg"


async def _read_capped_bytes(resp, max_bytes: int) -> Optional[bytes]:
    content = getattr(resp, "content", None)
    iter_chunked = getattr(content, "iter_chunked", None)
    if callable(iter_chunked):
        chunk_iter = iter_chunked(64 * 1024)
        if hasattr(chunk_iter, "__aiter__") and type(chunk_iter).__module__ != "unittest.mock":
            buf = bytearray()
            async for chunk in chunk_iter:
                if not chunk:
                    continue
                if len(buf) + len(chunk) > max_bytes:
                    return None
                buf.extend(chunk)
            return bytes(buf)
    data = await resp.read()
    if len(data) > max_bytes:
        return None
    return data


def _flatten_tracks(nodes: List[TrackItem]) -> List[TrackItem]:
    result: List[TrackItem] = []
    for node in nodes:
        if node.type != "folder":
            result.append(node)
        result.extend(_flatten_tracks(node.children))
    return result


def _normalize_rel_posix(path_str: str) -> str:
    cleaned = path_str.replace("\\", "/").lstrip("/")
    while cleaned.startswith("./"):
        cleaned = cleaned[2:]
    return cleaned


def _load_selected_targets(
    codes: List[str],
    all_tracks: List[TrackItem],
    root_path: Path,
) -> tuple[List[TrackItem], Optional[Path]]:
    for code in dict.fromkeys(codes):
        selection_file = Path(".cache") / f"{code}.json"
        if not selection_file.exists():
            continue
        raw_list = json.loads(selection_file.read_text(encoding="utf-8"))
        if isinstance(raw_list, list):
            saved_paths = {_normalize_rel_posix(str(p)) for p in raw_list}
            filtered: List[TrackItem] = []
            for t in all_tracks:
                try:
                    rel_posix = t.save_path.relative_to(root_path).as_posix()
                except ValueError:
                    rel_posix = t.save_path.name
                if rel_posix in saved_paths:
                    filtered.append(t)
            if not filtered:
                raise RuntimeError(
                    f"Selected tracks cache '{selection_file.name}' matched 0 files in work."
                )
            return filtered, selection_file
    return all_tracks, None


@router.post("/api/download/parse-batch")
def parse_batch_codes(
    req: BatchParseRequest,
    db: LibraryVault = Depends(get_db),
):
    extracted: List[str] = []
    seen = set()
    for match in _BATCH_CODE_PATTERN.finditer(req.text):
        code = match.group(1).upper()
        if code not in seen:
            seen.add(code)
            extracted.append(code)

    already_in_library = []
    for code in extracted:
        row = db.get_work(code)
        if row is None and code.startswith(("RJ", "VJ", "BJ")):
            row = db.get_work(code[2:])
        if row is not None:
            already_in_library.append(code)

    return {"codes": extracted, "already_in_library": already_in_library}


@router.post("/api/queue")
def add_to_queue(
    req: QueueAddRequest,
    db: LibraryVault = Depends(get_db),
    hub: WebSocketHub = Depends(get_ws_hub),
):
    normalized_ids = [parse_rj_id(raw_id) for raw_id in req.rj_ids]
    for code in normalized_ids:
        db.queue_add(code)

    if req.selected_paths:
        cache_dir = Path(".cache")
        cache_dir.mkdir(parents=True, exist_ok=True)
        for raw_code, paths in req.selected_paths.items():
            code = parse_rj_id(raw_code)
            rel_paths = [_normalize_rel_posix(p) for p in paths]
            (cache_dir / f"{code}.json").write_text(
                json.dumps(rel_paths, ensure_ascii=False),
                encoding="utf-8",
            )

    hub.broadcast_threadsafe({"type": "queue_updated"})
    return {"status": "ok", "added": len(normalized_ids)}


@router.get("/api/queue")
def get_queue(db: LibraryVault = Depends(get_db)):
    items = db.queue_get_all()
    return [dict(item) for item in items]


@router.delete("/api/queue")
def clear_queue(
    db: LibraryVault = Depends(get_db),
    hub: WebSocketHub = Depends(get_ws_hub),
):
    for item in db.queue_get_all():
        _unlink_selection_caches(str(item["rj_id"]))
    db.queue_clear()
    hub.broadcast_threadsafe({"type": "queue_updated"})
    return {"status": "ok"}


@router.patch("/api/queue/{rj_code}")
def update_queue_priority(
    rj_code: str,
    req: QueuePriorityRequest,
    db: LibraryVault = Depends(get_db),
    hub: WebSocketHub = Depends(get_ws_hub),
):
    rj_id = parse_rj_id(rj_code)
    db.queue_update_priority(rj_id, req.priority)
    hub.broadcast_threadsafe({"type": "queue_updated"})
    return {"status": "ok"}


@router.delete("/api/queue/{rj_code}")
def remove_from_queue(
    rj_code: str,
    db: LibraryVault = Depends(get_db),
    hub: WebSocketHub = Depends(get_ws_hub),
):
    rj_id = parse_rj_id(rj_code)
    items = db.queue_get_all()
    match = next((item for item in items if item["rj_id"] == rj_id), None)
    if match is not None and match["status"] == "active":
        raise ConflictError(f"Cannot remove active queue item '{rj_id}'.")
    db.queue_remove(rj_id)
    _unlink_selection_caches(rj_id)
    hub.broadcast_threadsafe({"type": "queue_updated"})
    return {"status": "ok"}


@router.post("/api/queue/{rj_code}/retry")
def retry_queue_item(
    rj_code: str,
    db: LibraryVault = Depends(get_db),
    hub: WebSocketHub = Depends(get_ws_hub),
):
    rj_id = parse_rj_id(rj_code)
    items = db.queue_get_all()
    match = next((item for item in items if item["rj_id"] == rj_id), None)
    if match is None:
        raise NotFoundError(f"Queue item '{rj_id}' not found.")
    if match["status"] == "active":
        raise ConflictError(f"Queue item '{rj_id}' is currently active.")
    db.queue_update_status(rj_id, "pending")
    hub.broadcast_threadsafe({"type": "queue_updated"})
    return {"status": "ok"}


@router.post("/api/queue/start")
async def start_queue(
    db: LibraryVault = Depends(get_db),
    config: ConfigManager = Depends(get_config),
    kernel: NetworkKernel = Depends(get_kernel),
    hub: WebSocketHub = Depends(get_ws_hub),
    pause_event: asyncio.Event = Depends(get_queue_pause_event),
):
    pause_event.clear()
    hub.set_loop(asyncio.get_running_loop())

    existing_task = active_tool_tasks.get("queue")
    if existing_task and not existing_task.done():
        hub.broadcast_threadsafe({"type": "queue_updated"})
        return {"status": "already_running", "resumed": True}

    # Recover any orphaned 'active' queue items from an earlier crash or interrupted run
    for orphaned in db.queue_get_active():
        db.queue_update_status(str(orphaned["rj_id"]), "pending")

    async def _process_queue() -> None:
        while not pause_event.is_set():
            pending = db.queue_get_pending()
            if not pending:
                hub.broadcast_threadsafe({"type": "queue_empty"})
                break

            orc = Orchestrator(kernel, config, db)
            item = pending[0]
            rj_id = str(item["rj_id"])
            db.queue_update_status(rj_id, "active")
            reporter = WebSocketProgressReporter(rj_id, hub=hub)
            reporter.broadcast_event({"type": "job_started", "rj_id": rj_id})
            hub.broadcast_threadsafe({"type": "queue_updated"})

            try:
                meta_raw = await fetch_work_info_with_fallback(kernel, rj_id)
                if not meta_raw:
                    raise RuntimeError(f"Failed to fetch metadata for {rj_id}")

                source_code = get_source_code(meta_raw, rj_id)
                track_lookup_id = get_track_lookup_id(meta_raw, rj_id)
                meta = build_work_metadata(
                    meta_raw,
                    source_code,
                    getattr(config, "tag_language_priority", None),
                )

                tracks_raw = await kernel.fetch(f"/api/tracks/{track_lookup_id}?v=2")
                if not tracks_raw:
                    raise RuntimeError(f"Failed to fetch tracks for {source_code}")

                root_path = orc.get_save_path(meta)
                hierarchy = orc.parse_hierarchy(tracks_raw, root_path, root_path)
                all_tracks = _flatten_tracks(hierarchy)
                targets, selection_file = _load_selected_targets(
                    [rj_id, source_code],
                    all_tracks,
                    root_path,
                )

                cover_path: Optional[Path] = None
                if meta.cover_url:
                    root_path.mkdir(parents=True, exist_ok=True)
                    try:
                        async with await kernel.stream(meta.cover_url) as resp:
                            if resp.status == 200:
                                data = await _read_capped_bytes(resp, _MAX_COVER_BYTES)
                                if data is not None:
                                    ext = _infer_cover_extension(
                                        meta.cover_url,
                                        resp.headers.get("Content-Type"),
                                    )
                                    target_cover = root_path / f"cover{ext}"
                                    await asyncio.to_thread(target_cover.write_bytes, data)
                                    cover_path = target_cover
                                else:
                                    logger.warning("Cover art for %s exceeded %d bytes; skipping", rj_id, _MAX_COVER_BYTES)
                    except Exception as exc:
                        logger.warning("Failed to fetch cover art for %s: %s", rj_id, exc)
                        cover_path = None

                main_task = reporter.add_task(
                    f"Downloading {source_code}",
                    sum(t.size for t in targets),
                    is_aggregate=True,
                )
                failed_before = orc.stats.failed
                if targets:
                    coros = [
                        orc.download_file(t, meta, reporter, main_task, cover_path)
                        for t in targets
                    ]
                    await asyncio.gather(*coros)

                item_failed = orc.stats.failed - failed_before
                if item_failed > 0:
                    db.queue_update_status(rj_id, "error")
                    reporter.broadcast_event({
                        "type": "job_failed",
                        "rj_id": rj_id,
                        "error": f"{item_failed} file(s) failed",
                    })
                    hub.broadcast_threadsafe({"type": "queue_updated"})
                    continue

                if getattr(config, "auto_transcode_enabled", False) and root_path.exists():
                    try:
                        tm = AudioTranscoderManager()
                        await asyncio.to_thread(
                            tm.transcode_work_folder,
                            folder_path=root_path,
                            target_format=getattr(config, "transcode_format", "mp3"),
                            bitrate=getattr(config, "transcode_bitrate", "320k"),
                            normalize=getattr(config, "normalize_loudness", True),
                            target_lufs=getattr(config, "target_lufs", -16.0),
                            delete_original=getattr(config, "delete_original_after_transcode", False),
                        )
                    except Exception as exc:
                        logger.error("Auto-transcode failed for %s: %s", root_path, exc)

                final_size = (
                    await asyncio.to_thread(
                        lambda: sum(f.stat().st_size for f in root_path.rglob("*") if f.is_file())
                    )
                    if root_path.exists()
                    else 0
                )
                db.register(meta, final_size, root_path)
                invalidate_catalog_caches()
                await asyncio.to_thread(orc.generate_m3u_playlist, root_path, meta)

                if selection_file and selection_file.exists():
                    try:
                        selection_file.unlink()
                    except OSError:
                        pass

                db.queue_update_status(rj_id, "completed")
                reporter.broadcast_event({"type": "job_completed", "rj_id": rj_id})
                hub.broadcast_threadsafe({"type": "queue_updated"})
            except asyncio.CancelledError:
                db.queue_update_status(rj_id, "pending")
                hub.broadcast_threadsafe({"type": "queue_updated"})
                raise
            except Exception as exc:
                db.queue_update_status(rj_id, "error")
                reporter.broadcast_event({"type": "job_failed", "rj_id": rj_id, "error": str(exc)})
                hub.broadcast_threadsafe({"type": "queue_updated"})
                logger.error("Download error for %s: %s", rj_id, exc)

    active_tool_tasks["queue"] = asyncio.create_task(_process_queue())
    return {"status": "started"}


@router.post("/api/queue/pause")
def pause_queue(
    hub: WebSocketHub = Depends(get_ws_hub),
    pause_event: asyncio.Event = Depends(get_queue_pause_event),
):
    pause_event.set()
    hub.broadcast_threadsafe({"type": "queue_updated"})
    return {"status": "paused"}
