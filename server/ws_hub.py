import asyncio
import logging
import re
from typing import Any, Dict, List, Optional

from fastapi import WebSocket

from main.progress import ProgressReporter

logger = logging.getLogger(__name__)
_RICH_TAG_RE = re.compile(
    r"\[/?(?:bold|dim|italic|underline|u|strike|reverse|blink|none|"
    r"cyan|red|green|yellow|blue|magenta|white|black|bright_[a-z]+|"
    r"rgb\([^)]+\)|link=[^\]]+)(?:\s+[a-z_]+)*\]",
    re.IGNORECASE,
)


def _strip_rich_markup(text: str) -> str:
    return _RICH_TAG_RE.sub("", str(text))


class WebSocketHub:
    """Manages active WebSocket clients and broadcasts JSON events."""

    def __init__(self) -> None:
        self.active_connections: List[WebSocket] = []
        self.loop: Optional[asyncio.AbstractEventLoop] = None

    def set_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self.loop = loop

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        if websocket not in self.active_connections:
            self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict) -> None:
        if not self.active_connections:
            return
        stale: List[WebSocket] = []
        for conn in list(self.active_connections):
            try:
                await conn.send_json(message)
            except Exception:
                stale.append(conn)
        for conn in stale:
            self.disconnect(conn)

    def broadcast_threadsafe(self, message: dict) -> None:
        try:
            running_loop = asyncio.get_running_loop()
        except RuntimeError:
            running_loop = None

        if running_loop is not None and (self.loop is None or running_loop is self.loop):
            running_loop.create_task(self.broadcast(message))
            return

        if self.loop is not None and not self.loop.is_closed():
            asyncio.run_coroutine_threadsafe(self.broadcast(message), self.loop)


ws_hub = WebSocketHub()


class WebSocketProgressReporter(ProgressReporter):
    """ProgressReporter implementation that broadcasts progress events via WebSocketHub."""

    def __init__(self, rj_id: str, hub: Optional[WebSocketHub] = None) -> None:
        self.rj_id = rj_id
        self._hub = hub or ws_hub
        self._next_task_id = 0
        self._tasks: Dict[str, Dict[str, Any]] = {}

    def add_task(self, description: str, total: float, is_aggregate: bool = False) -> str:
        self._next_task_id += 1
        task_id = f"task_{self._next_task_id}"
        self._tasks[task_id] = {
            "description": _strip_rich_markup(description),
            "total": total,
            "completed": 0.0,
            "is_aggregate": is_aggregate,
        }
        return task_id

    def update_task(self, task_id: Any, advance: float = 0.0, completed: Optional[float] = None) -> None:
        if task_id not in self._tasks:
            return
        task = self._tasks[task_id]
        if completed is not None:
            task["completed"] = completed
        elif advance > 0:
            task["completed"] += advance

        event_type = "work_progress" if task.get("is_aggregate") else "file_progress"
        self.broadcast_event({
            "type": event_type,
            "rj_id": self.rj_id,
            "file_id": str(task["description"]),
            "bytes": task["completed"],
            "total": task["total"],
        })

    def remove_task(self, task_id: Any) -> None:
        task = self._tasks.pop(task_id, None)
        if task is not None and not task.get("is_aggregate"):
            self.broadcast_event({
                "type": "file_completed",
                "rj_id": self.rj_id,
                "file_id": str(task["description"]),
                "bytes": task["total"] or task["completed"],
                "total": task["total"] or task["completed"],
            })

    def emit_progress(self, file_id: str, bytes_dl: float, total: float) -> None:
        self.broadcast_event({
            "type": "file_progress",
            "rj_id": self.rj_id,
            "file_id": _strip_rich_markup(file_id),
            "bytes": bytes_dl,
            "total": total,
        })

    def broadcast_event(self, payload: dict) -> None:
        self._hub.broadcast_threadsafe(payload)
