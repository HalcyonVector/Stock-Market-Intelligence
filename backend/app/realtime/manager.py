"""
Connection manager + Redis-backed fan-out.

Why this shape: a single API process can hold thousands of WebSocket clients, but
to scale horizontally each process must receive events produced by ANY worker.
We use Redis Pub/Sub as the bus: ETL/workers PUBLISH events; every API instance
SUBSCRIBES and pushes to its local sockets. This keeps the API stateless and lets
us run N replicas behind a load balancer.
"""

from __future__ import annotations

import asyncio
import json
from typing import Any

from fastapi import WebSocket

from app.core.config import settings
from app.core.logging import get_logger
from app.core.redis import CH_MARKET_EVENTS, CH_PRICE_TICKS, get_redis

log = get_logger("realtime")


class ConnectionManager:
    def __init__(self) -> None:
        self._sockets: set[WebSocket] = set()
        self._lock = asyncio.Lock()
        self._task: asyncio.Task | None = None

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        async with self._lock:
            self._sockets.add(ws)
        log.info("ws.connect", clients=len(self._sockets))
        # Send recent cached events so the feed isn't empty on connect
        try:
            r = get_redis()
            recent = await r.lrange("recent:events", 0, 19)
            for raw in recent:
                try:
                    payload = json.loads(raw)
                    await ws.send_json(payload)
                except Exception:
                    pass
        except Exception:
            pass

    async def disconnect(self, ws: WebSocket) -> None:
        async with self._lock:
            self._sockets.discard(ws)
        log.info("ws.disconnect", clients=len(self._sockets))

    async def _broadcast(self, message: dict[str, Any]) -> None:
        dead = []
        for ws in list(self._sockets):
            try:
                await ws.send_json(message)
            except Exception:  # noqa: BLE001
                dead.append(ws)
        for ws in dead:
            await self.disconnect(ws)

    async def start_pubsub(self) -> None:
        """Background task: relay Redis pub/sub messages to local sockets."""
        if self._task:
            return
        self._task = asyncio.create_task(self._listen())

    async def _listen(self) -> None:
        r = get_redis()
        pubsub = r.pubsub()
        await pubsub.subscribe(CH_MARKET_EVENTS, CH_PRICE_TICKS)
        log.info("pubsub.subscribed", channels=[CH_MARKET_EVENTS, CH_PRICE_TICKS])
        async for msg in pubsub.listen():
            if msg.get("type") != "message":
                continue
            try:
                payload = json.loads(msg["data"])
            except (ValueError, TypeError):
                payload = {"raw": msg["data"]}
            await self._broadcast({"channel": msg["channel"], "data": payload})

    async def stop(self) -> None:
        if self._task:
            self._task.cancel()


manager = ConnectionManager()


async def publish_event(channel: str, payload: dict[str, Any]) -> None:
    """Producers call this (from API or workers) to emit a live event."""
    r = get_redis()
    raw = json.dumps(payload, default=str)
    try:
        await r.publish(channel, raw)
    except Exception as e:  # noqa: BLE001 -- was unguarded: a Redis outage (e.g.
        # Upstash's monthly command quota exhausted) turned every publish into
        # an unhandled exception instead of "the live feed just doesn't update
        # this event", which is what every other Redis touch in this module
        # already degrades to.
        log.warning("publish.failed", channel=channel, error=str(e))
        return
    # Keep last 20 events for new client hydration -- but skip this bookkeeping
    # for routine price ticks (CH_PRICE_TICKS). Those fire once per symbol per
    # refresh cycle (~110 symbols x 3-4x/hour), so persisting each one costs
    # 3 extra Redis commands (LPUSH/LTRIM/EXPIRE) apiece for zero real benefit:
    # a reconnecting client only needs the last *notable* events, not a replay
    # of stale per-symbol prices. This was most of the free-tier command budget
    # (see docs/STREAMING.md's Upstash 500K/mo note in config.py).
    if channel == CH_PRICE_TICKS:
        return
    msg = json.dumps({"channel": channel, "data": payload}, default=str)
    try:
        await r.lpush("recent:events", msg)
        await r.ltrim("recent:events", 0, 19)
        # Must outlast the gap between publish cycles (main.py's periodic
        # refresh fires every REFRESH_MARKET seconds), or a new connection
        # landing near the end of a cycle gets an empty backfill and sits on
        # "Listening for activity..." until the next cycle actually publishes.
        await r.expire("recent:events", settings.REFRESH_MARKET * 2)
    except Exception:
        pass
