import asyncio
import logging
import re
import shutil
import threading
import time
from dataclasses import asdict
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter, Depends, Query

from main.app import get_source_code, get_track_lookup_id
from main.config import ConfigManager
from main.constants import (
    CURATED_BILINGUAL_TAGS,
    find_canonical_tag_entry,
    format_localized_tag_pair,
    get_circle_name,
    get_localized_tag_name,
    iter_tag_alias_keys,
    resolve_tag_translations,
)
from main.db import LibraryVault
from main.dlsite import DLsiteGeoBlockedError, fetch_dlsite_work_info, normalize_dlsite_locale
from main.library import LibraryManager
from main.models import TrackItem
from main.network import NetworkKernel, build_asmr_search_request
from main.orchestrator import Orchestrator
from server.deps import (
    active_tool_progress,
    active_tool_tasks,
    build_work_metadata,
    create_worker_kernel,
    get_config,
    get_db,
    get_kernel,
    get_ws_hub,
    parse_rj_id,
)
from server.errors import BadRequestError, ForbiddenError, NotFoundError
from server.media_utils import build_online_stream_tree
from server.schemas import BatchDeleteWorksRequest
from server.ws_hub import WebSocketHub

logger = logging.getLogger(__name__)
router = APIRouter(tags=["works"])

_WORK_FOLDER_PATTERN = re.compile(r"((?:RJ|VJ|BJ)\d{6,})", re.IGNORECASE)

_CATALOG_CACHE_TTL_SEC = 600.0
_catalog_cache_lock = threading.RLock()
_catalog_cache_epoch = 0
_tags_cache: Tuple[float, List[Dict[str, Any]]] = (0.0, [])
_vas_cache: Tuple[float, List[Dict[str, Any]]] = (0.0, [])
_circles_cache: Tuple[float, List[Dict[str, Any]]] = (0.0, [])


def invalidate_catalog_caches() -> None:
    """Clear in-memory tag, voice-actor, and circle catalog caches after local library mutations."""
    global _catalog_cache_epoch, _tags_cache, _vas_cache, _circles_cache
    with _catalog_cache_lock:
        _catalog_cache_epoch += 1
        _tags_cache = (0.0, [])
        _vas_cache = (0.0, [])
        _circles_cache = (0.0, [])


def _read_catalog_cache(cache_name: str) -> Optional[List[Dict[str, Any]]]:
    with _catalog_cache_lock:
        cache_tuple = globals()[cache_name]
        cached_at, cached_items = cache_tuple
        if cached_items and (time.monotonic() - cached_at) < _CATALOG_CACHE_TTL_SEC:
            return cached_items
        return None


def _get_cache_epoch() -> int:
    with _catalog_cache_lock:
        return _catalog_cache_epoch


def _commit_catalog_cache(
    cache_name: str,
    start_epoch: int,
    upstream: Any,
    items: List[Dict[str, Any]],
) -> None:
    if not isinstance(upstream, list) or len(upstream) == 0:
        return
    with _catalog_cache_lock:
        if start_epoch == _catalog_cache_epoch:
            globals()[cache_name] = (time.monotonic(), items)


async def _fetch_work_meta(
    rj_code: str,
    kernel: NetworkKernel,
) -> Tuple[str, dict, str, str]:
    rj_id = parse_rj_id(rj_code)
    candidates = [rj_id]
    match = re.match(r"^(RJ|VJ|BJ)(\d+)$", rj_id)
    if match:
        prefix, digits = match.group(1), match.group(2)
        if len(digits) == 7:
            candidates.append(f"{prefix}0{digits}")
        elif len(digits) == 8 and digits.startswith("0"):
            candidates.append(f"{prefix}{digits[1:]}")
        candidates.append(digits)

    meta_raw = None
    for candidate in candidates:
        meta_raw = await kernel.fetch(f"/api/workInfo/{candidate}")
        if meta_raw:
            break
    if not meta_raw:
        raise NotFoundError(f"Work '{rj_id}' not found")
    source_code = get_source_code(meta_raw, rj_id)
    track_lookup_id = get_track_lookup_id(meta_raw, rj_id)
    return rj_id, meta_raw, source_code, track_lookup_id


def _lookup_local_work(rj_id: str, db: LibraryVault):
    return db.get_work_by_variant(rj_id)


def _format_search_work(
    item: dict,
    config: ConfigManager,
    db: LibraryVault,
    played_ids: Optional[set] = None,
) -> Dict[str, Any]:
    raw_code = str(item.get("source_id") or item.get("id") or "").upper()
    if raw_code and not raw_code.startswith(("RJ", "VJ", "BJ")):
        raw_code = f"RJ{raw_code}"
    tag_prio = getattr(config, "tag_language_priority", None)
    is_played = False
    if raw_code:
        if played_ids is not None:
            is_played = raw_code in played_ids or (
                raw_code.startswith(("RJ", "VJ", "BJ")) and raw_code[2:] in played_ids
            )
        else:
            is_played = bool(db.play_history_get_work(raw_code))
    raw_tags = item.get("tags") or []
    raw_vas = item.get("vas") or []
    return {
        "id": item.get("id"),
        "rj_id": raw_code,
        "title": item.get("title", "Unknown"),
        "circle": get_circle_name(item),
        "cv": [v["name"] for v in raw_vas if isinstance(v, dict) and v.get("name")],
        "tags": [get_localized_tag_name(t, tag_prio) for t in raw_tags],
        "tag_items": [format_localized_tag_pair(t, tag_prio) for t in raw_tags],
        "cover_url": item.get("mainCoverUrl") or item.get("thumbnailCoverUrl") or item.get("samCoverUrl") or "",
        "rating": item.get("rate_average_2dp", 0.0) or 0.0,
        "price": item.get("price", 0) or 0,
        "dl_count": item.get("dl_count", 0) or 0,
        "release_date": item.get("release_date") or item.get("release", ""),
        "has_subtitle": bool(item.get("has_subtitle", False)),
        "in_library": bool(_lookup_local_work(raw_code, db)) if raw_code else False,
        "is_played": is_played,
    }


def _serialize_track_node(node: TrackItem, root_path: Path) -> Dict[str, Any]:
    try:
        rel_save = node.save_path.relative_to(root_path).as_posix()
    except ValueError:
        rel_save = node.save_path.name

    url_str = str(node.url) if node.url else ""
    return {
        "id": node.id,
        "name": node.title,
        "title": node.title,
        "type": node.type,
        "url": url_str,
        "stream_url": url_str,
        "download_url": url_str,
        "size": node.size,
        "rel_path": rel_save,
        "save_path": rel_save,
        "level": node.level,
        "children": [_serialize_track_node(child, root_path) for child in node.children],
    }


def _resolve_output_dir(config: ConfigManager) -> Path:
    base_dir = Path(config.output_dir)
    if not base_dir.is_absolute():
        base_dir = Path.cwd() / base_dir
    return base_dir


def _matches_work_type(item: dict, work_type: str) -> bool:
    if work_type not in ("0", "2"):
        return True
    want_video = work_type == "2"
    attrs = str(item.get("work_attributes") or "").lower()
    title = str(item.get("title") or "").lower()
    tags_text = " ".join(
        str(t.get("name") if isinstance(t, dict) else t).lower()
        for t in (item.get("tags") or [])
    )
    haystack = f"{attrs} {title} {tags_text}"
    is_video = any(tok in haystack for tok in ("動画", "アニメ", "mp4", "video", "animation"))
    return is_video == want_video


@router.get("/api/search")
async def search_online_works(
    keyword: str = "",
    page: int = Query(default=1, ge=1),
    sort: str = "dl_count",
    order: str = "desc",
    subtitled: bool = False,
    work_type: str = "",
    min_price: int = Query(default=0, ge=0),
    max_price: int = Query(default=0, ge=0),
    db: LibraryVault = Depends(get_db),
    config: ConfigManager = Depends(get_config),
    kernel: NetworkKernel = Depends(get_kernel),
):
    cleaned_keyword = keyword.strip()
    if page == 1 and cleaned_keyword:
        db.search_history_add(cleaned_keyword)

    endpoint, params = build_asmr_search_request(
        keyword=cleaned_keyword,
        page=page,
        sort=sort,
        order=order,
        subtitled=subtitled,
        min_price=min_price,
    )

    res = await kernel.fetch(endpoint, params=params)
    if not res or not isinstance(res, dict) or not res.get("works"):
        return {"works": [], "total_count": 0, "page": page, "total_pages": 1}

    raw_works = list(res["works"])
    if min_price > 0:
        raw_works = [item for item in raw_works if (item.get("price") or 0) >= min_price]
    if max_price > 0:
        raw_works = [item for item in raw_works if (item.get("price") or 0) <= max_price]
    if work_type in ("0", "2"):
        raw_works = [item for item in raw_works if _matches_work_type(item, work_type)]

    played_ids = db.play_history_all_ids()
    formatted = [_format_search_work(item, config, db, played_ids=played_ids) for item in raw_works]
    pagination = res.get("pagination") if isinstance(res.get("pagination"), dict) else {}
    total_count = int(pagination.get("totalCount") or res.get("totalCount") or len(formatted))
    per_page = int(pagination.get("pageSize") or 20)
    total_pages = max(1, (total_count + per_page - 1) // per_page)
    return {
        "works": formatted,
        "total_count": total_count,
        "page": page,
        "total_pages": total_pages,
    }


@router.get("/api/search/history")
def get_search_history(
    limit: int = Query(default=15, ge=1, le=50),
    db: LibraryVault = Depends(get_db),
):
    return {"history": [dict(row) for row in db.search_history_get(limit)]}


@router.get("/api/tags")
async def get_catalog_tags(
    db: LibraryVault = Depends(get_db),
    kernel: NetworkKernel = Depends(get_kernel),
):
    cached = _read_catalog_cache("_tags_cache")
    if cached is not None:
        return {"tags": cached}

    start_epoch = _get_cache_epoch()
    tag_map: Dict[str, Dict[str, Any]] = {}
    alias_to_key: Dict[str, str] = {}

    def _register_aliases(target_key: str, *texts: str, split_slash: bool = True, overwrite: bool = False) -> None:
        for key in iter_tag_alias_keys(list(texts), split_slash=split_slash):
            if overwrite:
                alias_to_key[key] = target_key
            else:
                alias_to_key.setdefault(key, target_key)

    for preset in CURATED_BILINGUAL_TAGS:
        preset_locales = resolve_tag_translations(preset["name"])
        tag_map[preset["name"]] = {
            "id": preset["id"],
            "name": preset["name"],
            "en": preset["en"],
            "ja": preset_locales["ja"] or preset["name"],
            "zh_cn": preset_locales["zh_cn"],
            "zh_tw": preset_locales["zh_tw"],
            "category": preset["category"],
            "count": preset["count"],
        }
        _register_aliases(preset["name"], preset["name"], *preset.get("aliases", ()), split_slash=True)
        _register_aliases(preset["name"], preset["en"], split_slash=False)

    try:
        upstream = await kernel.fetch("/api/tags/")
    except Exception as exc:
        logger.warning("Failed to fetch upstream tags: %s", exc)
        upstream = None

    if isinstance(upstream, list):
        claimed_curated: set[str] = set()
        for raw in upstream:
            if not isinstance(raw, dict):
                continue
            name = str(raw.get("name") or "").strip()
            if not name:
                continue
            count = int(raw.get("count") or 0)
            i18n = raw.get("i18n") if isinstance(raw.get("i18n"), dict) else {}
            locales = resolve_tag_translations(name, i18n)
            en_name = locales["en"]
            curated = find_canonical_tag_entry(name) or (find_canonical_tag_entry(en_name) if en_name else None)
            if curated is not None:
                c_name = curated["name"]
                if c_name not in claimed_curated and c_name != name:
                    tag_map.pop(c_name, None)
                    _register_aliases(name, c_name, *curated.get("aliases", ()), split_slash=True, overwrite=True)
                    _register_aliases(name, curated["en"], split_slash=False, overwrite=True)
                claimed_curated.add(c_name)

            tag_map[name] = {
                "id": raw.get("id") or (curated["id"] if curated else 0),
                "name": name,
                "en": en_name or (curated["en"] if curated else ""),
                "ja": locales["ja"],
                "zh_cn": locales["zh_cn"],
                "zh_tw": locales["zh_tw"],
                "category": curated["category"] if curated else "all",
                "count": max(count, curated["count"] if curated and count == 0 else count),
            }
            i18n_values = [
                str(val.get("name")).strip()
                for val in i18n.values()
                if isinstance(val, dict) and val.get("name")
            ]
            _register_aliases(name, name, *i18n_values, split_slash=True)
            _register_aliases(name, en_name, split_slash=False)
            if curated is not None:
                _register_aliases(name, *curated.get("aliases", ()), split_slash=True)

    # Merge truly unique local library tags without duplicating canonical JA/ZH/EN variants
    for tags_str in db.list_tag_strings():
        for tok in tags_str.split(","):
            t_name = tok.strip()
            if not t_name:
                continue
            low = t_name.lower()
            if t_name in tag_map or low in alias_to_key:
                continue
            curated_local = find_canonical_tag_entry(t_name)
            if curated_local is not None and curated_local["name"] in tag_map:
                _register_aliases(curated_local["name"], t_name, split_slash=True)
                continue
            local_locales = resolve_tag_translations(t_name)
            resolved_en = local_locales["en"]
            if resolved_en and resolved_en.lower() in alias_to_key:
                _register_aliases(alias_to_key[resolved_en.lower()], t_name, split_slash=True)
                continue
            tag_map[t_name] = {
                "id": 0,
                "name": t_name,
                "en": resolved_en,
                "ja": local_locales["ja"],
                "zh_cn": local_locales["zh_cn"],
                "zh_tw": local_locales["zh_tw"],
                "category": "local",
                "count": 1,
            }
            _register_aliases(t_name, t_name, split_slash=True)
            _register_aliases(t_name, resolved_en, split_slash=False)

    merged = sorted(tag_map.values(), key=lambda x: (-int(x.get("count") or 0), str(x.get("name") or "")))
    _commit_catalog_cache("_tags_cache", start_epoch, upstream, merged)
    return {"tags": merged}


@router.get("/api/vas")
async def get_catalog_vas(
    db: LibraryVault = Depends(get_db),
    kernel: NetworkKernel = Depends(get_kernel),
):
    cached = _read_catalog_cache("_vas_cache")
    if cached is not None:
        return {"vas": cached}

    start_epoch = _get_cache_epoch()
    va_map: Dict[str, Dict[str, Any]] = {}
    try:
        upstream = await kernel.fetch("/api/vas/")
    except Exception as exc:
        logger.warning("Failed to fetch upstream VAs: %s", exc)
        upstream = None

    if isinstance(upstream, list):
        for raw in upstream:
            if not isinstance(raw, dict):
                continue
            name = str(raw.get("name") or "").strip()
            if not name:
                continue
            va_map[name] = {
                "id": raw.get("id") or 0,
                "name": name,
                "count": int(raw.get("count") or 0),
            }

    for cv_str in db.list_cv_strings():
        for tok in cv_str.split(","):
            v_name = tok.strip()
            if not v_name:
                continue
            if v_name not in va_map:
                va_map[v_name] = {"id": 0, "name": v_name, "count": 1}

    merged = sorted(va_map.values(), key=lambda x: (-int(x.get("count") or 0), str(x.get("name") or "")))
    _commit_catalog_cache("_vas_cache", start_epoch, upstream, merged)
    return {"vas": merged}


@router.get("/api/circles")
async def get_catalog_circles(
    db: LibraryVault = Depends(get_db),
    kernel: NetworkKernel = Depends(get_kernel),
):
    cached = _read_catalog_cache("_circles_cache")
    if cached is not None:
        return {"circles": cached}

    start_epoch = _get_cache_epoch()
    circle_map: Dict[str, Dict[str, Any]] = {}
    try:
        upstream = await kernel.fetch("/api/circles/")
    except Exception as exc:
        logger.warning("Failed to fetch upstream circles: %s", exc)
        upstream = None

    if isinstance(upstream, list):
        for raw in upstream:
            if not isinstance(raw, dict):
                continue
            c_name = str(raw.get("name") or "").strip()
            if not c_name:
                continue
            circle_map[c_name] = {
                "id": raw.get("id") or 0,
                "name": c_name,
                "count": int(raw.get("count") or 0),
            }

    for local_name, local_count in db.list_circle_counts():
        if local_name in circle_map:
            existing = circle_map[local_name]
            existing["count"] = max(int(existing.get("count") or 0), local_count)
        else:
            circle_map[local_name] = {
                "id": 0,
                "name": local_name,
                "count": local_count,
            }

    merged = sorted(circle_map.values(), key=lambda x: (-int(x.get("count") or 0), str(x.get("name") or "")))
    _commit_catalog_cache("_circles_cache", start_epoch, upstream, merged)
    return {"circles": merged}


# Static /api/works/* routes MUST be registered before /api/works/{rj_code}
@router.get("/api/works/local/facets")
def get_local_work_facets(db: LibraryVault = Depends(get_db)):
    return db.list_local_facets()


@router.get("/api/works/local")
def get_local_works(
    query: str = "",
    sort: str = "downloaded_at",
    order: str = "desc",
    favorites_only: bool = False,
    status: Optional[str] = Query(default=None, pattern="^(unheard|in_progress|heard)$"),
    tag: List[str] = Query(default=[]),
    exclude_tag: List[str] = Query(default=[]),
    cv: Optional[str] = Query(default=None),
    circle: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: LibraryVault = Depends(get_db),
):
    fav_ids = db.list_all_favorite_ids()
    rows, total = db.search(
        query,
        sort=sort,
        order=order,
        limit=limit,
        offset=offset,
        favorites_only=favorites_only,
        status=status,
        tags_include=tag,
        tags_exclude=exclude_tag,
        cv=cv,
        circle=circle,
    )

    played_ids = db.play_history_all_ids()
    items = []
    for row in rows:
        item = dict(row)
        item["is_favorite"] = row["rj_id"] in fav_ids
        item["is_played"] = row["rj_id"] in played_ids
        item["tag_items"] = [
            format_localized_tag_pair(tok.strip())
            for tok in str(item.get("tags") or "").split(",")
            if tok.strip()
        ]
        items.append(item)
    return {"items": items, "total": total}


@router.post("/api/works/scan")
async def scan_library(
    db: LibraryVault = Depends(get_db),
    config: ConfigManager = Depends(get_config),
    kernel: NetworkKernel = Depends(get_kernel),
    hub: WebSocketHub = Depends(get_ws_hub),
):
    base_dir = _resolve_output_dir(config)
    if not base_dir.exists() or not base_dir.is_dir():
        raise BadRequestError(f"Output directory does not exist: {base_dir}")

    existing_task = active_tool_tasks.get("scan")
    if existing_task and not existing_task.done():
        return {"status": "already_running", "added": 0, "message": "Library scan is already running."}

    candidate_count = 0
    for item in base_dir.iterdir():
        if not item.is_dir():
            continue
        match = _WORK_FOLDER_PATTERN.search(item.name)
        if not match:
            continue
        code = match.group(1).upper()
        if not _lookup_local_work(code, db):
            candidate_count += 1

    hub.set_loop(asyncio.get_running_loop())
    active_tool_progress["scan"] = {"running": True, "added": candidate_count, "error": None}

    def _run_sync_scan() -> dict:
        worker_kernel = create_worker_kernel(kernel, config)
        mgr = LibraryManager(db, worker_kernel)
        return mgr.auto_import(
            base_dir,
            lambda code: hub.broadcast_threadsafe(
                {"type": "tool_progress", "tool": "scan", "rj_id": code}
            ),
        )

    async def _run_scan() -> None:
        try:
            stats = await asyncio.to_thread(_run_sync_scan)
            invalidate_catalog_caches()
            active_tool_progress["scan"] = {"running": False, "result": stats, "error": None}
            hub.broadcast_threadsafe({"type": "tool_completed", "tool": "scan", "result": stats})
        except Exception as exc:
            logger.exception("Library scan background task failed")
            active_tool_progress["scan"] = {"running": False, "error": str(exc)}
            hub.broadcast_threadsafe({"type": "tool_completed", "tool": "scan", "error": str(exc)})

    active_tool_tasks["scan"] = asyncio.create_task(_run_scan())
    return {
        "status": "ok",
        "added": candidate_count,
        "message": f"Started scanning {candidate_count} new works in background",
    }


@router.get("/api/works/{rj_code}")
async def get_work(
    rj_code: str,
    db: LibraryVault = Depends(get_db),
    config: ConfigManager = Depends(get_config),
    kernel: NetworkKernel = Depends(get_kernel),
):
    rj_id, meta_raw, source_code, track_lookup_id = await _fetch_work_meta(rj_code, kernel)
    tag_prio = getattr(config, "tag_language_priority", None)
    meta = build_work_metadata(
        meta_raw,
        source_code,
        tag_prio,
    )

    payload = asdict(meta)
    payload["id"] = meta_raw.get("id", track_lookup_id)
    payload["track_lookup_id"] = track_lookup_id
    payload["tag_items"] = [
        format_localized_tag_pair(t, tag_prio) for t in (meta_raw.get("tags") or [])
    ]
    payload["is_favorite"] = db.is_favorite(source_code) or db.is_favorite(rj_id)
    payload["in_library"] = bool(_lookup_local_work(source_code, db) or _lookup_local_work(rj_id, db))
    return payload


@router.get("/api/works/{rj_code}/dlsite")
async def get_work_dlsite_info(
    rj_code: str,
    locale: str = Query(default="ja"),
    refresh: bool = Query(default=False),
    db: LibraryVault = Depends(get_db),
    config: ConfigManager = Depends(get_config),
):
    work_code = parse_rj_id(rj_code)
    dl_locale = normalize_dlsite_locale(locale)

    if not refresh:
        cached = db.get_dlsite_cache(work_code, dl_locale)
        if cached is not None:
            return cached

    try:
        info = await fetch_dlsite_work_info(
            work_code,
            locale=dl_locale,
            proxy=getattr(config, "proxy", None),
            timeout=int(getattr(config, "timeout", 20) or 20),
        )
    except DLsiteGeoBlockedError as exc:
        raise NotFoundError(
            f"DLsite product '{work_code}' is geo-restricted or unavailable in your current region."
        ) from exc
    except Exception as exc:
        logger.warning("DLsite lookup failed for %s (%s): %s", work_code, dl_locale, exc)
        raise BadRequestError(f"Failed to contact DLsite for '{work_code}': {exc}") from exc

    if info is None:
        raise NotFoundError(f"DLsite product '{work_code}' was not found.")

    db.upsert_dlsite_cache(work_code, dl_locale, info)
    return info


@router.get("/api/works/{rj_code}/tracks")
async def get_work_tracks(
    rj_code: str,
    mode: str = Query(default="download"),
    config: ConfigManager = Depends(get_config),
    kernel: NetworkKernel = Depends(get_kernel),
    db: LibraryVault = Depends(get_db),
):
    _rj_id, meta_raw, source_code, track_lookup_id = await _fetch_work_meta(rj_code, kernel)
    tracks_raw = await kernel.fetch(f"/api/tracks/{track_lookup_id}?v=2")
    if tracks_raw is None:
        raise NotFoundError(f"Tracks not found for '{source_code}'")

    if mode.strip().lower() == "stream":
        stream_tree, _counts = build_online_stream_tree(tracks_raw)
        return stream_tree

    meta = build_work_metadata(
        meta_raw,
        source_code,
        getattr(config, "tag_language_priority", None),
    )
    orc = Orchestrator(kernel, config, db)
    root_path = orc.get_save_path(meta)
    hierarchy = orc.parse_hierarchy(tracks_raw, root_path, root_path)
    return [_serialize_track_node(node, root_path) for node in hierarchy]


@router.get("/api/works/{rj_code}/stream-tree")
async def get_work_stream_tree(
    rj_code: str,
    kernel: NetworkKernel = Depends(get_kernel),
):
    _rj_id, _meta_raw, source_code, track_lookup_id = await _fetch_work_meta(rj_code, kernel)
    tracks_raw = await kernel.fetch(f"/api/tracks/{track_lookup_id}?v=2")
    if tracks_raw is None:
        raise NotFoundError(f"Tracks not found for '{source_code}'")

    tree, counts = build_online_stream_tree(tracks_raw)
    return {
        "rj_id": source_code,
        "local_path": None,
        "source": "online",
        "tree": tree,
        "counts": counts,
    }


@router.get("/api/works/{rj_code}/preview")
async def get_work_preview(
    rj_code: str,
    kernel: NetworkKernel = Depends(get_kernel),
):
    rj_id = parse_rj_id(rj_code)
    streams = await kernel.fetch_online_audio_preview(rj_id)
    return {"streams": streams}


def _remove_local_work(
    rj_code: str,
    delete_files: bool,
    db: LibraryVault,
    config: ConfigManager,
) -> str:
    """Remove a single local library entry and optionally its folder inside output_dir."""
    rj_id = parse_rj_id(rj_code)
    row = _lookup_local_work(rj_id, db)
    if row is None:
        raise NotFoundError(f"Local work '{rj_id}' not found in library.")

    stored_id = str(row["rj_id"])
    if delete_files and row["local_path"]:
        output_root = _resolve_output_dir(config).resolve()
        local_path = Path(row["local_path"]).resolve()
        if local_path == output_root or output_root not in local_path.parents:
            raise ForbiddenError("Cannot delete files outside the configured output directory.")
        if local_path.exists() and local_path.is_dir():
            shutil.rmtree(local_path)

    db.delete_work(stored_id)
    return stored_id


@router.post("/api/works/batch-delete")
def batch_delete_local_works(
    req: BatchDeleteWorksRequest,
    db: LibraryVault = Depends(get_db),
    config: ConfigManager = Depends(get_config),
):
    deleted: List[str] = []
    failed: List[Dict[str, str]] = []
    seen = set()
    for raw_id in req.rj_ids:
        key = raw_id.strip().upper()
        if not key or key in seen:
            continue
        seen.add(key)
        try:
            stored_id = _remove_local_work(key, req.delete_files, db, config)
            deleted.append(stored_id)
        except (BadRequestError, ForbiddenError, NotFoundError) as exc:
            failed.append({"rj_id": key, "error": exc.message})

    if deleted:
        invalidate_catalog_caches()

    return {
        "status": "ok",
        "deleted": deleted,
        "failed": failed,
        "deleted_files": bool(req.delete_files),
    }


@router.delete("/api/works/{rj_code}")
def delete_local_work(
    rj_code: str,
    delete_files: bool = Query(default=False),
    db: LibraryVault = Depends(get_db),
    config: ConfigManager = Depends(get_config),
):
    stored_id = _remove_local_work(rj_code, delete_files, db, config)
    invalidate_catalog_caches()
    return {"status": "ok", "rj_id": stored_id, "deleted_files": bool(delete_files)}


@router.get("/api/favorites")
def list_favorites(db: LibraryVault = Depends(get_db)):
    rows = db.favorite_list()
    items = []
    for row in rows:
        item = dict(row)
        item["is_favorite"] = True
        items.append(item)
    return {"items": items, "total": len(items)}


@router.post("/api/favorites/{rj_code}")
def add_favorite(rj_code: str, db: LibraryVault = Depends(get_db)):
    rj_id = parse_rj_id(rj_code)
    db.favorite_add(rj_id)
    return {"status": "ok", "rj_id": rj_id, "is_favorite": True}


@router.delete("/api/favorites/{rj_code}")
def remove_favorite(rj_code: str, db: LibraryVault = Depends(get_db)):
    rj_id = parse_rj_id(rj_code)
    db.favorite_remove(rj_id)
    return {"status": "ok", "rj_id": rj_id, "is_favorite": False}
