"""
Company name, trailing P/E and market cap for every tracked stock (US + NSE),
fetched with yfinance and stored as ONE Redis key (``fundamentals:v1``) for the
screener.

Runs from the same GitHub Actions workflow as sync_history.py (Yahoo blocks
Render's IPs). Market caps are converted to US dollars so one filter covers
both countries. A stock that fails keeps its previous figures for up to
KEEP_DAYS, after which it is left out rather than shown stale.

    cd backend && REDIS_URL=rediss://... python -m scripts.sync_fundamentals

Free-tier cost: 2 Upstash commands per run.
"""

from __future__ import annotations

import json
import math
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime, timedelta

import redis
import yfinance as yf

from scripts.sync_history import universe, yahoo_symbol

KEY = "fundamentals:v1"
WORKERS = 4
KEEP_DAYS = 14


def _num(v) -> float | None:
    """A finite positive number, or None (Yahoo sends 'Infinity', 0 and NaN)."""
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return f if math.isfinite(f) and f > 0 else None


def entry(info: dict, inr_per_usd: float | None, today: date) -> dict | None:
    """The stored figures for one stock, or None when Yahoo had neither."""
    cap, pe = _num(info.get("marketCap")), _num(info.get("trailingPE"))
    currency = info.get("currency")
    if cap and currency == "INR":
        cap = cap / inr_per_usd if inr_per_usd else None
    elif currency != "USD":
        cap = None  # don't guess at other currencies
    if cap is None and pe is None:
        return None
    return {
        "name": info.get("longName") or info.get("shortName"),
        "pe": round(pe, 2) if pe else None,
        "market_cap": round(cap) if cap else None,
        "date": today.isoformat(),
    }


def merge(old: dict, new: dict, today: date) -> dict:
    """New figures win; a stock missing this time keeps recent old ones."""
    cutoff = (today - timedelta(days=KEEP_DAYS)).isoformat()
    kept = {s: e for s, e in old.items() if e.get("date", "") >= cutoff}
    return {**kept, **new}


def _info(sym: str) -> tuple[str, dict]:
    for _ in range(2):
        try:
            got = yf.Ticker(yahoo_symbol(sym)).info or {}
            if got.get("marketCap") or got.get("trailingPE"):
                return sym, got
        except Exception:  # noqa: BLE001 -- one bad ticker must not stop the run
            pass
    return sym, {}


def _inr_per_usd() -> float | None:
    try:
        return _num(yf.Ticker("INR=X").fast_info["last_price"])
    except Exception as e:  # noqa: BLE001
        print(f"no USD/INR rate: {e}", file=sys.stderr)
        return None


def main() -> int:
    url = os.environ.get("REDIS_URL")
    if not url:
        print("REDIS_URL is not set", file=sys.stderr)
        return 2
    r = redis.Redis.from_url(url, socket_timeout=20, socket_connect_timeout=20)
    syms, today, rate = universe(), datetime.now(UTC).date(), _inr_per_usd()
    with ThreadPoolExecutor(WORKERS) as pool:
        infos = dict(pool.map(_info, syms))
    new = {s: e for s, i in infos.items() if (e := entry(i, rate, today))}
    if not new:
        print("no fundamentals fetched; keeping the previous data", file=sys.stderr)
        return 1
    raw = r.get(KEY)
    previous = json.loads(raw) if raw else {}
    old = previous.get("stocks") or {}
    stocks = merge(old, new, today)
    r.set(
        KEY,
        json.dumps(
            {
                "updated": datetime.now(UTC).isoformat(),
                "usd_inr": rate or previous.get("usd_inr"),
                "stocks": stocks,
            },
            separators=(",", ":"),
        ),
    )
    caps = sum(1 for e in stocks.values() if e["market_cap"])
    pes = sum(1 for e in stocks.values() if e["pe"])
    print(f"fetched {len(new)}/{len(syms)}; stored {len(stocks)} ({caps} market caps, {pes} P/E ratios)")
    missing = [s for s in syms if s not in new]
    if missing:
        print(f"missing: {', '.join(missing)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
