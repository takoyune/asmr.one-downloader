import re
from pathlib import Path, PurePosixPath, PureWindowsPath
from typing import Any, Dict, List, Literal, Optional, Tuple

from server.errors import BadRequestError, ForbiddenError

MediaType = Literal["audio", "image", "video", "text", "other"]

AUDIO_EXTS = {".mp3", ".flac", ".wav", ".m4a", ".ogg", ".opus", ".aac"}
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"}
VIDEO_EXTS = {".mp4", ".webm", ".mkv", ".mov"}
TEXT_EXTS = {".txt", ".lrc", ".vtt", ".srt", ".pdf", ".md"}
LYRICS_EXTS = {".lrc", ".vtt", ".srt"}

_LRC_TS_PATTERN = re.compile(r"\[(\d+):(\d+(?:\.\d+)?)\]")
_VTT_CUE_PATTERN = re.compile(
    r"^\s*(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{3})\s*-->\s*(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{3})"
)
_WINDOWS_DRIVE_PATTERN = re.compile(r"^[A-Za-z]:")


def natural_sort_key(text: str) -> List[Any]:
    """Return a natural sorting key splitting numeric runs into integers."""
    return [int(part) if part.isdigit() else part.lower() for part in re.split(r"(\d+)", text)]


def classify_media_type(path: Path) -> MediaType:
    """Classify a file path into audio, image, video, text, or other."""
    ext = path.suffix.lower()
    if ext in AUDIO_EXTS:
        return "audio"
    if ext in IMAGE_EXTS:
        return "image"
    if ext in VIDEO_EXTS:
        return "video"
    if ext in TEXT_EXTS:
        return "text"
    return "other"


def decode_text_bytes(raw: bytes) -> str:
    """Decode text/lyrics bytes trying UTF-8 BOM, UTF-8, Shift-JIS/CP932, EUC-JP, and GB18030."""
    for encoding in ("utf-8-sig", "utf-8", "cp932", "shift_jis", "euc_jp", "gb18030"):
        try:
            return raw.decode(encoding)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="replace")


def _is_within_root(root: Path, target: Path) -> bool:
    return target == root or root in target.parents


def _safe_is_dir(path: Path) -> bool:
    try:
        return path.is_dir()
    except OSError:
        return False


def _safe_is_file(path: Path) -> bool:
    try:
        return path.is_file()
    except OSError:
        return False


def resolve_safe_work_path(work_root: Path, rel_path: str) -> Path:
    """Resolve rel_path strictly inside work_root, raising BadRequestError or ForbiddenError on escape."""
    if not isinstance(rel_path, str) or not rel_path.strip() or "\x00" in rel_path:
        raise BadRequestError("Invalid relative path.")

    cleaned = rel_path.strip()
    if (
        cleaned.startswith(("/", "\\"))
        or PurePosixPath(cleaned).is_absolute()
        or PureWindowsPath(cleaned).is_absolute()
        or bool(_WINDOWS_DRIVE_PATTERN.match(cleaned))
    ):
        raise ForbiddenError("Absolute paths are not allowed.")

    root = work_root.resolve()
    normalized_rel = cleaned.replace("\\", "/")
    candidate = (root / normalized_rel).resolve()

    if not _is_within_root(root, candidate):
        raise ForbiddenError("Access denied: path escapes work directory.")

    return candidate


def find_companion_lyrics(audio_path: Path, work_root: Path) -> Optional[Path]:
    """Find a companion .lrc or .vtt lyrics file within work_root for an audio file."""
    root = work_root.resolve()
    resolved_audio = audio_path.resolve()
    if not _is_within_root(root, resolved_audio):
        return None

    candidates = [
        audio_path.with_suffix(".lrc"),
        Path(f"{audio_path}.lrc"),
        audio_path.with_suffix(".vtt"),
        Path(f"{audio_path}.vtt"),
        audio_path.with_suffix(".srt"),
        Path(f"{audio_path}.srt"),
    ]
    for cand in candidates:
        if _safe_is_file(cand) and _is_within_root(root, cand.resolve()):
            return cand

    parent = audio_path.parent
    if _safe_is_dir(parent) and _is_within_root(root, parent.resolve()):
        try:
            parent_entries = list(parent.iterdir())
        except OSError:
            parent_entries = []
        audio_siblings = [
            p for p in parent_entries
            if _safe_is_file(p) and p.suffix.lower() in AUDIO_EXTS
        ]
        # Only fall back to an arbitrary single lyrics file in the folder when there is only 1 audio track in that folder
        if len(audio_siblings) <= 1:
            for pattern in ("*.lrc", "*.vtt", "*.srt"):
                matches = sorted(
                    (p for p in parent.glob(pattern) if _safe_is_file(p)),
                    key=lambda p: natural_sort_key(p.name),
                )
                for match in matches:
                    if _is_within_root(root, match.resolve()):
                        return match

    return None


def _parse_vtt_content(content: str) -> List[Dict[str, Any]]:
    entries: List[Dict[str, Any]] = []
    lines = content.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        match = _VTT_CUE_PATTERN.match(line)
        if not match:
            i += 1
            continue

        hours = int(match.group(1) or 0)
        mins = int(match.group(2))
        secs = int(match.group(3))
        millis = int(match.group(4))
        ms = ((hours * 3600) + (mins * 60) + secs) * 1000 + millis

        i += 1
        cue_lines: List[str] = []
        while i < len(lines) and lines[i].strip() != "":
            cue_lines.append(lines[i].strip())
            i += 1

        text = " ".join(cue_lines).strip()
        if text:
            entries.append({"ms": ms, "text": text})
        i += 1

    entries.sort(key=lambda item: item["ms"])
    return entries


def _parse_lrc_content(content: str) -> List[Dict[str, Any]]:
    entries: List[Dict[str, Any]] = []
    for raw_line in content.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        matches = list(_LRC_TS_PATTERN.finditer(line))
        if not matches:
            continue
        text = line[matches[-1].end() :].strip()
        if not text:
            continue
        for match in matches:
            mins = int(match.group(1))
            secs = float(match.group(2))
            ms = int(round((mins * 60 + secs) * 1000))
            entries.append({"ms": ms, "text": text})

    entries.sort(key=lambda item: item["ms"])
    return entries


def parse_lyrics_text(content: str, filename: str = "") -> List[Dict[str, Any]]:
    """Parse timed .lrc, .vtt, or .srt content string into sorted [{ms, text}] entries."""
    ext = Path(filename).suffix.lower() if filename else ""
    if ext in {".vtt", ".srt"} or content.lstrip().startswith("WEBVTT") or "-->" in content:
        vtt_entries = _parse_vtt_content(content)
        if vtt_entries:
            return vtt_entries
    return _parse_lrc_content(content)


def parse_lyrics_entries(path: Path) -> List[Dict[str, Any]]:
    """Parse timed .lrc or .vtt lyrics file into sorted [{ms, text}] entries with encoding fallback."""
    if not path.is_file():
        return []
    content = decode_text_bytes(path.read_bytes())
    return parse_lyrics_text(content, path.name)


def build_local_file_tree(work_root: Path) -> Tuple[List[Dict[str, Any]], Dict[str, int]]:
    """Build a naturally sorted directory tree and media-type counts for work_root."""
    counts: Dict[str, int] = {
        "audio": 0,
        "image": 0,
        "video": 0,
        "text": 0,
        "other": 0,
    }
    root = work_root.resolve()
    visited_dirs = {root}

    def _walk(current_dir: Path) -> List[Dict[str, Any]]:
        try:
            entries = list(current_dir.iterdir())
        except OSError:
            return []

        dirs = sorted(
            (e for e in entries if _safe_is_dir(e)),
            key=lambda e: natural_sort_key(e.name),
        )
        files = sorted(
            (e for e in entries if _safe_is_file(e)),
            key=lambda e: natural_sort_key(e.name),
        )

        nodes: List[Dict[str, Any]] = []
        for directory in dirs:
            try:
                resolved_dir = directory.resolve()
            except OSError:
                continue
            if not _is_within_root(root, resolved_dir) or resolved_dir in visited_dirs:
                continue
            try:
                rel_posix = resolved_dir.relative_to(root).as_posix()
            except ValueError:
                continue
            visited_dirs.add(resolved_dir)
            nodes.append(
                {
                    "name": directory.name,
                    "rel_path": rel_posix,
                    "type": "folder",
                    "children": _walk(directory),
                }
            )

        for file_path in files:
            try:
                resolved_file = file_path.resolve()
                if not _is_within_root(root, resolved_file):
                    continue
                rel_posix = resolved_file.relative_to(root).as_posix()
                size = file_path.stat().st_size
            except (OSError, ValueError):
                continue

            media_type = classify_media_type(file_path)
            counts[media_type] += 1
            has_lyrics = (
                media_type == "audio"
                and find_companion_lyrics(file_path, root) is not None
            )
            nodes.append(
                {
                    "name": file_path.name,
                    "rel_path": rel_posix,
                    "type": media_type,
                    "size": size,
                    "ext": file_path.suffix.lower(),
                    "has_lyrics": has_lyrics,
                }
            )
        return nodes

    return _walk(root), counts


def _normalize_stem(filename: str) -> str:
    stem = Path(filename).stem
    for ext in AUDIO_EXTS:
        if stem.lower().endswith(ext):
            stem = stem[: -len(ext)]
            break
    return stem.strip().lower()


def build_online_stream_tree(
    tracks_raw: List[dict],
) -> Tuple[List[Dict[str, Any]], Dict[str, int]]:
    """Build an unfiltered multi-folder online stream tree from ASMR.ONE /api/tracks/{id}?v=2 payload,
    preserving all folders/files and pairing companion .lrc/.vtt/.srt lyrics with audio tracks.
    """
    counts: Dict[str, int] = {
        "audio": 0,
        "image": 0,
        "video": 0,
        "text": 0,
        "other": 0,
    }
    lyrics_by_dir_stem: Dict[Tuple[str, str], str] = {}
    lyrics_by_stem: Dict[str, str] = {}

    def _collect_lyrics(nodes: List[dict], parent_rel: str = "") -> None:
        for node in nodes:
            title = str(node.get("title") or "Unknown").strip()
            rel_path = f"{parent_rel}/{title}" if parent_rel else title
            if node.get("type") == "folder":
                _collect_lyrics(node.get("children") or [], rel_path)
            else:
                ext = Path(title).suffix.lower()
                stream_url = str(node.get("mediaStreamUrl") or node.get("mediaDownloadUrl") or "")
                if ext in LYRICS_EXTS and stream_url:
                    stem_key = _normalize_stem(title)
                    lyrics_by_dir_stem[(parent_rel, stem_key)] = stream_url
                    lyrics_by_stem.setdefault(stem_key, stream_url)

    _collect_lyrics(tracks_raw)

    def _convert(nodes: List[dict], parent_rel: str = "", level: int = 0) -> List[Dict[str, Any]]:
        result: List[Dict[str, Any]] = []
        for idx, node in enumerate(nodes):
            title = str(node.get("title") or f"Item_{idx + 1}").strip()
            rel_path = f"{parent_rel}/{title}" if parent_rel else title
            if node.get("type") == "folder":
                children = _convert(node.get("children") or [], rel_path, level + 1)
                result.append(
                    {
                        "id": f"dir:{rel_path}",
                        "name": title,
                        "title": title,
                        "rel_path": rel_path,
                        "save_path": rel_path,
                        "type": "folder",
                        "url": "",
                        "size": 0,
                        "level": level,
                        "children": children,
                    }
                )
                continue

            file_path_obj = Path(title)
            ext = file_path_obj.suffix.lower()
            media_type = classify_media_type(file_path_obj)
            raw_type = str(node.get("type") or "").lower()
            if media_type == "other" and raw_type in ("audio", "image", "video", "text"):
                media_type = raw_type  # type: ignore[assignment]
            counts[media_type] += 1

            download_url = str(node.get("mediaDownloadUrl") or node.get("mediaStreamUrl") or "")
            stream_url = str(node.get("mediaStreamUrl") or download_url)
            low_quality_url = str(node.get("streamLowQualityUrl") or "")
            duration = float(node.get("duration") or 0.0)
            size = int(node.get("size") or 0)

            lyrics_url = ""
            if media_type == "audio":
                stem_key = _normalize_stem(title)
                lyrics_url = (
                    lyrics_by_dir_stem.get((parent_rel, stem_key))
                    or lyrics_by_stem.get(stem_key)
                    or ""
                )

            result.append(
                {
                    "id": str(node.get("hash") or node.get("id") or f"file:{rel_path}"),
                    "name": title,
                    "title": title,
                    "rel_path": rel_path,
                    "save_path": rel_path,
                    "type": media_type,
                    "url": download_url,
                    "stream_url": stream_url,
                    "low_quality_url": low_quality_url,
                    "download_url": download_url,
                    "duration": duration,
                    "size": size,
                    "ext": ext,
                    "level": level,
                    "has_lyrics": bool(lyrics_url),
                    "lyrics_url": lyrics_url,
                    "children": [],
                }
            )
        return result

    return _convert(tracks_raw), counts
