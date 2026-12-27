"""Amounts carry the currency they are really in, and none when it is unknown."""

import asyncio
from types import SimpleNamespace

import pytest
from app.adapters import finnhub_provider
from app.core.config import settings
from app.services import alerts, fundamentals
from app.services.currency import amount, common_currency, currency_of
from app.services.deep_research import _build_research_prompt


@pytest.fixture
def live(monkeypatch):
    """Live mode with every source silent; returns a setter for what each one answers."""

    async def nothing(*_a, **_k):
        return None

    class NoRedis:
        get = set = staticmethod(nothing)

    monkeypatch.setattr(settings, "DATA_MODE", "live")
    monkeypatch.setattr(fundamentals, "get_redis", lambda: NoRedis)

    def answer(yahoo=None, finnhub=None, reporting=None, daily=None):
        async def basics():
            return daily or {}

        async def metrics(_symbol):
            return finnhub

        async def reporting_currency(_symbol):
            return reporting

        import yfinance

        monkeypatch.setattr(yfinance, "Ticker", lambda _s: SimpleNamespace(info=yahoo or {}))
        monkeypatch.setattr(fundamentals, "basics", basics)
        monkeypatch.setattr(finnhub_provider, "finnhub_fundamentals", metrics)
        monkeypatch.setattr(finnhub_provider, "finnhub_reporting_currency", reporting_currency)

    return answer


def _currencies(symbol):
    got = asyncio.run(fundamentals.get_fundamentals(symbol))
    return tuple(got[k] for k in ("currency", "market_cap_currency", "eps_currency", "financial_currency"))


def test_currency_of_tracked_and_suffixed_symbols():
    assert [currency_of(s) for s in ("TCS", "IRCTC.NS", "AAPL")] == ["INR", "INR", "USD"]


def test_amount_never_guesses():
    assert amount(2474.9, "INR") == "₹2474.9"
    assert amount(45.7, "CNY") == "CNY 45.7"
    assert amount(45.7, None) == "45.7"
    assert amount(None, "USD") == "?"
    assert amount(47.2e9, "USD", billions=True) == "$47.2B"


def test_indian_stock_reporting_in_dollars(live):
    live(yahoo={"marketCap": 4.5e12, "trailingEps": 70.0, "currency": "INR", "financialCurrency": "USD"})
    assert _currencies("INFY") == ("INR", "INR", "INR", "USD")


def test_daily_table_market_cap_is_in_dollars(live):
    live(daily={"TCS": {"name": "TCS", "pe": 17.3, "market_cap": 95e9}})
    assert _currencies("TCS") == ("INR", "USD", None, None)


def test_foreign_company_listed_in_new_york(live):
    live(finnhub={"market_cap": 212_734, "eps_trailing": 5.97}, reporting="CNY")
    assert _currencies("BABA") == ("USD", "USD", "CNY", "CNY")


def test_research_prompt_uses_rupees_for_indian_prices():
    quote = SimpleNamespace(price=2474.9, change_pct=-1.0, volume=10, avg_volume=10, currency="INR")
    fund = {"market_cap": 95e9, "market_cap_currency": "USD", "target_mean": 3000}
    prompt = _build_research_prompt("TCS", quote, {}, fund, [], {})
    assert "Current Price: ₹2474.9" in prompt
    assert "Market Cap: $95.0B" in prompt
    assert "Mean ₹3000" in prompt
    assert "Revenue: N/A" in prompt
    assert "EPS: ? | Book Value: ?" in prompt


def test_alerts_reach_the_browser_with_a_currency(monkeypatch):
    async def load(_r, _user):
        return [{"symbol": "TCS", "threshold": 2500}, {"symbol": "AAPL", "threshold": 350}]

    monkeypatch.setattr(alerts, "_load", load)
    monkeypatch.setattr(alerts, "get_redis", lambda: None)
    assert [a["currency"] for a in asyncio.run(alerts.list_alerts("u"))] == ["INR", "USD"]


def test_mixed_portfolio_has_no_common_currency():
    assert common_currency(["TCS", "INFY"]) == "INR"
    assert common_currency(["AAPL"]) == "USD"
    assert common_currency(["TCS", "AAPL"]) is None
