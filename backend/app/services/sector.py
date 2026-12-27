"""Sector rotation — aggregate symbol flows into sector momentum/in-out flows.

Pre-computed in the background and cached in Redis. The API reads from cache
for instant response; the heavy computation runs in the background.
"""

from __future__ import annotations

import asyncio
from collections import defaultdict

from app.adapters.registry import providers
from app.adapters.samples import require_real
from app.core.logging import get_logger
from app.core import snapshot
from app.scoring.indicators import build_inputs
from app.scoring.engine import momentum_score
from app.services.heatmap import SECTOR_MAP

log = get_logger("services.sector")

# v2: avg_change is the real day change (v1 stored the momentum score there).
SECTOR_CACHE_KEY = "sector:rotation:v2:{market}"

# Tracks markets currently being recomputed in the background so a burst of
# cache-miss requests doesn't spawn duplicate heavy computations.
_inflight: set[str] = set()


async def _fetch_symbol(s: str, sem: asyncio.Semaphore) -> dict | None:
    """Fetch quote + candles for one symbol with a timeout.

    Sector comes from the static SECTOR_MAP (sectors effectively never change),
    which avoids a per-symbol yfinance ``.info`` call — the single biggest source
    of the 429 storm, since one rotation scan otherwise fired ~100 of them.
    """
    async with sem:
        try:
            quote, candles = await asyncio.wait_for(
                asyncio.gather(
                    providers.market.quote(s),
                    providers.market.candles(s, "1d", 30),
                ),
                timeout=10,
            )
            require_real(quote)
            if not candles:
                raise ValueError("no price history yet")
            mom = momentum_score(build_inputs(quote, candles)).value
            return {
                "sector": SECTOR_MAP.get(s, "Other"),
                "momentum": mom,
                "change_pct": quote.change_pct or 0.0,
            }
        except Exception as e:
            log.warning("sector.symbol.skip", symbol=s, error=str(e))
            return None


async def compute_rotation(market: str = "GLOBAL") -> list[dict]:
    """Heavy computation — called in the background, not by the API directly."""
    syms = await providers.market.universe(market)
    sem = asyncio.Semaphore(5)
    results = await asyncio.gather(*(_fetch_symbol(s, sem) for s in syms))

    by_sector: dict[str, list[float]] = defaultdict(list)
    changes: dict[str, list[float]] = defaultdict(list)
    for r in results:
        if r is None:
            continue
        by_sector[r["sector"]].append(r["momentum"])
        changes[r["sector"]].append(r["change_pct"])

    # Free quote sources don't report market cap, so the old "net flow"
    # (change x market cap) was always ~0. Report what the data does support:
    # the sector's average move today and how many of its stocks rose.
    out = []
    for sector, moms in by_sector.items():
        ch = changes[sector]
        avg = sum(ch) / len(ch)
        out.append(
            {
                "sector": sector,
                "momentum": round(sum(moms) / len(moms), 1),
                "avg_change": round(avg, 2),
                "advancers": sum(1 for c in ch if c > 0),
                "decliners": sum(1 for c in ch if c < 0),
                "constituents": len(moms),
                "direction": "up" if avg >= 0 else "down",
            }
        )
    out.sort(key=lambda x: x["momentum"], reverse=True)

    # Only the durable snapshot below is ever read back (via snapshot.serve /
    # snapshot.read) -- this used to also write a separate TTL'd cache entry
    # under the same key that nothing reads, doubling the Redis SET cost of
    # every rotation compute for no purpose.
    await snapshot.write(SECTOR_CACHE_KEY.format(market=market), out)
    return out


async def _compute_and_clear(market: str) -> None:
    try:
        await compute_rotation(market)
    finally:
        _inflight.discard(market)


# Serve stale rotation instantly if older than the score cadence, refresh in bg.
SECTOR_MAX_AGE = 10800  # 3 h -- see REFRESH_SCORES in config.py for why


async def rotation(market: str = "GLOBAL") -> list[dict]:
    """API-facing — serves the durable snapshot instantly and refreshes in the
    background when stale. Never blocks the request on the heavy inline scan."""
    key = SECTOR_CACHE_KEY.format(market=market)
    return await snapshot.serve(
        key,
        lambda: compute_rotation(market),
        max_age=SECTOR_MAX_AGE,
        empty=[],
    )
