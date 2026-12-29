import asyncio
import importlib.util
import os
import platform
import re
import shutil
import signal
import subprocess
import sys
import threading
import time
from collections import Counter, deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter, Depends, Query, Request
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError

from main import constants as constants_mod
from main.config import ConfigManager, ConfigSchema
from main.db import LibraryVault
from main.network import NetworkDiagnostics
from main.updater import GitHubUpdater
from server.deps import get_config, get_db, get_ws_hub, reset_kernel
from server.errors import AppAPIError
from server.routes.media import _is_public_mirror_host
from server.schemas import SettingsUpdate, serialize_config
from server.ws_hub import WebSocketHub

router = APIRouter(tags=["system"])

_LOG_HEADER_RE = re.compile(r"^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}|^\d{2}:\d{2}:\d{2}\s+\|")
_UPDATE_CACHE_TTL_SECONDS = 300.0
_update_cache_lock = threading.Lock()
_update_cache_entry: Optional[Tuple[float, str, Dict[str, Any]]] = None
_shutdown_lock = threading.Lock()
_shutdown_scheduled = False


def get_cache_dir() -> Path:
    return Path.cwd() / ".cache"


@router.get("/api/settings")
def get_settings(config: ConfigManager = Depends(get_config)):
    return serialize_config(config)


@router.post("/api/settings")
async def update_settings(
    settings: SettingsUpdate,
    config: ConfigManager = Depends(get_config),
    hub: WebSocketHub = Depends(get_ws_hub),
):
    update_data = settings.model_dump(exclude_unset=True)
    if "dns" in update_data and update_data["dns"] is None:
        update_data["dns"] = ""
    if "output_dir" in update_data and not str(update_data["output_dir"] or "").strip():
        raise RequestValidationError(
            [{"loc": ("body", "output_dir"), "msg": "output_dir cannot be empty", "type": "value_error"}]
        )
    if "mirror" in update_data and update_data["mirror"] is not None:
        m_val = str(update_data["mirror"]).strip()
        if not m_val.startswith(("http://", "https://")):
            raise RequestValidationError(
                [{"loc": ("body", "mirror"), "msg": "mirror must start with http:// or https://", "type": "value_error"}]
            )
        if not _is_public_mirror_host(m_val):
            raise RequestValidationError(
                [{"loc": ("body", "mirror"), "msg": "mirror must be a public HTTP(S) host", "type": "value_error"}]
            )
    merged = serialize_config(config)
    merged.update(update_data)

    try:
        validated = ConfigSchema(**merged)
    except ValidationError as exc:
        raise RequestValidationError(exc.errors())

    def _norm_opt_str(v: object) -> str:
        return str(v or "").strip()

    prev_network_tuple = (
        _norm_opt_str(getattr(config, "proxy", None)),
        _norm_opt_str(getattr(config, "dns", None)),
        getattr(config, "timeout", None),
    )

    snapshot = {key: getattr(config, key, None) for key in ConfigSchema.model_fields.keys()}
    for key in ConfigSchema.model_fields.keys():
        val = getattr(validated, key)
        if key == "output_dir":
            setattr(config, key, Path(val))
        else:
            setattr(config, key, val)

    try:
        config.save(raise_on_error=True)
    except OSError as exc:
        for key, prev_val in snapshot.items():
            setattr(config, key, prev_val)
        raise AppAPIError(500, "config_save_failed", f"Failed to write config.json: {exc}")

    new_network_tuple = (
        _norm_opt_str(getattr(config, "proxy", None)),
        _norm_opt_str(getattr(config, "dns", None)),
        getattr(config, "timeout", None),
    )
    if new_network_tuple != prev_network_tuple:
        await reset_kernel()

    serialized = serialize_config(config)
    hub.broadcast_threadsafe(
        {
            "type": "settings_updated",
            "mirror": serialized.get("mirror", ""),
        }
    )
    return serialized


@router.get("/api/stats")
def get_stats(db: LibraryVault = Depends(get_db)):
    total_works, total_size = db.get_summary()
    queue = db.queue_get_all()
    queue_length = len(queue)
    avg_size = total_size / total_works if total_works > 0 else 0
    lib_stats = db.library_file_stats()
    favorites_count = lib_stats["favorites_count"]
    top_circles = lib_stats["top_circles"]

    tag_counter: Counter[str] = Counter()
    for tags_str in db.list_tag_strings():
        for raw_tag in tags_str.split(","):
            cleaned = raw_tag.strip()
            if cleaned:
                tag_counter[cleaned] += 1
    top_tags = [{"name": tag, "count": count} for tag, count in tag_counter.most_common(15)]

    return {
        "total_works": total_works,
        "total_size": total_size,
        "queue_length": queue_length,
        "avg_size": avg_size,
        "favorites_count": favorites_count,
        "top_circles": top_circles,
        "top_tags": top_tags,
    }


def _serialize_mirror_results(
    results: List[Tuple[str, float, Optional[str], Optional[str]]],
) -> List[Dict[str, Any]]:
    return [
        {
            "url": r[0],
            "latency_ms": int(r[1] * 1000) if r[1] != float("inf") else -1,
            "error": r[2],
            # Trust our live probe for reachability; never mask local failures with UptimeRobot's "UP".
            "status": "UP" if (r[2] is None and r[1] != float("inf")) else "DOWN",
        }
        for r in results
    ]


@router.get("/api/mirrors")
async def get_mirrors(config: ConfigManager = Depends(get_config)):
    results = await NetworkDiagnostics.get_all_latencies(config.proxy, getattr(config, "dns", None))
    return _serialize_mirror_results(results)


@router.post("/api/mirrors/select-fastest")
async def select_fastest_mirror(
    config: ConfigManager = Depends(get_config),
    hub: WebSocketHub = Depends(get_ws_hub),
):
    results = await NetworkDiagnostics.get_all_latencies(config.proxy, getattr(config, "dns", None))
    serialized_mirrors = _serialize_mirror_results(results)
    valid = [r for r in results if r[2] is None and r[1] != float("inf")]
    if valid:
        fastest = valid[0][0]
        prev_mirror = config.mirror
        config.mirror = fastest
        try:
            config.save(raise_on_error=True)
        except OSError as exc:
            config.mirror = prev_mirror
            raise AppAPIError(500, "config_save_failed", f"Failed to write config.json: {exc}")
        hub.broadcast_threadsafe({"type": "settings_updated", "mirror": fastest})
        return {"status": "ok", "fastest": fastest, "mirrors": serialized_mirrors}
    return {
        "status": "error",
        "message": "All mirrors failed",
        "mirrors": serialized_mirrors,
    }


@router.post("/api/system/db/repair")
def repair_db(db: LibraryVault = Depends(get_db)):
    success, msg = db.repair_database()
    if not success:
        return {"status": "error", "message": msg}
    return {"status": "ok", "message": msg}


@router.get("/api/system/cache/scan")
def scan_cache():
    cache_dir = get_cache_dir()
    if not cache_dir.exists():
        return {"file_count": 0, "total_size": 0}

    total_size = 0
    file_count = 0
    for f in cache_dir.rglob("*"):
        try:
            if f.is_file():
                total_size += f.stat().st_size
                file_count += 1
        except OSError:
            continue
    return {"file_count": file_count, "total_size": total_size}


@router.post("/api/system/cache/clean")
def clean_cache(db: LibraryVault = Depends(get_db)):
    cache_dir = get_cache_dir()
    if cache_dir.exists():
        queued_ids = db.list_queue_ids()
        for entry in list(cache_dir.iterdir()):
            try:
                if entry.is_dir():
                    shutil.rmtree(entry, ignore_errors=True)
                elif entry.is_file():
                    if entry.suffix.lower() == ".json" and entry.stem.upper() in queued_ids:
                        continue
                    entry.unlink()
            except OSError:
                continue
    return {"status": "ok"}


@router.get("/api/system/info")
def get_system_info():
    capabilities: Dict[str, bool] = {
        "aria2c": shutil.which("aria2c") is not None,
        "ffmpeg": shutil.which("ffmpeg") is not None,
        "mutagen": importlib.util.find_spec("mutagen") is not None,
        "pillow": importlib.util.find_spec("PIL") is not None,
        "rapidfuzz": importlib.util.find_spec("rapidfuzz") is not None,
        "pygame": importlib.util.find_spec("pygame") is not None,
    }
    return {
        "version": constants_mod.APP_VERSION,
        "capabilities": capabilities,
    }


def _redact_sensitive_text(text: str) -> str:
    """Mask local user home paths and proxy credentials before exporting diagnostic logs."""
    home = str(Path.home())
    cleaned = text
    if home:
        cleaned = cleaned.replace(home, "~")
        cleaned = cleaned.replace(home.replace("\\", "/"), "~")
    cleaned = re.sub(r"([A-Za-z]:\\Users\\)[^\\\r\n]+", r"\1<user>", cleaned)
    cleaned = re.sub(r"(https?|socks5h?):\/\/[^\s:@]+:[^\s@]+@", r"\1://<redacted>@", cleaned)
    return cleaned


def _read_log_tail(max_lines: int = 250, level: str = "ALL") -> List[str]:
    log_path = Path(constants_mod.LOG_FILE)
    if not log_path.exists() or not log_path.is_file():
        return []

    level_filter = level.strip().upper()
    level_pattern = (
        re.compile(rf"\|\s*{re.escape(level_filter)}\s*\|", re.IGNORECASE)
        if level_filter != "ALL"
        else None
    )

    try:
        file_size = log_path.stat().st_size
    except OSError:
        return []

    window_bytes = (
        5 * 1024 * 1024
        if level_pattern is not None
        else max(65536, max_lines * 512)
    )
    tail: deque[str] = deque(maxlen=max_lines)
    include_continuation = False

    with open(log_path, "rb") as raw_handle:
        if file_size > window_bytes:
            raw_handle.seek(file_size - window_bytes, os.SEEK_SET)
            raw_handle.readline()
        text_chunk = raw_handle.read().decode("utf-8", errors="replace")

    for raw_line in text_chunk.splitlines():
        line = raw_line.rstrip("\r\n")
        if level_pattern is not None:
            is_header = bool(_LOG_HEADER_RE.match(line))
            if is_header:
                include_continuation = bool(level_pattern.search(line))
                if not include_continuation:
                    continue
            elif not include_continuation:
                continue
        tail.append(line)

    return list(tail)


@router.get("/api/system/logs")
def get_system_logs(
    lines: int = Query(default=200, ge=1, le=2000),
    level: str = Query(default="ALL"),
):
    return {"lines": _read_log_tail(max_lines=lines, level=level)}


@router.get("/api/system/logs/report")
def export_bug_report_logs(
    lines: int = Query(default=250, ge=20, le=2000),
    config: ConfigManager = Depends(get_config),
):
    """Build a redacted diagnostic bundle for quick GitHub bug-report pasting or file upload."""
    tail = [_redact_sensitive_text(line) for line in _read_log_tail(max_lines=lines, level="ALL")]
    error_lines = [line for line in tail if "| ERROR" in line or "| CRITICAL" in line]
    capabilities = {
        "aria2c": shutil.which("aria2c") is not None,
        "ffmpeg": shutil.which("ffmpeg") is not None,
        "mutagen": importlib.util.find_spec("mutagen") is not None,
        "pillow": importlib.util.find_spec("PIL") is not None,
        "rapidfuzz": importlib.util.find_spec("rapidfuzz") is not None,
        "pygame": importlib.util.find_spec("pygame") is not None,
    }
    caps_summary = ", ".join(f"{k}={'yes' if v else 'no'}" for k, v in capabilities.items())
    proxy_status = "configured" if getattr(config, "proxy", None) else "none"
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")

    env_lines = [
        f"App Version : {constants_mod.APP_VERSION}",
        f"OS          : {platform.system()} {platform.release()}",
        f"Python      : {sys.version.split()[0]}",
        f"Mirror      : {getattr(config, 'mirror', 'unknown')}",
        f"Proxy       : {proxy_status}",
        f"Aria2 Pref  : {bool(getattr(config, 'use_aria2', True))}",
        f"Capabilities: {caps_summary}",
        f"Generated   : {stamp} UTC",
    ]
    env_block = "\n".join(env_lines)
    log_block = "\n".join(tail) if tail else "(singularity.log is empty)"

    report_text = f"=== ASMR.ONE Downloader Diagnostic Report ===\n{env_block}\n\n=== Recent singularity.log (last {len(tail)} lines, redacted) ===\n{log_block}\n"
    markdown_snippet = (
        f"```text\n{env_block}\n```\n\n"
        f"<details>\n<summary>Recent singularity.log ({len(tail)} lines, {len(error_lines)} error entries)</summary>\n\n"
        f"```text\n{log_block}\n```\n</details>\n"
    )
    return {
        "filename": f"asmr-bug-report-{stamp}.txt",
        "report_text": report_text,
        "markdown_snippet": markdown_snippet,
        "line_count": len(tail),
        "error_count": len(error_lines),
    }


def _clear_update_cache() -> None:
    global _update_cache_entry
    with _update_cache_lock:
        _update_cache_entry = None


def _schedule_process_shutdown(delay_seconds: float = 0.25) -> None:
    """Ask the running Uvicorn process to exit cleanly after flushing the HTTP response."""
    global _shutdown_scheduled
    with _shutdown_lock:
        if _shutdown_scheduled:
            return
        _shutdown_scheduled = True

    def _force_exit_fallback() -> None:
        os._exit(0)

    def _graceful_sigint() -> None:
        try:
            signal.raise_signal(signal.SIGINT)
        except Exception:
            os._exit(0)
        fallback = threading.Timer(3.0, _force_exit_fallback)
        fallback.daemon = True
        fallback.start()

    timer = threading.Timer(delay_seconds, _graceful_sigint)
    timer.daemon = True
    timer.start()


_RELAUNCH_HELPER_SCRIPT = """
import os, socket, subprocess, sys, time
old_pid = int(sys.argv[1])
host = sys.argv[2]
port = int(sys.argv[3])
python_exe = sys.argv[4]
main_py = sys.argv[5]
project_dir = sys.argv[6]

if os.name == "nt":
    try:
        import ctypes
        k32 = ctypes.windll.kernel32
        handle = k32.OpenProcess(0x00100000, False, old_pid)
        if handle:
            k32.WaitForSingleObject(handle, 8000)
            k32.CloseHandle(handle)
    except Exception:
        time.sleep(1.5)
else:
    deadline = time.monotonic() + 8.0
    while time.monotonic() < deadline:
        try:
            os.kill(old_pid, 0)
            time.sleep(0.15)
        except OSError:
            break

probe_host = "127.0.0.1" if host in ("0.0.0.0", "::", "") else host
port_deadline = time.monotonic() + 4.0
while time.monotonic() < port_deadline:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.2)
        if sock.connect_ex((probe_host, port)) != 0:
            break
    time.sleep(0.15)

kwargs = {
    "cwd": project_dir,
    "stdin": subprocess.DEVNULL,
    "stdout": subprocess.DEVNULL,
    "stderr": subprocess.DEVNULL,
    "close_fds": True,
}
if os.name == "nt":
    kwargs["creationflags"] = (
        getattr(subprocess, "DETACHED_PROCESS", 0x00000008)
        | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0x00000200)
    )
else:
    kwargs["start_new_session"] = True

subprocess.Popen([python_exe, main_py, "web", "--host", host, "--port", str(port), "--no-open"], **kwargs)
""".strip()


def _schedule_process_restart(host: str, port: int, delay_seconds: float = 0.25) -> None:
    """Spawn a detached helper waiting for this PID & port to clear, then relaunch web server."""
    main_py = Path(__file__).resolve().parent.parent.parent / "main.py"
    project_dir = main_py.parent
    popen_kwargs: Dict[str, Any] = {
        "cwd": str(project_dir),
        "stdin": subprocess.DEVNULL,
        "stdout": subprocess.DEVNULL,
        "stderr": subprocess.DEVNULL,
        "close_fds": True,
    }
    if os.name == "nt":
        popen_kwargs["creationflags"] = (
            getattr(subprocess, "DETACHED_PROCESS", 0x00000008)
            | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0x00000200)
        )
    else:
        popen_kwargs["start_new_session"] = True

    subprocess.Popen(
        [
            sys.executable,
            "-c",
            _RELAUNCH_HELPER_SCRIPT,
            str(os.getpid()),
            host,
            str(port),
            sys.executable,
            str(main_py),
            str(project_dir),
        ],
        **popen_kwargs,
    )
    _schedule_process_shutdown(delay_seconds)


@router.get("/api/system/update-check")
async def check_for_updates(refresh: bool = Query(default=False)):
    global _update_cache_entry
    now = time.monotonic()
    current_ver = constants_mod.APP_VERSION
    if not refresh:
        with _update_cache_lock:
            if _update_cache_entry is not None:
                cached_ts, cached_ver, cached_payload = _update_cache_entry
                if cached_ver == current_ver and (now - cached_ts) < _UPDATE_CACHE_TTL_SECONDS:
                    return cached_payload

    updater = GitHubUpdater()
    payload = await asyncio.to_thread(updater.check_for_updates_detailed, current_ver, 20)
    if payload.get("reachable"):
        with _update_cache_lock:
            _update_cache_entry = (time.monotonic(), current_ver, payload)
    return payload


@router.post("/api/system/update/apply")
async def apply_update(force: bool = Query(default=False)):
    updater = GitHubUpdater()
    details = await asyncio.to_thread(
        updater.check_for_updates_detailed,
        constants_mod.APP_VERSION,
        1,
    )
    if not details.get("reachable"):
        raise AppAPIError(502, "github_unreachable", details.get("error") or "Unable to reach GitHub Releases.")
    if not details.get("has_update") and not force:
        return {
            "status": "up_to_date",
            "installed_version": details.get("current_version"),
            "message": f"Already on latest version ({details.get('current_version')}).",
        }
    zip_url = str(details.get("zip_url") or "").strip()
    if not zip_url:
        raise AppAPIError(502, "missing_release_asset", "No downloadable release archive found.")

    ok = await asyncio.to_thread(updater.perform_self_update, zip_url, Path.cwd())
    if not ok:
        raise AppAPIError(500, "update_failed", "Failed to download or extract the release package.")

    _clear_update_cache()
    latest_ver = str(details.get("latest_version") or constants_mod.APP_VERSION)
    return {
        "status": "ok",
        "installed_version": latest_ver,
        "message": f"Installed {latest_ver}. Stop and relaunch the server to run the updated version.",
    }


@router.post("/api/system/shutdown")
async def shutdown_server(hub: WebSocketHub = Depends(get_ws_hub)):
    """Trigger graceful server shutdown from the Web UI."""
    hub.broadcast_threadsafe({"type": "server_shutting_down"})
    _schedule_process_shutdown(0.25)
    return {
        "status": "stopping",
        "message": "Server is shutting down cleanly.",
    }


@router.post("/api/system/restart")
async def restart_server(request: Request, hub: WebSocketHub = Depends(get_ws_hub)):
    """Restart the local web server cleanly without opening a duplicate browser tab."""
    host = (os.environ.get("ASMR_WEB_HOST") or "127.0.0.1").strip() or "127.0.0.1"
    raw_port = os.environ.get("ASMR_WEB_PORT")
    try:
        port = int(raw_port) if raw_port else (request.url.port or 8000)
    except ValueError:
        port = request.url.port or 8000
    if not (1 <= port <= 65535):
        port = 8000

    hub.broadcast_threadsafe({"type": "server_restarting"})
    _schedule_process_restart(host, port, 0.25)
    return {
        "status": "restarting",
        "host": host,
        "port": port,
        "message": "Server is restarting cleanly...",
    }
