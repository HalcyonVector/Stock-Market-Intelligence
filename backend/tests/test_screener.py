"""Screener: filtering, missing data, and nothing invented in live mode."""

import asyncio
from datetime import date, datetime, timedelta, timezone

from app.adapters import fallback, history_store
from app.adapters.base import Candle
from app.core.config import settings
from app.services import fundamentals, screener
from scripts.sync_fundamentals import entry, merge

ROWS = [
    {
        "symbol": "A",
        "market": "US",
        "sector": "Technology",
        "change_pct": 5.6,
        "rsi": 55,
        "volume_ratio": 0.8,
        "pe": 30,
        "market_cap": 300e9,
    },
    {
        "symbol": "B",
        "market": "US",
        "sector": "Energy",
        "change_pct": 2.1,
        "rsi": 28,
        "volume_ratio": 2.4,
        "pe": 11,
        "market_cap": 90e9,
    },
    {
        "symbol": "C",
        "market": "IN",
        "sector": "Energy",
        "change_pct": -4.0,
        "rsi": None,
        "volume_ratio": None,
        "pe": None,
        "market_cap": None,
    },
]


def _syms(**f):
    return [r["symbol"] for r in screener.apply(ROWS, f)[0]]


def test_each_filter():
    assert _syms() == ["A", "C", "B"]  # biggest move first
    assert _syms(change_pct_min=2, change_pct_max=10) == ["A", "B"]
    assert _syms(rsi_max=30) == ["B"]
    assert _syms(volume_ratio_min=2) == ["B"]
    assert _syms(pe_max=15) == ["B"]
    assert _syms(market_cap_min=200) == ["A"]  # billions
    assert _syms(sector="Energy") == ["C", "B"]


def test_stocks_without_the_figure_are_counted():
    rows, missing = screener.apply(ROWS, {"pe_max": 100, "rsi_min": 0})
    assert [r["symbol"] for r in rows] == ["A", "B"]
    assert missing == {"pe": 1, "rsi": 1}


def test_screen_joins_the_table_with_fundamentals(monkeypatch):
    async def serve(*_a, **_k):
        return {
            "as_of": datetime.now(timezone.utc).isoformat(),
            "rows": [{k: v for k, v in r.items() if k not in ("pe", "market_cap")} for r in ROWS],
        }

    async def basics():
        return {"A": {"name": "Alpha Inc", "pe": 30, "market_cap": 300e9}}

    monkeypatch.setattr(screener.snapshot, "serve", serve)
    monkeypatch.setattr(screener.fundamentals, "basics", basics)
    got = asyncio.run(screener.screen({"market_cap_min": 200}, "US"))
    assert (got["ready"], got["refreshing"], got["total"], got["missing"]) == (True, False, 2, {"market_cap": 1})
    assert got["rows"][0]["name"] == "Alpha Inc"


def test_unbuilt_table_is_not_an_empty_result(monkeypatch):
    async def serve(*_a, **_k):
        return None

    monkeypatch.setattr(screener.snapshot, "serve", serve)
    assert asyncio.run(screener.screen({}))["ready"] is False


def test_every_stock_has_a_sector():
    assert [s for s in screener.SYMBOLS if not screener.SECTOR_MAP.get(s)] == []


def test_daily_rsi_matches_the_stock_page():
    import numpy as np

    from app.services.technicals import _rsi

    now = datetime.now(timezone.utc)
    bars = [Candle(now - timedelta(days=100 - i), 1, 1, 1, 100 + (i * 7) % 13, 1000) for i in range(100)]
    got = fallback.FallbackMarketProvider._rsi_from(history_store.encode(bars))
    assert got == round(float(_rsi(np.array([b.close for b in bars], dtype=float))[-1]), 1)


def test_live_mode_never_invents_fundamentals_or_news(monkeypatch):
    async def nothing(*_a, **_k):
        return None

    async def no_basics():
        return {}

    class NoRedis:
        get = set = staticmethod(nothing)

    import yfinance

    from app.adapters import finnhub_provider

    class Blocked:
        def __init__(self, *_):
            raise RuntimeError("blocked")

    monkeypatch.setattr(settings, "DATA_MODE", "live")
    monkeypatch.setattr(fundamentals, "get_redis", lambda: NoRedis)
    monkeypatch.setattr(fundamentals, "basics", no_basics)
    monkeypatch.setattr(finnhub_provider, "finnhub_fundamentals", nothing)
    monkeypatch.setattr(yfinance, "Ticker", Blocked)
    got = asyncio.run(fundamentals.get_fundamentals("XOM"))
    assert set(got) == {"symbol", "error"}

    news = fallback.FallbackNewsProvider.__new__(fallback.FallbackNewsProvider)
    news._chain = []
    assert asyncio.run(news.latest("XOM")) == []


def test_rate_limited_prices_are_retried_and_dated(monkeypatch):
    from app.adapters.base import Quote

    calls = []

    class Market:
        async def quote(self, s):
            calls.append(s)
            late = s == "OLD" or (s == "SLOW" and calls.count(s) == 1)
            return Quote(
                s,
                10,
                1,
                5.0,
                10,
                10,
                None,
                "USD",
                "US",
                datetime(2026, 12, 16, tzinfo=timezone.utc),
                "eod" if late else "live",
            )

        async def daily_rsi(self, _s):
            return 50.0

    async def no_wait(_s):
        return None

    monkeypatch.setattr(settings, "DATA_MODE", "live")
    monkeypatch.setattr(screener, "SYMBOLS", ["LIVE", "SLOW", "OLD"])
    monkeypatch.setattr(screener.providers, "market", Market(), raising=False)
    monkeypatch.setattr(screener.asyncio, "sleep", no_wait)
    rows = {r["symbol"]: r["close_date"] for r in asyncio.run(screener.build_table())["rows"]}
    assert rows == {"LIVE": None, "SLOW": None, "OLD": "2026-12-16"}
    assert calls.count("LIVE") == 1


def test_rss_invents_nothing_when_no_headline_matches(monkeypatch):
    import httpx

    from app.adapters.live import RSSNewsProvider

    feed = (
        b"<rss version='2.0'><channel><item><title>Citi and Cisco climb</title><link>http://a</link></item>"
        b"<item><title>Why C shares rose</title><link>http://b</link></item></channel></rss>"
    )

    async def get(self, url, **_k):
        return httpx.Response(200, content=feed, request=httpx.Request("GET", url))

    monkeypatch.setattr(httpx.AsyncClient, "get", get)
    assert asyncio.run(RSSNewsProvider().latest("XOM")) == []
    assert [n.headline for n in asyncio.run(RSSNewsProvider().latest("C"))] == ["Why C shares rose"]


def test_stored_figures_are_real_numbers_in_dollars():
    today = date(2026, 12, 18)
    tcs = entry({"longName": "TCS", "marketCap": 9e12, "currency": "INR", "trailingPE": 22.123}, 90.0, today)
    assert (tcs["market_cap"], tcs["pe"]) == (100_000_000_000, 22.12)
    # A loss-making company has no P/E; Yahoo sends odd values for it.
    assert entry({"marketCap": 5e9, "currency": "USD", "trailingPE": "Infinity"}, None, today)["pe"] is None
    assert entry({"marketCap": 9e12, "currency": "INR"}, None, today) is None  # no exchange rate
    assert entry({}, 90.0, today) is None


def test_failed_stocks_keep_recent_figures_only():
    old = {"A": {"date": "2026-12-10"}, "B": {"date": "2026-11-01"}}
    assert merge(old, {"C": {"date": "2026-12-18"}}, date(2026, 12, 18)).keys() == {"A", "C"}
