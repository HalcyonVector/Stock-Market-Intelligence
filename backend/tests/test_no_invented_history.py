"""Live mode must never invent a price history or sector figures (no network)."""
import pytest

from app.adapters.fallback import FallbackMarketProvider
from app.services import briefing


class _Down:
    name = "down"

    async def candles(self, *_):
        raise RuntimeError("rate limited")


@pytest.mark.asyncio
async def test_history_is_empty_when_every_source_fails(monkeypatch):
    p = FallbackMarketProvider.__new__(FallbackMarketProvider)
    p._chain = [_Down()]

    async def none(*_a, **_k):
        return None

    monkeypatch.setattr(p, "_cache_get", none)
    assert await p.candles("NOSUCHSTOCK", "5m", 30) == []


@pytest.mark.asyncio
async def test_briefing_prompt_carries_real_sector_and_score_numbers(monkeypatch):
    seen = {}

    async def movers(*_a, **_k):
        return {"gainers": [{"symbol": "NVDA", "change_pct": 11.8}], "losers": [{"symbol": "PFE", "change_pct": -4.1}]}

    async def sectors(*_a):
        return [{"sector": "Technology", "avg_change": 3.25, "advancers": 20, "constituents": 28}]

    async def scan(*_a):
        return [{"symbol": "CSCO", "opportunity": 56.0, "change_pct": 4.2, "volume_ratio": 1.15}]

    class AI:
        async def explain(self, system, prompt):
            seen["prompt"] = prompt
            return "text"

    monkeypatch.setattr(briefing.market, "get_movers", movers)
    monkeypatch.setattr(briefing.sector, "rotation", sectors)
    monkeypatch.setattr(briefing.discovery, "scan", scan)
    monkeypatch.setattr(briefing.providers, "ai", AI(), raising=False)
    await briefing.compute_daily("GLOBAL")
    assert "Technology (average +3.2%, 20 of 28 rose)" in seen["prompt"]
    assert "CSCO 56/100" in seen["prompt"]
