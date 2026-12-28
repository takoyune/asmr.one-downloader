import ipaddress
import logging
import mimetypes
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import AsyncIterator, Dict, Iterator, Optional, Tuple
import yarl

from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.responses import JSONResponse, StreamingResponse

from main.config import ConfigManager
from main.constants import HOSTNAME_MIRRORS, normalize_work_code
from main.db import LibraryVault
from main.network import NetworkKernel
from server.deps import get_config, get_db, get_kernel, parse_rj_id
from server.errors import AppAPIError, BadRequestError, ForbiddenError, NotFoundError, build_error_envelope
from server.media_utils import (
    build_local_file_tree,
    decode_text_bytes,
    find_companion_lyrics,
    parse_lyrics_entries,
    parse_lyrics_text,
    resolve_safe_work_path,
)
from server.schemas import PlayHistoryUpsertRequest

logger = logging.getLogger(__name__)
router = APIRouter(tags=["media"])

_STREAM_CHUNK_SIZE = 64 * 1024
_MAX_LYRICS_BYTES = 2 * 1024 * 1024  # 2 MiB cap on online lyrics payloads
_MAX_UPSTREAM_REDIRECTS = 5
_LOOPBACK_HOSTS = {"127.0.0.1", "::1", "localhost", "::ffff:127.0.0.1"}
_RANGE_RE = re.compile(r"^bytes=(\d*)-(\d*)$", re.IGNORECASE)
_UNSAFE_INLINE_CONTENT_TYPES = {
    "text/html",
    "application/xhtml+xml",
    "image/svg+xml",
    "text/javascript",
    "application/javascript",
    "text/xml",
    "application/xml",
    "text/xsl",
    "multipart/related",
}
_ATTACHMENT_ONLY_EXTS = {
    ".html",
    ".htm",
    ".svg",
    ".xhtml",
    ".xml",
    ".xsl",
    ".js",
    ".mjs",
    ".mhtml",
}

_ALLOWED_STREAM_DOMAIN_SUFFIXES = (
    "asmr.one",
    "asmr-100.com",
    "asmr-200.com",
    "asmr-300.com",
    "kiko-play-niptan.one",
    "dlsite.com",
    "dlsite.jp",
)

_MIME_OVERRIDES = {
    ".mp3": "audio/mpeg",
    ".flac": "audio/flac",
    ".wav": "audio/wav",
    ".m4a": "audio/mp4",
    ".ogg": "audio/ogg",
    ".opus": "audio/opus",
    ".aac": "audio/aac",
    ".webp": "image/webp",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".mkv": "video/x-matroska",
    ".mov": "video/quicktime",
    ".vtt": "text/vtt; charset=utf-8",
    ".lrc": "text/plain; charset=utf-8",
    ".srt": "text/plain; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".pdf": "application/pdf",
}


def _normalize_lookup_code(work_code: str) -> str:
    cleaned = work_code.strip()
    normalized = normalize_work_code(cleaned)
    if not normalized or normalized != cleaned.upper():
        raise BadRequestError(
            f"Invalid work code: '{work_code}'. Must be a numeric ID like RJ01234567, VJ01234567, or BJ01234567."
        )
    return normalized


def _resolve_work_root(work_code: str, db: LibraryVault) -> Tuple[str, Path]:
    rj_id = _normalize_lookup_code(work_code)
    row = db.get_work(rj_id)
    if row is None and rj_id.startswith(("RJ", "VJ", "BJ")):
        row = db.get_work(rj_id[2:])
    if row is None or not row["local_path"]:
        raise NotFoundError(f"Local work '{rj_id}' not found in library.")

    work_root = Path(row["local_path"])
    if not work_root.exists() or not work_root.is_dir():
        raise NotFoundError(f"Local directory for '{rj_id}' does not exist on disk.")
    return str(row["rj_id"]), work_root


def _guess_media_type(file_path: Path) -> str:
    ext = file_path.suffix.lower()
    if ext in _MIME_OVERRIDES:
        return _MIME_OVERRIDES[ext]
    guessed, _ = mimetypes.guess_type(str(file_path))
    return guessed or "application/octet-stream"


def _security_headers_for_path(path_or_name: str) -> dict:
    ext = Path(path_or_name).suffix.lower()
    headers = {"X-Content-Type-Options": "nosniff"}
    if ext in _ATTACHMENT_ONLY_EXTS:
        safe_name = Path(path_or_name).name.replace('"', "_") or "download"
        headers["Content-Disposition"] = f'attachment; filename="{safe_name}"'
    return headers


def _is_public_mirror_host(url_str: str) -> bool:
    """Return True if url_str uses http(s) with a non-loopback, non-private, non-local host."""
    if not url_str or not isinstance(url_str, str):
        return False
    try:
        parsed = yarl.URL(url_str.strip())
    except Exception:
        return False
    if parsed.scheme not in ("http", "https") or not parsed.host:
        return False
    host = parsed.host.strip("[]").lower().rstrip(".")
    if not host or host == "localhost" or host.endswith(".localhost"):
        return False
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        return True
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    if (
        ip.is_loopback
        or ip.is_private
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    ):
        return False
    return True


def _validate_allowed_stream_url(raw_url: str, config: ConfigManager) -> yarl.URL:
    if not raw_url or not isinstance(raw_url, str):
        raise BadRequestError("Missing stream URL.")
    try:
        parsed = yarl.URL(raw_url.strip())
    except Exception:
        raise BadRequestError("Invalid stream URL.")

    if parsed.scheme not in ("http", "https") or not parsed.host:
        raise BadRequestError("Stream URL must use http or https with a valid hostname.")

    if not _is_public_mirror_host(str(parsed)):
        raise ForbiddenError(f"Host '{parsed.host}' is not a public media host.")

    host = parsed.host.lower()
    mirror_hosts = {
        yarl.URL(m).host.lower()
        for m in ([config.mirror] + list(HOSTNAME_MIRRORS))
        if m and _is_public_mirror_host(m) and yarl.URL(m).host
    }
    allowed = host in mirror_hosts or any(
        host == suffix or host.endswith(f".{suffix}")
        for suffix in _ALLOWED_STREAM_DOMAIN_SUFFIXES
    )
    if not allowed:
        raise ForbiddenError(f"Host '{host}' is not in the allowed ASMR.ONE media host allowlist.")
    return parsed


async def _fetch_validated_upstream(
    kernel: NetworkKernel,
    initial_url: yarl.URL,
    config: ConfigManager,
    headers: Optional[Dict[str, str]] = None,
    max_redirects: int = _MAX_UPSTREAM_REDIRECTS,
):
    """Stream upstream URL with redirect-hop SSRF validation."""
    current_url = initial_url
    for _ in range(max_redirects + 1):
        try:
            upstream_resp = await kernel.stream(
                current_url,
                headers=headers or None,
                allow_redirects=False,
            )
        except TypeError:
            upstream_resp = await kernel.stream(current_url, headers=headers or None)

        if upstream_resp.status in (301, 302, 303, 307, 308):
            redirect_loc = (upstream_resp.headers.get("Location") or "").strip()
            upstream_resp.close()
            if not redirect_loc:
                raise BadRequestError("Upstream redirect missing Location header.")
            current_url = _validate_allowed_stream_url(
                str(current_url.join(yarl.URL(redirect_loc))),
                config,
            )
            continue
        return upstream_resp, current_url

    raise BadRequestError("Too many redirects from upstream media server.")


async def _read_limited_bytes(upstream_resp, max_bytes: int) -> bytes:
    """Read up to max_bytes + 1 bytes via chunked stream to bound memory usage."""
    content = getattr(upstream_resp, "content", None)
    iter_chunked = getattr(content, "iter_chunked", None)
    if callable(iter_chunked):
        chunk_iter = iter_chunked(_STREAM_CHUNK_SIZE)
        if hasattr(chunk_iter, "__aiter__") and type(chunk_iter).__module__ != "unittest.mock":
            chunks = bytearray()
            async for chunk in chunk_iter:
                if not chunk:
                    continue
                remaining = (max_bytes + 1) - len(chunks)
                if remaining <= 0:
                    break
                chunks.extend(chunk[:remaining])
                if len(chunks) > max_bytes:
                    break
            return bytes(chunks[:max_bytes])
    raw_bytes = await upstream_resp.read()
    return raw_bytes[:max_bytes]


def _parse_byte_range(range_header: str, file_size: int) -> Optional[Tuple[int, int]]:
    first_range = range_header.strip().split(",")[0].strip()
    if not first_range.lower().startswith("bytes=") and range_header.strip().lower().startswith("bytes="):
        first_range = f"bytes={first_range}"
    match = _RANGE_RE.match(first_range)
    if not match or file_size <= 0:
        return None

    start_str, end_str = match.group(1), match.group(2)
    if not start_str and not end_str:
        return None

    if not start_str:
        suffix_len = int(end_str)
        if suffix_len <= 0:
            return None
        start = max(0, file_size - suffix_len)
        end = file_size - 1
        return start, end

    start = int(start_str)
    end = int(end_str) if end_str else file_size - 1
    if start < 0 or start >= file_size or end < start:
        return None

    return start, min(end, file_size - 1)


def _iter_file_range(file_path: Path, start: int, end: int) -> Iterator[bytes]:
    if end < start:
        return
    with open(file_path, "rb") as handle:
        handle.seek(start)
        remaining = end - start + 1
        while remaining > 0:
            chunk = handle.read(min(_STREAM_CHUNK_SIZE, remaining))
            if not chunk:
                break
            remaining -= len(chunk)
            yield chunk


def open_directory_in_os(path: Path) -> None:
    """Open a local directory in the host OS file manager."""
    if sys.platform == "win32":
        os.startfile(str(path))  # type: ignore[attr-defined]
    elif sys.platform == "darwin":
        subprocess.Popen(["open", str(path)])
    else:
        subprocess.Popen(["xdg-open", str(path)])


@router.get("/api/works/{work_code}/files")
def get_work_files(work_code: str, db: LibraryVault = Depends(get_db)):
    rj_id, work_root = _resolve_work_root(work_code, db)
    tree, counts = build_local_file_tree(work_root)
    return {
        "rj_id": rj_id,
        "local_path": str(work_root),
        "tree": tree,
        "counts": counts,
    }


@router.api_route("/api/media/stream", methods=["GET", "HEAD"])
def stream_media(
    request: Request,
    work_code: str = Query(...),
    rel_path: str = Query(...),
    db: LibraryVault = Depends(get_db),
):
    _rj_id, work_root = _resolve_work_root(work_code, db)
    file_path = resolve_safe_work_path(work_root, rel_path)
    if not file_path.is_file():
        raise NotFoundError(f"Media file not found: {rel_path}")

    file_size = file_path.stat().st_size
    media_type = _guess_media_type(file_path)
    sec_headers = _security_headers_for_path(file_path.name)
    range_header = request.headers.get("range")

    if not range_header:
        headers = {
            "Accept-Ranges": "bytes",
            "Content-Length": str(file_size),
            **sec_headers,
        }
        if request.method == "HEAD":
            return Response(status_code=200, media_type=media_type, headers=headers)
        return StreamingResponse(
            _iter_file_range(file_path, 0, file_size - 1),
            status_code=200,
            media_type=media_type,
            headers=headers,
        )

    parsed_range = _parse_byte_range(range_header, file_size)
    if parsed_range is None:
        return JSONResponse(
            status_code=416,
            content=build_error_envelope(
                "range_not_satisfiable",
                "Requested range is not satisfiable.",
                {"file_size": file_size, "range": range_header},
            ),
            headers={"Content-Range": f"bytes */{file_size}", **sec_headers},
        )

    start, end = parsed_range
    content_length = end - start + 1
    headers = {
        "Accept-Ranges": "bytes",
        "Content-Range": f"bytes {start}-{end}/{file_size}",
        "Content-Length": str(content_length),
        **sec_headers,
    }
    if request.method == "HEAD":
        return Response(status_code=206, media_type=media_type, headers=headers)
    return StreamingResponse(
        _iter_file_range(file_path, start, end),
        status_code=206,
        media_type=media_type,
        headers=headers,
    )


@router.api_route("/api/media/proxy", methods=["GET", "HEAD"])
async def proxy_online_media(
    request: Request,
    url: str = Query(...),
    config: ConfigManager = Depends(get_config),
    kernel: NetworkKernel = Depends(get_kernel),
):
    parsed_url = _validate_allowed_stream_url(url, config)
    req_headers = {}
    range_header = request.headers.get("range")
    if range_header:
        req_headers["Range"] = range_header

    try:
        upstream_resp, final_url = await _fetch_validated_upstream(
            kernel,
            parsed_url,
            config,
            headers=req_headers or None,
        )
    except AppAPIError:
        raise
    except Exception:
        raise NotFoundError("Failed to connect to upstream media stream.")

    if upstream_resp.status == 404:
        upstream_resp.close()
        raise NotFoundError("Upstream media file not found.")
    if upstream_resp.status >= 400 and upstream_resp.status != 416:
        status_code = upstream_resp.status
        upstream_resp.close()
        raise BadRequestError(f"Upstream media server returned HTTP {status_code}.")

    url_name = Path(final_url.path).name or Path(parsed_url.path).name or "stream"
    upstream_ct = (upstream_resp.headers.get("Content-Type") or "").split(";")[0].strip().lower()
    if upstream_ct in _UNSAFE_INLINE_CONTENT_TYPES:
        media_type = "application/octet-stream"
    elif upstream_ct and upstream_ct != "application/octet-stream":
        media_type = upstream_ct
    else:
        media_type = _guess_media_type(Path(url_name))
    sec_headers = _security_headers_for_path(url_name)
    if media_type == "application/octet-stream" and "Content-Disposition" not in sec_headers:
        safe_name = Path(url_name).name.replace('"', "_") or "download"
        sec_headers["Content-Disposition"] = f'attachment; filename="{safe_name}"'
    out_headers = {"Accept-Ranges": "bytes", **sec_headers}
    for header_name in ("Content-Length", "Content-Range", "ETag", "Last-Modified"):
        val = upstream_resp.headers.get(header_name)
        if val:
            out_headers[header_name] = val

    status_code = upstream_resp.status
    if request.method == "HEAD":
        upstream_resp.close()
        return Response(status_code=status_code, media_type=media_type, headers=out_headers)

    async def _iter_upstream() -> AsyncIterator[bytes]:
        try:
            async for chunk in upstream_resp.content.iter_chunked(_STREAM_CHUNK_SIZE):
                if chunk:
                    yield chunk
        finally:
            upstream_resp.close()

    return StreamingResponse(
        _iter_upstream(),
        status_code=status_code,
        media_type=media_type,
        headers=out_headers,
    )


@router.get("/api/media/online-lyrics")
async def get_online_media_lyrics(
    url: str = Query(...),
    config: ConfigManager = Depends(get_config),
    kernel: NetworkKernel = Depends(get_kernel),
):
    parsed_url = _validate_allowed_stream_url(url, config)
    try:
        upstream_resp, final_url = await _fetch_validated_upstream(kernel, parsed_url, config)
    except AppAPIError:
        raise
    except Exception as exc:
        logger.warning("Failed to fetch online lyrics from %s: %s", parsed_url, exc)
        return {"found": False, "source_file": None, "lines": []}

    try:
        if upstream_resp.status != 200:
            return {"found": False, "source_file": None, "lines": []}
        raw_bytes = await _read_limited_bytes(upstream_resp, _MAX_LYRICS_BYTES)
    finally:
        upstream_resp.close()

    filename = Path(final_url.path).name or Path(parsed_url.path).name or "online.lrc"
    text = decode_text_bytes(raw_bytes)
    lines = parse_lyrics_text(text, filename)
    return {
        "found": len(lines) > 0,
        "source_file": filename,
        "lines": lines,
        "text": text,
    }


@router.get("/api/media/lyrics")
def get_media_lyrics(
    work_code: str = Query(...),
    rel_path: str = Query(...),
    db: LibraryVault = Depends(get_db),
):
    _rj_id, work_root = _resolve_work_root(work_code, db)
    target_path = resolve_safe_work_path(work_root, rel_path)
    if not target_path.is_file():
        return {"found": False, "source_file": None, "lines": []}

    if target_path.suffix.lower() in {".lrc", ".vtt", ".srt"}:
        lyrics_path: Optional[Path] = target_path
    else:
        lyrics_path = find_companion_lyrics(target_path, work_root)

    if lyrics_path is None:
        return {"found": False, "source_file": None, "lines": []}

    lines = parse_lyrics_entries(lyrics_path)
    source_rel = lyrics_path.resolve().relative_to(work_root.resolve()).as_posix()
    return {
        "found": True,
        "source_file": source_rel,
        "lines": lines,
    }


@router.get("/api/history/play")
def get_play_history(
    limit: int = Query(default=100, ge=1, le=2000),
    db: LibraryVault = Depends(get_db),
):
    return {"items": [dict(row) for row in db.play_history_get(limit)]}


@router.post("/api/history/play")
def upsert_play_history(
    req: PlayHistoryUpsertRequest,
    db: LibraryVault = Depends(get_db),
):
    rj_id = parse_rj_id(req.rj_id)
    db.play_history_upsert(
        rj_id=rj_id,
        title=req.title,
        cover_url=req.cover_url,
        track_path=req.track_path,
        track_title=req.track_title,
        position_sec=req.position_sec,
    )
    return {"status": "ok", "rj_id": rj_id, "is_played": True}


@router.delete("/api/history/play/{rj_code}")
def delete_play_history(
    rj_code: str,
    db: LibraryVault = Depends(get_db),
):
    rj_id = parse_rj_id(rj_code)
    db.play_history_remove(rj_id)
    return {"status": "ok", "rj_id": rj_id, "is_played": False}


@router.post("/api/works/{work_code}/open-folder")
def open_work_folder(
    work_code: str,
    request: Request,
    db: LibraryVault = Depends(get_db),
):
    client_host = request.client.host if request.client else None
    if client_host not in _LOOPBACK_HOSTS:
        raise ForbiddenError("Opening local folders is restricted to loopback clients.")

    _rj_id, work_root = _resolve_work_root(work_code, db)
    open_directory_in_os(work_root)
    return {"status": "ok", "path": str(work_root)}
