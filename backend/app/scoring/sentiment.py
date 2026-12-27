"""One retail-sentiment reading from several sources, and how to put it in words."""

from __future__ import annotations

from app.adapters.base import SentimentSnapshot


def aggregate(snaps: list[SentimentSnapshot]) -> dict:
    """One reading from all sources, or {} when nobody posted about the stock.

    Posts carry the tone and the volume. Google Trends only knows how searches
    are changing, so it supplies the growth and is left out of the tone.
    """
    posts = [s for s in snaps if s.source != "trends" and s.mention_volume > 0]
    if not posts:
        return {}
    growth = next((s.growth_rate for s in snaps if s.source == "trends"), None)
    return {
        "mention_volume": sum(s.mention_volume for s in posts),  # posts a week
        "sentiment_score": round(sum(s.sentiment_score for s in posts) / len(posts), 2),
        "attention_score": round(max(s.attention_score for s in posts), 1),
        "growth_rate": growth,
    }


def describe(agg: dict) -> str:
    """The reading in words for an AI prompt, which must not invent one."""
    if not agg:
        return "no data available, do not comment on it"
    growth = agg["growth_rate"]
    searches = "" if growth is None else f", Google searches {growth:+.0f}% over the week"
    return f"tone {agg['sentiment_score']:+.2f} (-1 to 1), about {agg['mention_volume']} posts a week{searches}"
