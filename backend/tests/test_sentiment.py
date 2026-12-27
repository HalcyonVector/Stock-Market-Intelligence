"""Sentiment shows real posts or nothing: never sample numbers, never the wrong company."""

import asyncio
import time
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import pytest
from app.adapters import resilience
from app.adapters import sentiment_live as live
from app.adapters.base import SentimentSnapshot
from app.scoring.engine import all_scores
from app.scoring.indicators import build_inputs
from app.scoring.sentiment import aggregate, describe
from app.services import sentiment as svc


def _snap(source, posts=0, tone=0.0, growth=0.0, attention=40.0):
    return SentimentSnapshot("AAPL", source, posts, tone, attention, growth, datetime.now(UTC), [])


def _messages(count, days_back, mood="Bullish"):
    now = datetime.now(UTC)
    return [
        {
            "body": "x",
            "created_at": (now - timedelta(days=days_back * i / (count - 1))).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "entities": {"sentiment": {"basic": mood}},
        }
        for i in range(count)
    ]


@pytest.fixture
def stocktwits(monkeypatch):
    """Answers with the given messages and records the addresses asked for."""
    state = SimpleNamespace(messages=[], urls=[])

    class Client:
        async def get(self, url, **kwargs):
            state.urls.append(url)
            return SimpleNamespace(raise_for_status=lambda: None, json=lambda: {"messages": state.messages})

    monkeypatch.setattr(live, "get_async_client", lambda name: Client())
    resilience._breakers.pop("stocktwits", None)
    monkeypatch.setattr(live.StockTwitsSentimentProvider, "_answers", {})
    return state


def test_an_answer_is_reused_but_a_refusal_is_not(stocktwits):
    provider = live.StockTwitsSentimentProvider()
    stocktwits.messages = _messages(30, days_back=3)
    first = asyncio.run(provider.snapshot("AAPL"))
    assert asyncio.run(provider.snapshot("AAPL")) == first
    assert len(stocktwits.urls) == 1

    resilience.get_breaker("stocktwits").trip()
    assert asyncio.run(provider.snapshot("MSFT")) == []
    assert "MSFT" not in provider._answers


def test_indian_stocks_are_asked_for_by_their_exchange(stocktwits):
    provider = live.StockTwitsSentimentProvider()
    for symbol in ("TCS", "AAPL"):
        asyncio.run(provider.snapshot(symbol))
    assert [u.rsplit("/", 1)[1] for u in stocktwits.urls] == ["TCS.NSE.json", "AAPL.json"]


def test_volume_is_posts_a_week_not_the_page_size(stocktwits):
    stocktwits.messages = _messages(30, days_back=3)
    (snap,) = asyncio.run(live.StockTwitsSentimentProvider().snapshot("AAPL"))
    assert (snap.mention_volume, snap.sentiment_score) == (70, 1.0)


def test_a_quiet_stock_still_counts(stocktwits):
    stocktwits.messages = _messages(30, days_back=80)
    (snap,) = asyncio.run(live.StockTwitsSentimentProvider().snapshot("TCS"))
    assert snap.mention_volume == 3
    assert aggregate([snap])["mention_volume"] == 3


def test_nothing_is_made_up_when_every_source_fails(stocktwits, monkeypatch):
    def refuse(self, symbol):
        raise RuntimeError("429")

    monkeypatch.setattr(live.GoogleTrendsProvider, "_fetch", refuse)
    monkeypatch.setattr(live.settings, "REDDIT_CLIENT_ID", "")
    resilience._breakers.pop("trends", None)
    assert asyncio.run(live.CompositeSentimentProvider().snapshot("AAPL")) == []


def test_trends_give_growth_but_never_tone_or_posts():
    got = aggregate([_snap("twitter", posts=20, tone=0.6), _snap("trends", growth=35.0, attention=90.0)])
    assert got == {"mention_volume": 20, "sentiment_score": 0.6, "attention_score": 40.0, "growth_rate": 35.0}
    assert aggregate([_snap("twitter", posts=20, tone=0.6)])["growth_rate"] is None
    assert aggregate([_snap("trends", growth=35.0)]) == {}
    assert aggregate([]) == {}


def test_missing_sentiment_is_neutral_and_says_so():
    quote = SimpleNamespace(price=10.0, change_pct=0.0, volume=1, avg_volume=1)
    scores = all_scores(build_inputs(quote, [], []))
    assert scores["sentiment"].value == 0
    assert "No retail sentiment data" in scores["sentiment"].explanation
    assert "no data" in describe({})


def test_trending_lists_only_stocks_with_posts(monkeypatch):
    written = {}

    class Sentiment:
        async def snapshot(self, symbol):
            return [_snap("twitter", posts=5, tone=0.2)] if symbol == "AAPL" else []

    async def universe(market):
        return ["AAPL", "MSFT"]

    async def write(key, value):
        written[key] = value

    fake = SimpleNamespace(sentiment=Sentiment(), market=SimpleNamespace(universe=universe))
    monkeypatch.setattr(svc, "providers", fake)
    monkeypatch.setattr(svc.snapshot, "write", write)
    rows = asyncio.run(svc.compute_trending("US"))
    assert [r["symbol"] for r in rows] == ["AAPL"]
    assert list(written.values()) == [rows]


def _scan(monkeypatch, *, refused, stored=None):
    """Run a scan that finds nothing; returns what it wrote."""
    written = {}

    async def universe(market):
        return ["AAPL"]

    async def snapshot(symbol):
        return []

    async def read(key):
        return stored

    async def write(key, value):
        written[key] = value

    source = SimpleNamespace(snapshot=snapshot)
    monkeypatch.setattr(svc, "providers", SimpleNamespace(sentiment=source, market=SimpleNamespace(universe=universe)))
    monkeypatch.setattr(svc, "get_breaker", lambda name: SimpleNamespace(allow=lambda: not refused))
    monkeypatch.setattr(svc.snapshot, "read", read)
    monkeypatch.setattr(svc.snapshot, "write", write)
    asyncio.run(svc.compute_trending("US"))
    return list(written.values())


def test_a_refused_scan_is_not_stored_as_a_quiet_market(monkeypatch):
    with pytest.raises(resilience.ProviderUnavailable):
        _scan(monkeypatch, refused=True)
    with pytest.raises(resilience.ProviderUnavailable):
        _scan(monkeypatch, refused=True, stored=([{"symbol": "AAPL"}], time.time() - 3600))
    assert _scan(monkeypatch, refused=False) == [[]]


def test_a_list_older_than_a_day_is_dropped(monkeypatch):
    two_days_old = ([{"symbol": "AAPL"}], time.time() - 2 * 86400)
    assert _scan(monkeypatch, refused=True, stored=two_days_old) == [[]]
