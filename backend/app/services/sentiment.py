"""Retail sentiment aggregation across sources (Reddit/X/Trends/StockTwits).

Pre-computed in the background and cached in Redis for instant API response.
"""

from __future__ import annotations

import asyncio
import time

from app.adapters.registry import providers
from app.core import snapshot
from app.core.logging import get_logger
from app.scoring.sentiment import aggregate

log = get_logger("services.sentiment")

TRENDING_CACHE_KEY = "sentiment:trending:v2:{market}"
KEEP_OLD_FOR = 24 * 3600  # when every source refuses, yesterday's list is the oldest we show


async def for_symbol(symbol: str) -> dict:
    snaps = await providers.sentiment.snapshot(symbol)
    return {"symbol": symbol, "sources": [s.__dict__ for s in snaps], "aggregate": aggregate(snaps)}


async def _fetch_one(s: str, sem: asyncio.Semaphore) -> dict | None:
    async with sem:
        try:
            data = await asyncio.wait_for(for_symbol(s), timeout=8)
            return {"symbol": s, **data["aggregate"]}
        except Exception as e:
            log.warning("sentiment.symbol.skip", symbol=s, error=str(e))
            return None


async def compute_trending(market: str = "GLOBAL", limit: int = 10) -> list[dict]:
    """Heavy computation — called in the background."""
    syms = await providers.market.universe(market)
    sem = asyncio.Semaphore(5)
    results = await asyncio.gather(*(_fetch_one(s, sem) for s in syms))
    rows = [r for r in results if r is not None and r.get("attention_score", 0) > 0]
    rows.sort(key=lambda r: r.get("attention_score", 0), reverse=True)
    result = rows[:limit]
    key = TRENDING_CACHE_KEY.format(market=market)

    if not result:
        # Every source likely rate-limited this cycle (attention_score <= 0
        # across the board). Don't let a failed scan overwrite a real snapshot
        # with emptiness -- that would poison the durable cache for a full
        # TRENDING_MAX_AGE (1h) even though the old data is still good.
        existing = await snapshot.read(key)
        if existing is not None and existing[0] and time.time() - existing[1] < KEEP_OLD_FOR:
            log.warning("sentiment.compute_empty_kept_stale", market=market)
            return existing[0]

    # Only the durable snapshot below is ever read back (via snapshot.serve) --
    # this used to also write a separate TTL'd cache entry under the same key
    # that nothing reads, doubling the Redis SET cost of every trending compute.
    await snapshot.write(key, result)
    return result


# Serve stale sentiment instantly if older than an hour, refresh in background.
TRENDING_MAX_AGE = 3600  # 1 h


async def trending(market: str = "GLOBAL", limit: int = 10) -> list[dict]:
    """API-facing — serves the durable snapshot instantly and refreshes in the
    background. Never blocks on the (rate-limit-prone) live sentiment scan, so
    the Retail Sentiment card renders immediately instead of spinning."""
    key = TRENDING_CACHE_KEY.format(market=market)
    return await snapshot.serve(
        key,
        lambda: compute_trending(market, limit),
        max_age=TRENDING_MAX_AGE,
        empty=[],
    )
