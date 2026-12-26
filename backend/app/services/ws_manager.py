"""WebSocket broadcast manager for Live Intelligence real-time event and investigation updates."""

from __future__ import annotations

import asyncio
from typing import Any, Dict, Set

from fastapi import WebSocket


class LiveConnectionManager:
    """Tracks connected WebSocket clients and broadcasts structured updates."""

    def __init__(self) -> None:
        self._connections: Set[WebSocket] = set()
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        async with self._lock:
            self._connections.add(websocket)

    async def disconnect(self, websocket: WebSocket) -> None:
        async with self._lock:
            self._connections.discard(websocket)

    @property
    def active_connection_count(self) -> int:
        """Return count of currently connected WebSocket clients."""
        return len(self._connections)

    async def broadcast(self, payload: Dict[str, Any]) -> None:
        async with self._lock:
            targets = list(self._connections)
        for ws in targets:
            try:
                await ws.send_json(payload)
            except Exception:
                await self.disconnect(ws)


ws_manager = LiveConnectionManager()
