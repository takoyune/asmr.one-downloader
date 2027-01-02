import asyncio
import logging
import re
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

import server.deps as deps
from server.deps import get_ws_hub, parse_rj_id
from server.errors import NotFoundError, build_error_envelope, register_exception_handlers
from server.routes.media import router as media_router
from server.routes.queue import router as queue_router
from server.routes.system import router as system_router
from server.routes.tools import router as tools_router
from server.routes.works import router as works_router
from server.ws_hub import ws_hub

__all__ = ["app", "parse_rj_id", "ws_hub"]

logger = logging.getLogger(__name__)
_LOOPBACK_ORIGIN_RE = re.compile(r"^https?://(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$", re.IGNORECASE)
_LOOPBACK_HOST_RE = re.compile(r"^(\[::1\]|::1|127\.0\.0\.1|localhost|testserver)(:\d+)?$", re.IGNORECASE)
_BENIGN_DISCONNECT_WINERRORS = frozenset({995, 10053, 10054})
_HASHED_ASSET_RE = re.compile(r"-[A-Za-z0-9_-]{6,}\.[A-Za-z0-9]+$")
_SPA_NO_STORE_HEADERS = {
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "Pragma": "no-cache",
    "Expires": "0",
}
_IMMUTABLE_ASSET_HEADERS = {
    "Cache-Control": "public, max-age=31536000, immutable",
}


def _spa_file_response(file_path: Path, *, dist_root: Path, is_html_fallback: bool = False) -> FileResponse:
    """Serve SPA assets with immutable caching for hashed bundles and no-store for HTML shells."""
    if not is_html_fallback and file_path.suffix.lower() != ".html":
        try:
            rel_parts = file_path.relative_to(dist_root).parts
        except ValueError:
            rel_parts = ()
        if rel_parts and rel_parts[0] == "assets" and _HASHED_ASSET_RE.search(file_path.name):
            return FileResponse(file_path, headers=_IMMUTABLE_ASSET_HEADERS)
    return FileResponse(file_path, headers=_SPA_NO_STORE_HEADERS)


def _is_benign_proactor_disconnect(context: dict) -> bool:
    """Return True for benign Windows Proactor socket-reset noise after client aborts."""
    exc = context.get("exception")
    if not isinstance(exc, OSError):
        return False
    is_disconnect_exc = isinstance(
        exc, (ConnectionResetError, BrokenPipeError, ConnectionAbortedError)
    ) or getattr(exc, "winerror", None) in _BENIGN_DISCONNECT_WINERRORS
    if not is_disconnect_exc:
        return False

    combined = " ".join(
        str(part)
        for part in (
            context.get("message") or "",
            repr(context.get("handle")) if context.get("handle") is not None else "",
            repr(context.get("transport")) if context.get("transport") is not None else "",
        )
    )
    return "_ProactorBasePipeTransport" in combined or "_call_connection_lost" in combined


def _install_proactor_disconnect_filter(loop: asyncio.AbstractEventLoop):
    """Wrap the loop exception handler to silence benign Windows client-reset callbacks."""
    previous_handler = loop.get_exception_handler()

    def _filtered_handler(target_loop: asyncio.AbstractEventLoop, context: dict) -> None:
        if _is_benign_proactor_disconnect(context):
            logger.debug("Ignored benign client socket disconnect: %s", context.get("exception"))
            return
        if previous_handler is not None:
            previous_handler(target_loop, context)
        else:
            target_loop.default_exception_handler(context)

    loop.set_exception_handler(_filtered_handler)
    return previous_handler, _filtered_handler


@asynccontextmanager
async def lifespan(_app: FastAPI):
    loop = asyncio.get_running_loop()
    previous_handler, installed_handler = _install_proactor_disconnect_filter(loop)
    ws_hub.set_loop(loop)
    try:
        yield
    finally:
        if loop.get_exception_handler() is installed_handler:
            loop.set_exception_handler(previous_handler)
        pending_tasks = [
            task for task in list(deps.active_tool_tasks.values())
            if task is not None and not task.done()
        ]
        for task in pending_tasks:
            task.cancel()
        if pending_tasks:
            await asyncio.gather(*pending_tasks, return_exceptions=True)
        deps.active_tool_tasks.clear()

        if deps._kernel is not None:
            try:
                await deps._kernel.shutdown()
            finally:
                deps._kernel = None
        if deps._db is not None:
            try:
                deps._db.close()
            finally:
                deps._db = None


app = FastAPI(title="ASMR.ONE Downloader API", version="2.0.10", lifespan=lifespan)
register_exception_handlers(app)


@app.middleware("http")
async def enforce_loopback_origin_on_mutations(request: Request, call_next):
    host = (request.headers.get("host") or "").strip()
    if not host or not _LOOPBACK_HOST_RE.match(host):
        return JSONResponse(
            status_code=403,
            content=build_error_envelope("forbidden", f"Non-loopback Host header rejected: '{host}'."),
        )
    if request.method in ("POST", "PUT", "PATCH", "DELETE"):
        origin = request.headers.get("origin")
        if origin and not _LOOPBACK_ORIGIN_RE.match(origin.strip()):
            return JSONResponse(
                status_code=403,
                content=build_error_envelope("forbidden", f"Cross-origin mutation rejected for Origin '{origin}'."),
            )
    return await call_next(request)


app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=_LOOPBACK_ORIGIN_RE.pattern,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(works_router)
app.include_router(media_router)
app.include_router(queue_router)
app.include_router(tools_router)
app.include_router(system_router)


@app.websocket("/ws/progress")
async def websocket_progress(websocket: WebSocket):
    origin = websocket.headers.get("origin")
    if origin and not _LOOPBACK_ORIGIN_RE.match(origin.strip()):
        await websocket.close(code=1008)
        return
    hub = get_ws_hub()
    hub.set_loop(asyncio.get_running_loop())
    await hub.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    except Exception as exc:
        logger.warning("Unexpected WebSocket error: %s", exc)
    finally:
        hub.disconnect(websocket)


def get_spa_dist_dir() -> Path:
    return Path(__file__).resolve().parent.parent / "web" / "dist"


@app.api_route(
    "/{full_path:path}",
    methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
)
async def serve_spa(request: Request, full_path: str):
    if (
        full_path == "api"
        or full_path.startswith("api/")
        or full_path == "ws"
        or full_path.startswith("ws/")
    ):
        raise NotFoundError(f"Endpoint '/{full_path}' not found.")

    if request.method not in ("GET", "HEAD"):
        raise HTTPException(status_code=405, detail="Method Not Allowed")

    dist_dir = get_spa_dist_dir()
    if dist_dir.is_dir():
        dist_root = dist_dir.resolve()
        if full_path:
            candidate = (dist_root / full_path).resolve()
            if (
                (candidate == dist_root or dist_root in candidate.parents)
                and candidate.is_file()
            ):
                return _spa_file_response(candidate, dist_root=dist_root)

        index_file = dist_root / "index.html"
        if index_file.is_file():
            return _spa_file_response(index_file, dist_root=dist_root, is_html_fallback=True)

    raise NotFoundError(f"Route '/{full_path}' not found.")
