"""Rebalancing uses owned shares, real prices only, and one currency."""

import asyncio
from types import SimpleNamespace

import pytest
from app.core.config import settings
from app.services import rebalance

PRICES = {"TCS": 2500.0, "INFY": 1000.0, "AAPL": 100.0}


@pytest.fixture
def market(monkeypatch):
    """Fixed prices and rate; the returned dict overrides where a price came from."""
    sources = {}

    class Market:
        async def quote(self, symbol):
            return SimpleNamespace(price=PRICES[symbol], source=sources.get(symbol, "eod"))

    async def rate():
        return sources.get("rate", 80.0)

    monkeypatch.setattr(settings, "DATA_MODE", "live")
    monkeypatch.setattr(rebalance, "providers", SimpleNamespace(market=Market()))
    monkeypatch.setattr(rebalance, "usd_inr_rate", rate)
    return sources


def _analyze(weights, **kwargs):
    return asyncio.run(rebalance.analyze_drift(list(weights), weights, **kwargs))


def _by_symbol(result):
    return {a["symbol"]: a for a in result["assets"]}


def test_current_weights_come_from_owned_shares(market):
    got = _analyze({"TCS": 50, "INFY": 50}, holdings={"TCS": 2, "INFY": 15})
    assets = _by_symbol(got)
    assert got["portfolio_value"] == 20000 and got["currency"] == "INR"
    assert (assets["TCS"]["current_weight"], assets["INFY"]["current_weight"]) == (25, 75)
    assert (assets["TCS"]["action"], assets["TCS"]["trade_shares"]) == ("BUY", 2)
    assert (assets["INFY"]["action"], assets["INFY"]["trade_shares"]) == ("SELL", -5)


def test_cash_only_is_a_buying_plan(market):
    got = _analyze({"TCS": 50, "INFY": 50}, cash=10000)
    assert {t["symbol"]: (t["action"], t["shares"]) for t in got["trades"]} == {"TCS": ("BUY", 2), "INFY": ("BUY", 5)}


def test_mixed_countries_are_compared_in_one_currency(market):
    # 4 AAPL x $100 x 80 = 32,000 rupees, against 3.2 TCS = 8,000.
    got = _analyze({"AAPL": 50, "TCS": 50}, holdings={"AAPL": 4, "TCS": 3.2})
    assets = _by_symbol(got)
    assert got["currency"] == "INR" and got["usd_inr"] == 80
    assert assets["AAPL"]["current_weight"] == 80
    assert assets["AAPL"]["trade_shares"] == -1.5
    in_dollars = _analyze({"AAPL": 50, "TCS": 50}, holdings={"AAPL": 4, "TCS": 3.2}, currency="USD")
    assert in_dollars["portfolio_value"] == 500
    assert _by_symbol(in_dollars)["AAPL"]["trade_shares"] == -1.5


def test_sample_price_stops_the_analysis(market):
    market["INFY"] = "mock"
    got = _analyze({"TCS": 50, "INFY": 50}, cash=10000)
    assert set(got) == {"error"} and "INFY" in got["error"] and "TCS" not in got["error"]


def test_missing_rate_stops_only_mixed_portfolios(market):
    market["rate"] = None
    assert "rate" in _analyze({"AAPL": 50, "TCS": 50}, cash=100)["error"]
    assert "error" not in _analyze({"TCS": 100}, cash=100)


def test_nothing_to_analyze(market):
    assert "error" in _analyze({"TCS": 100})
    assert "error" in _analyze({"TCS": 0}, cash=100)
