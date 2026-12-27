"""
Stock screener: filter every tracked stock (US + NSE) by change, RSI, volume
ratio, P/E, market cap and sector.

Filtering runs over a prepared table, never over live lookups: one request used
to make 125 of them in a row and took up to 50 seconds.

  * price, change, volume and RSI: a durable snapshot, rebuilt in the background
    when someone uses the screener and it is older than REFRESH_MARKET;
  * P/E and market cap: the ``fundamentals:v1`` key a GitHub Actions job writes
    (scripts/sync_fundamentals.py).

A stock without the figure a filter needs is left out and counted in
``missing``, so an empty result can be told apart from missing data.
"""

from __future__ import annotations

import asyncio
import time
from datetime import datetime, timezone
from typing import Any

import numpy as np

from app.adapters import history_store
from app.adapters.mock import _UNIVERSE
from app.adapters.registry import providers
from app.adapters.samples import require_real
from app.adapters.sectors import SECTOR_MAP
from app.core import snapshot
from app.core.config import settings
from app.core.logging import get_logger
from app.services import fundamentals, technicals

log = get_logger("services.screener")

SNAP_KEY = "screener:rows:v2"
SYMBOLS = list(dict.fromkeys([*_UNIVERSE["US"], *_UNIVERSE["IN"]]))
_TIMEOUT = 35  # same reasoning as market._MOVERS_TIMEOUT
# Finnhub allows 60 calls a minute, shared with the other scans. Wait after each
# quote that really went out; cached ones cost nothing and don't wait.
_PACE = 0.8
# US stocks that only got an older close (rate limit) are asked again once the
# in-process quote cache has let go of it (fallback._LOCAL_TTL), more slowly.
_RETRY_AFTER = 125
_RETRY_PACE = 1.5

# filter prefix -> row field
_RANGES = {
    "change_pct": "change_pct",
    "rsi": "rsi",
    "volume_ratio": "volume_ratio",
    "pe": "pe",
    "market_cap": "market_cap",
}


async def _rsi(symbol: str) -> float | None:
    if settings.DATA_MODE == "mock":
        closes = [c.close for c in await providers.market.candles(symbol, "1d", 180)]
        return round(float(technicals._rsi(np.array(closes))[-1]), 1)
    daily = getattr(providers.market, "daily_rsi", None)
    return await daily(symbol) if daily else None


async def _row(symbol: str) -> dict | None:
    try:
        q = require_real(await asyncio.wait_for(providers.market.quote(symbol), timeout=_TIMEOUT))
        return {
            "symbol": symbol,
            "market": "IN" if history_store.is_indian(symbol) else "US",
            "sector": SECTOR_MAP.get(symbol),
            "price": q.price,
            "currency": q.currency,
            "change_pct": q.change_pct,
            "volume": q.volume or None,
            "volume_ratio": round(q.volume / q.avg_volume, 2) if q.volume and q.avg_volume else None,
            "rsi": await _rsi(symbol),
            # The day this price and change belong to, when it isn't live.
            "close_date": q.ts.date().isoformat() if q.source == "eod" else None,
        }
    except Exception as e:  # noqa: BLE001 -- one bad symbol must not sink the table
        log.warning("screener.symbol_skip", symbol=symbol, error=str(e))
        return None


async def _collect(symbols: list[str], pace: float) -> dict[str, dict]:
    rows = {}
    for sym in symbols:
        started = time.monotonic()
        row = await _row(sym)
        if row:
            rows[sym] = row
        if settings.DATA_MODE == "live" and time.monotonic() - started > 0.05 and not history_store.is_indian(sym):
            await asyncio.sleep(pace)
    return rows


async def build_table() -> dict:
    found = await _collect(SYMBOLS, _PACE)
    late = [s for s in SYMBOLS if not history_store.is_indian(s) and (s not in found or found[s]["close_date"])]
    if late and settings.DATA_MODE == "live":
        await asyncio.sleep(_RETRY_AFTER)
        found.update(await _collect(late, _RETRY_PACE))
    rows = [found[s] for s in SYMBOLS if s in found]
    if len(rows) < len(SYMBOLS) / 2:
        raise RuntimeError(f"only {len(rows)} of {len(SYMBOLS)} stocks priced")  # keep the last table
    return {"as_of": datetime.now(timezone.utc).isoformat(), "rows": rows}


def apply(rows: list[dict], filters: dict[str, Any]) -> tuple[list[dict], dict[str, int]]:
    """Matching rows, biggest move first, and how many stocks lacked each figure."""
    out, missing = [], {}
    for row in rows:
        keep = True
        for name, field in _RANGES.items():
            lo, hi = filters.get(f"{name}_min"), filters.get(f"{name}_max")
            if lo is None and hi is None:
                continue
            value = row.get(field)
            if value is None:
                missing[name] = missing.get(name, 0) + 1
                keep = False
                continue
            scale = 1e9 if name == "market_cap" else 1  # entered in billions
            if (lo is not None and value < lo * scale) or (hi is not None and value > hi * scale):
                keep = False
        if filters.get("sector") and row.get("sector") != filters["sector"]:
            keep = False
        if keep:
            out.append(row)
    out.sort(key=lambda r: abs(r.get("change_pct") or 0), reverse=True)
    return out, missing


async def screen(filters: dict[str, Any], market: str = "GLOBAL") -> dict:
    table = await snapshot.serve(SNAP_KEY, build_table, max_age=settings.REFRESH_MARKET, empty=None)
    if table is None:  # first ever run: the table is being built
        return {"ready": False, "refreshing": True, "rows": [], "total": 0, "missing": {}, "as_of": None}
    basics = await fundamentals.basics()
    rows = [
        {**r, "name": b.get("name"), "pe": b.get("pe"), "market_cap": b.get("market_cap")}
        for r in table["rows"]
        if market == "GLOBAL" or r["market"] == market
        for b in [basics.get(r["symbol"]) or {}]
    ]
    matches, missing = apply(rows, filters)
    age = (datetime.now(timezone.utc) - datetime.fromisoformat(table["as_of"])).total_seconds()
    return {
        "ready": True,
        "refreshing": age > settings.REFRESH_MARKET,
        "as_of": table["as_of"],
        "rows": matches,
        "total": len(rows),
        "missing": missing,
    }
