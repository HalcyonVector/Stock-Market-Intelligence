"""
Live retail-sentiment adapters (all free).

  * StockTwitsSentimentProvider — free, no API key needed.
  * RedditSentimentProvider    — praw, free Reddit app credentials.
  * GoogleTrendsProvider       — pytrends, free (unofficial).
  * CompositeSentimentProvider — merges whichever sources answered. A source
    without real data is left out, never replaced with sample numbers.

Sentiment of free text is scored with a tiny built-in lexicon (no heavy NLP
dependency, no API cost). It is intentionally simple and transparent; swap in a
finBERT model later behind the same interface if desired.
"""

from __future__ import annotations

import asyncio
import math
import re
import time
from datetime import UTC, datetime

from app.adapters.base import SentimentProvider, SentimentSnapshot
from app.adapters.history_store import is_indian
from app.adapters.resilience import get_async_client, get_breaker, is_rate_limit_error
from app.core.config import settings
from app.core.logging import get_logger

log = get_logger("adapters.sentiment")

# Minimal finance-flavoured polarity lexicon (-1..1 contribution per hit).
_POS = {
    "beat",
    "beats",
    "bullish",
    "buy",
    "moon",
    "surge",
    "soar",
    "rally",
    "upgrade",
    "growth",
    "profit",
    "record",
    "strong",
    "gain",
    "outperform",
}
_NEG = {
    "miss",
    "misses",
    "bearish",
    "sell",
    "crash",
    "plunge",
    "drop",
    "downgrade",
    "loss",
    "weak",
    "lawsuit",
    "fraud",
    "cut",
    "warn",
    "underperform",
    "dump",
}
_TOKEN = re.compile(r"[a-zA-Z']+")


def score_text(text: str) -> float:
    toks = [t.lower() for t in _TOKEN.findall(text or "")]
    if not toks:
        return 0.0
    s = sum((1 if t in _POS else -1 if t in _NEG else 0) for t in toks)
    return max(-1.0, min(1.0, s / math.sqrt(len(toks))))


REUSE_FOR = 3 * 3600  # seconds a StockTwits answer stays good; counts are per week anyway


def _now() -> datetime:
    return datetime.now(UTC)


def _stocktwits_symbol(symbol: str) -> str:
    """NSE stocks need a suffix there: plain TCS is the Container Store, a US company."""
    return f"{symbol.upper().removesuffix('.NS')}.NSE" if is_indian(symbol) else symbol


def _posts_per_week(messages: list[dict]) -> int:
    """StockTwits returns the latest 30 posts, so how far back they reach is the activity.

    A week, because many Indian stocks get fewer than one post a day.
    """
    try:
        oldest = min(datetime.fromisoformat(m["created_at"].replace("Z", "+00:00")) for m in messages)
    except (KeyError, TypeError, ValueError, AttributeError):
        return 0
    days = max((_now() - oldest).total_seconds() / 86400, 1 / 24)
    return round(len(messages) / days * 7)


def _attention(posts_per_week: int) -> float:
    """0 to 100 on a log scale; about 1,000 posts a day is the top."""
    return round(min(100.0, math.log10(posts_per_week / 7 + 1) * 33), 1)


class StockTwitsSentimentProvider(SentimentProvider):
    """Free social sentiment from StockTwits — no API key needed."""

    name = "stocktwits"
    # StockTwits blocks clients that ask too often. The market lists overlap and a stock
    # page needs the reading twice, so each answer is reused instead of asked for again.
    _answers: dict[str, tuple[float, list[SentimentSnapshot]]] = {}

    async def snapshot(self, symbol: str) -> list[SentimentSnapshot]:
        kept = self._answers.get(symbol)
        if kept and time.monotonic() - kept[0] < REUSE_FOR:
            return kept[1]
        answer = await self._ask(symbol)
        if answer is None:
            return []
        self._answers[symbol] = (time.monotonic(), answer)
        return answer

    async def _ask(self, symbol: str) -> list[SentimentSnapshot] | None:
        """Today's reading, [] when nobody posted, or None when StockTwits refused."""
        # StockTwits frequently rate-limits / blocks anonymous traffic, returning
        # a null body (which used to crash with "'NoneType' has no attribute get").
        # A breaker stops us hammering it once it starts refusing.
        breaker = get_breaker("stocktwits", fail_threshold=3, cooldown=300)
        if not breaker.allow():
            return None
        try:
            client = get_async_client("stocktwits")
            r = await client.get(
                f"https://api.stocktwits.com/api/2/streams/symbol/{_stocktwits_symbol(symbol)}.json",
                headers={"User-Agent": "sdi-research/0.1"},
            )
            r.raise_for_status()
            data = r.json()

            # Null / non-dict body => rate-limited or blocked; degrade quietly.
            if not isinstance(data, dict):
                breaker.record_failure()
                return None
            breaker.record_success()

            messages = data.get("messages") or []
            if not messages:
                return []

            # Count bullish / bearish sentiment tags. `.get(key, {})` only
            # supplies the default when the key is *absent* -- StockTwits
            # commonly sends "entities": null (present, explicitly null) when
            # a message has no cashtag metadata, so `.get("entities", {})`
            # returns None rather than {}, and the chained .get() on that
            # crashed with "'NoneType' object has no attribute 'get'" on
            # essentially every message with untagged sentiment.
            def _basic_sentiment(m: dict) -> str | None:
                entities = m.get("entities") or {}
                sentiment = entities.get("sentiment") or {}
                return sentiment.get("basic")

            bullish = sum(1 for m in messages if _basic_sentiment(m) == "Bullish")
            bearish = sum(1 for m in messages if _basic_sentiment(m) == "Bearish")
            total_tagged = bullish + bearish
            total_msgs = len(messages)

            # Sentiment score: -1 (all bearish) to +1 (all bullish)
            if total_tagged > 0:
                polarity = (bullish - bearish) / total_tagged
            else:
                # Fall back to lexicon scoring on message body text
                texts = [m.get("body") or "" for m in messages]
                polarity = sum(score_text(t) for t in texts) / len(texts) if texts else 0.0

            per_week = _posts_per_week(messages)
            samples = [(m.get("body") or "")[:150] for m in messages[:3]]

            log.info("stocktwits.ok", symbol=symbol, messages=total_msgs, bullish=bullish, bearish=bearish)
            return [
                SentimentSnapshot(
                    symbol=symbol,
                    source="twitter",  # maps to "twitter" slot in the UI
                    mention_volume=per_week,
                    sentiment_score=round(polarity, 2),
                    attention_score=_attention(per_week),
                    growth_rate=0.0,
                    ts=_now(),
                    samples=samples,
                )
            ]
        except Exception as e:
            if is_rate_limit_error(e):
                breaker.record_failure()
            log.warning("stocktwits.error", symbol=symbol, error=str(e))
            return None


class RedditSentimentProvider(SentimentProvider):
    name = "reddit"

    async def snapshot(self, symbol: str) -> list[SentimentSnapshot]:
        if not (settings.REDDIT_CLIENT_ID and settings.REDDIT_CLIENT_SECRET):
            return []
        try:
            return await asyncio.to_thread(self._fetch, symbol)
        except Exception as e:  # noqa: BLE001
            log.warning("reddit.error", symbol=symbol, error=str(e))
            return []

    def _fetch(self, symbol: str) -> list[SentimentSnapshot]:
        import praw

        reddit = praw.Reddit(
            client_id=settings.REDDIT_CLIENT_ID,
            client_secret=settings.REDDIT_CLIENT_SECRET,
            user_agent=settings.REDDIT_USER_AGENT,
            check_for_async=False,
        )
        texts, mentions = [], 0
        for sub in ("stocks", "wallstreetbets", "investing"):
            for post in reddit.subreddit(sub).search(symbol, sort="new", limit=25, time_filter="week"):
                mentions += 1
                texts.append(f"{post.title} {getattr(post, 'selftext', '')[:200]}")
        if not texts:
            return []
        polarity = sum(score_text(t) for t in texts) / len(texts)
        return [
            SentimentSnapshot(
                symbol=symbol,
                source="reddit",
                mention_volume=mentions,
                sentiment_score=round(polarity, 2),
                attention_score=_attention(mentions),
                growth_rate=0.0,  # requires prior-window store; filled by ETL diffing
                ts=_now(),
                samples=texts[:3],
            )
        ]


class GoogleTrendsProvider(SentimentProvider):
    name = "trends"

    async def snapshot(self, symbol: str) -> list[SentimentSnapshot]:
        # Google rate-limits the unofficial pytrends endpoint hard (429s in logs).
        # Once it starts refusing, skip it for 10 min.
        breaker = get_breaker("trends", fail_threshold=2, cooldown=600)
        if not breaker.allow():
            return []
        try:
            res = await asyncio.to_thread(self._fetch, symbol)
            breaker.record_success()
            return res
        except Exception as e:  # noqa: BLE001
            if is_rate_limit_error(e):
                breaker.record_failure()
            log.warning("trends.error", symbol=symbol, error=str(e))
            return []

    def _fetch(self, symbol: str) -> list[SentimentSnapshot]:
        from pytrends.request import TrendReq

        py = TrendReq(hl="en-US", tz=0)
        py.build_payload([symbol], timeframe="now 7-d")
        df = py.interest_over_time()
        if df is None or df.empty:
            raise ValueError("no trends data")
        series = df[symbol]
        latest = float(series.iloc[-1])
        prior = float(series.iloc[0]) or 1.0
        growth = (latest - prior) / prior * 100
        return [
            SentimentSnapshot(
                symbol=symbol,
                source="trends",
                mention_volume=0,  # a search index, not posts
                sentiment_score=0.0,  # trends is attention, not tone
                attention_score=round(latest, 1),
                growth_rate=round(growth, 1),
                ts=_now(),
                samples=[],
            )
        ]


class CompositeSentimentProvider(SentimentProvider):
    """Merge the live sources that answered; empty when none did."""

    name = "composite"

    def __init__(self) -> None:
        # StockTwits — free, no key needed (fills the "twitter" slot)
        self._stocktwits = StockTwitsSentimentProvider()
        # Reddit — needs API approval (pending); empty without a key
        self._reddit = RedditSentimentProvider()
        # Google Trends — free but rate-limited (429s common)
        self._trends = GoogleTrendsProvider()

    async def snapshot(self, symbol: str) -> list[SentimentSnapshot]:
        results = await asyncio.gather(
            self._stocktwits.snapshot(symbol),
            self._reddit.snapshot(symbol),
            self._trends.snapshot(symbol),
            return_exceptions=True,
        )
        out: list[SentimentSnapshot] = []
        for r in results:
            if isinstance(r, list):
                out.extend(r)
        return out
