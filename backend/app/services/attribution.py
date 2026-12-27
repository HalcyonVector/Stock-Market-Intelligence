"""
Where did a year's return come from? Each stock's price return is split into
three parts that add up exactly:

  market  what the stock's index did (S&P 500 or Nifty 50)
  sector  its sector's index minus the market
  stock   the stock itself minus its sector's index

This is the plain holdings-based split: it assumes every stock should move one
for one with its market, so a high-beta stock's extra market risk shows up
under "sector" or "stock".
"""

from __future__ import annotations

import asyncio
from datetime import date, timedelta

from app.adapters.history_store import is_indian
from app.adapters.registry import providers
from app.adapters.sectors import SECTOR_MAP, sector_benchmark
from app.core.logging import get_logger

log = get_logger("services.attribution")

BENCH = {"US": ("SPY", "S&P 500"), "IN": ("^NSEI", "Nifty 50")}
WINDOW_DAYS = 365
NEAR = 7  # an index price may be this many days from the stock's


async def _closes(symbol: str) -> dict[str, float]:
    bars = await providers.market.candles(symbol, "1d", WINDOW_DAYS)
    return {str(b.ts)[:10]: b.close for b in bars if b.close}


async def _index_closes(symbol: str) -> dict[str, float]:
    """Stored history only: a missing index means "no sector part", not a
    reason to spend another provider's credits or to use sample prices."""
    from app.adapters import history_store
    from app.core.redis import get_redis

    try:
        raw = await asyncio.wait_for(get_redis().get(history_store.KEY.format(symbol=symbol)), timeout=3)
        bars = history_store.decode(raw, WINDOW_DAYS + NEAR) if raw else None
    except Exception:  # noqa: BLE001
        bars = None
    return {str(b.ts)[:10]: b.close for b in bars or [] if b.close}


def change(series: dict[str, float], first: str, last: str) -> float | None:
    """% change of an index between two dates, using the nearest earlier
    close (or the first one, if the index starts a few days late)."""

    def at(day: str) -> float | None:
        near = [d for d in series if d <= day]
        d = max(near) if near else (min(series) if series else None)
        if d is None or abs((date.fromisoformat(d) - date.fromisoformat(day)).days) > NEAR:
            return None
        return series[d]

    a, b = at(first), at(last)
    return (b / a - 1) * 100 if a and b else None


def split(closes: dict[str, float], bench: dict[str, float], sector: dict[str, float] | None) -> dict | None:
    """One stock's parts in %, or None without enough overlap."""
    days = sorted(closes)
    if len(days) < 60:
        return None
    first, last = days[0], days[-1]
    market = change(bench, first, last)
    if market is None:
        return None
    total = (closes[last] / closes[first] - 1) * 100
    sec = change(sector, first, last) if sector else None
    out = {
        "return_pct": total,
        "market_pct": market,
        "sector_pct": None if sec is None else sec - market,
        "stock_pct": total - (market if sec is None else sec),
    }
    return {"from": first, "to": last, **{k: None if v is None else round(v, 2) for k, v in out.items()}}


async def attribute(symbols: list[str]) -> dict:
    markets = {s: "IN" if is_indian(s) else "US" for s in symbols}
    need = sorted(set(markets.values()))
    sector_of = {s: sector_benchmark(s, markets[s]) for s in symbols}
    indices = sorted({b[0] for b in sector_of.values() if b})
    bench = dict(zip(need, await asyncio.gather(*(_closes(BENCH[m][0]) for m in need))))
    index = dict(zip(indices, await asyncio.gather(*(_index_closes(i) for i in indices))))
    rows, skipped = [], []
    for s in symbols:
        ref = sector_of[s]
        try:
            part = split(await _closes(s), bench[markets[s]], index.get(ref[0]) if ref else None)
        except Exception as e:  # noqa: BLE001
            log.warning("attribution.skip", symbol=s, error=str(e)[:160])
            part = None
        if part is None or date.fromisoformat(part["from"]) > date.today() - timedelta(days=WINDOW_DAYS - 30):
            skipped.append(s)  # listed part-way through: not comparable
            continue
        rows.append(
            {
                "symbol": s,
                "market": markets[s],
                "sector": SECTOR_MAP.get(s.removesuffix(".NS")),
                "sector_index": ref[1] if ref else None,
                **part,
            }
        )
    return {"rows": rows, "skipped": skipped, "benchmarks": {m: BENCH[m][1] for m in need}}
