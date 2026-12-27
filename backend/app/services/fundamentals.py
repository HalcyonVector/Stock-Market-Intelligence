"""
Fundamental data extraction via yfinance.

P/E, EPS, revenue, margins, debt/equity, dividend yield, book value, etc.
When no source answers, live mode says so instead of making figures up. Mock
mode returns deterministic synthetic values for offline development.

``basics()`` is the small daily table (name, P/E, market cap in USD) that
scripts/sync_fundamentals.py writes; it also fills gaps here.
"""

from __future__ import annotations

import hashlib
import json
import random
import time
from datetime import UTC, datetime

from app.core.config import settings
from app.core.redis import get_redis
from app.services.currency import currency_of

CACHE_TTL = 1800  # 30 minutes

BASICS_KEY = "fundamentals:v1"
_BASICS_TTL = 3600  # one Redis GET an hour, whatever the traffic
_basics: dict = {"at": -1e9, "stocks": {}, "usd_inr": None}

MOCK_USD_INR = 85.0  # offline development only


async def basics() -> dict[str, dict]:
    """{symbol: {name, pe, market_cap}} for every tracked stock that has them."""
    if settings.DATA_MODE == "mock":
        from app.adapters.mock import _UNIVERSE

        out = {}
        for s in {*_UNIVERSE["US"], *_UNIVERSE["IN"]}:
            m = _mock_fundamentals(s)
            out[s] = {"name": m["name"], "pe": m["pe_trailing"], "market_cap": m["market_cap"]}
        return out
    if time.monotonic() - _basics["at"] < _BASICS_TTL and _basics["stocks"]:
        return _basics["stocks"]
    if time.monotonic() - _basics["at"] < 300:  # nothing stored yet: retry every 5 min
        return _basics["stocks"]
    _basics["at"] = time.monotonic()
    try:
        raw = await get_redis().get(BASICS_KEY)
        if raw:
            stored = json.loads(raw)
            _basics["stocks"] = stored.get("stocks") or {}
            _basics["usd_inr"] = stored.get("usd_inr")
    except Exception:  # noqa: BLE001 -- keep whatever we had
        pass
    return _basics["stocks"]


async def usd_inr_rate() -> float | None:
    """Rupees per dollar from the daily sync, or None when there is none."""
    if settings.DATA_MODE == "mock":
        return MOCK_USD_INR
    await basics()
    return _basics["usd_inr"]


def _safe(info: dict, key: str, default=None):
    v = info.get(key, default)
    return v if v is not None else default


def _mock_fundamentals(symbol: str) -> dict:
    """Deterministic but realistic-looking fundamentals seeded from symbol."""
    h = int(hashlib.sha256(symbol.encode()).hexdigest(), 16) % (2**32)
    r = random.Random(h)

    price = round(20 + r.random() * 480, 2)
    shares = int(r.uniform(500e6, 5e9))
    mcap = round(price * shares)
    revenue = round(r.uniform(5e9, 200e9))
    eps = round(r.uniform(1.5, 25), 2)
    pe = round(price / eps, 2) if eps > 0 else None
    bv = round(r.uniform(10, 120), 2)
    div_yield = round(r.uniform(0, 0.035), 4) if r.random() > 0.3 else None
    beta = round(r.uniform(0.6, 1.8), 2)
    gross_margin = round(r.uniform(0.30, 0.75), 4)
    profit_margin = round(r.uniform(0.05, 0.35), 4)
    rev_growth = round(r.uniform(-0.05, 0.40), 4)
    de_ratio = round(r.uniform(0.1, 2.5), 2)
    target_mean = round(price * r.uniform(0.9, 1.3), 2)

    recs = ["strongBuy", "buy", "hold", "underperform"]
    rec = r.choice(recs)

    return {
        "symbol": symbol,
        "name": f"{symbol} Corporation",
        "sector": "Technology",
        "industry": "Diversified",
        "country": "US",
        "exchange": "NASDAQ",
        "currency": currency_of(symbol),
        "market_cap_currency": "USD",
        "eps_currency": currency_of(symbol),
        "financial_currency": currency_of(symbol),
        "website": f"https://{symbol.lower()}.com",
        "description": f"{symbol} is a publicly listed company. Mock data for offline development.",
        # Valuation
        "market_cap": mcap,
        "enterprise_value": round(mcap * r.uniform(0.9, 1.2)),
        "pe_trailing": pe,
        "pe_forward": round(pe * r.uniform(0.75, 0.95), 2) if pe else None,
        "peg_ratio": round(r.uniform(0.5, 3.0), 2),
        "price_to_book": round(price / bv, 2) if bv > 0 else None,
        "price_to_sales": round(mcap / revenue, 2) if revenue > 0 else None,
        "ev_to_revenue": round(mcap * 1.05 / revenue, 2) if revenue > 0 else None,
        "ev_to_ebitda": round(r.uniform(8, 30), 2),
        # Financials
        "revenue": revenue,
        "revenue_per_share": round(revenue / shares, 2) if shares > 0 else None,
        "revenue_growth": rev_growth,
        "earnings_growth": round(r.uniform(-0.10, 0.50), 4),
        "gross_margins": gross_margin,
        "ebitda_margins": round(gross_margin * r.uniform(0.4, 0.7), 4),
        "operating_margins": round(gross_margin * r.uniform(0.3, 0.6), 4),
        "profit_margins": profit_margin,
        # Per share
        "eps_trailing": eps,
        "eps_forward": round(eps * r.uniform(1.0, 1.15), 2),
        "book_value": bv,
        # Balance sheet
        "total_cash": round(r.uniform(5e9, 80e9)),
        "total_debt": round(r.uniform(2e9, 60e9)),
        "debt_to_equity": de_ratio,
        "current_ratio": round(r.uniform(1.0, 3.5), 2),
        "quick_ratio": round(r.uniform(0.8, 2.5), 2),
        # Dividends
        "dividend_yield": div_yield,
        "dividend_rate": round(div_yield * price, 2) if div_yield else None,
        "payout_ratio": round(r.uniform(0.15, 0.60), 4) if div_yield else None,
        "ex_dividend_date": "",
        # Targets & Recommendations
        "target_high": round(target_mean * r.uniform(1.1, 1.4), 2),
        "target_low": round(target_mean * r.uniform(0.6, 0.9), 2),
        "target_mean": target_mean,
        "target_median": round(target_mean * r.uniform(0.97, 1.03), 2),
        "recommendation": rec,
        "num_analysts": int(r.uniform(8, 40)),
        # Trading info
        "beta": beta,
        "fifty_two_week_high": round(price * r.uniform(1.05, 1.40), 2),
        "fifty_two_week_low": round(price * r.uniform(0.55, 0.85), 2),
        "fifty_day_avg": round(price * r.uniform(0.92, 1.05), 2),
        "two_hundred_day_avg": round(price * r.uniform(0.85, 1.10), 2),
        "shares_outstanding": shares,
        "float_shares": int(shares * r.uniform(0.7, 0.95)),
        "short_ratio": round(r.uniform(1, 8), 2),
        "short_percent_of_float": round(r.uniform(0.01, 0.15), 4),
        "fetched_at": datetime.now(UTC).isoformat(),
    }


async def get_fundamentals(symbol: str) -> dict:
    cache_key = f"fundamentals:{symbol}"
    r = get_redis()
    try:
        hit = await r.get(cache_key)
        if hit:
            return json.loads(hit)
    except Exception:
        pass

    # --- Mock mode: return synthetic data ---
    if settings.DATA_MODE == "mock":
        result = _mock_fundamentals(symbol)
        try:
            await r.set(cache_key, json.dumps(result, default=str), ex=CACHE_TTL)
        except Exception:
            pass
        return result

    # --- Live mode: yfinance → Finnhub → the daily table ---
    import asyncio

    from app.adapters.history_store import is_indian
    from app.adapters.sectors import SECTOR_MAP

    # Finnhub's free plan has no NSE stocks: an unsuffixed NSE symbol would
    # match an unrelated US company with the same ticker.
    indian = is_indian(symbol)
    yahoo = f"{symbol}.NS" if indian and not symbol.endswith((".NS", ".BO")) else symbol

    info: dict = {}

    # 1. Try yfinance
    try:
        import yfinance as yf

        ticker = await asyncio.to_thread(lambda: yf.Ticker(yahoo))
        raw = await asyncio.to_thread(lambda: ticker.info or {})
        # Only keep if it has real data (marketCap or trailingPE)
        if raw.get("marketCap") or raw.get("trailingPE"):
            info = raw
    except Exception:
        pass

    # 2. Try Finnhub basic financials (maps to our field names)
    fh_data: dict = {}
    try:
        from app.adapters.finnhub_provider import finnhub_fundamentals

        fh = None if indian else await finnhub_fundamentals(symbol)
        if fh:
            # Map Finnhub keys → yfinance-compatible keys
            fh_map = {
                "pe_trailing": "trailingPE",
                "pe_forward": "forwardPE",
                "peg_ratio": "pegRatio",
                "price_to_book": "priceToBook",
                "price_to_sales": "priceToSalesTrailing12Months",
                "revenue": "revenuePerShare",
                "revenue_growth": "revenueGrowth",
                "earnings_growth": "earningsGrowth",
                "gross_margins": "grossMargins",
                "operating_margins": "operatingMargins",
                "profit_margins": "profitMargins",
                "eps_trailing": "trailingEps",
                "eps_forward": "forwardEps",
                "book_value": "bookValue",
                "debt_to_equity": "debtToEquity",
                "current_ratio": "currentRatio",
                "quick_ratio": "quickRatio",
                "dividend_yield": "dividendYield",
                "beta": "beta",
                "fifty_two_week_high": "fiftyTwoWeekHigh",
                "fifty_two_week_low": "fiftyTwoWeekLow",
                "market_cap": "marketCap",
                "ev_to_ebitda": "enterpriseToEbitda",
                "short_ratio": "shortRatio",
                "num_analysts": "numberOfAnalystOpinions",
            }
            # Keys where Finnhub gives percentage (45.5) but yfinance gives decimal (0.455)
            pct_keys = {
                "gross_margins",
                "operating_margins",
                "profit_margins",
                "revenue_growth",
                "earnings_growth",
                "dividend_yield",
            }
            for fh_key, yf_key in fh_map.items():
                val = fh.get(fh_key)
                if val is not None:
                    # Convert Finnhub market cap from millions to raw
                    if fh_key == "market_cap":
                        val = val * 1e6
                    # Convert Finnhub percentages to decimals (yfinance convention)
                    elif fh_key in pct_keys:
                        val = val / 100.0
                    fh_data[yf_key] = val
    except Exception:
        pass

    # Yahoo quotes market cap and EPS in the listing's currency and the accounts
    # in the company's reporting currency (dollars for Infosys). Finnhub and the
    # daily table give market cap in dollars; Finnhub's per-share figures are in
    # the reporting currency (yuan for Alibaba). None means we don't know.
    price_currency = currency_of(symbol) if indian else _safe(info, "currency", "USD")
    market_cap_currency = price_currency if info.get("marketCap") is not None else "USD"
    financial_currency = info.get("financialCurrency")
    if financial_currency is None and fh_data:
        from app.adapters.finnhub_provider import finnhub_reporting_currency

        financial_currency = await finnhub_reporting_currency(symbol)
    eps_currency = price_currency if info.get("trailingEps") is not None else financial_currency

    # Merge: Finnhub fills gaps in yfinance
    for k, v in fh_data.items():
        if info.get(k) is None:
            info[k] = v

    # 3. The daily table fills what's left
    daily = (await basics()).get(symbol) or {}
    for key, value in (
        ("longName", daily.get("name")),
        ("trailingPE", daily.get("pe")),
        ("marketCap", daily.get("market_cap")),
        ("sector", SECTOR_MAP.get(symbol)),
    ):
        if info.get(key) is None and value is not None:
            info[key] = value

    has_data = any(info.get(k) is not None for k in ("marketCap", "trailingPE", "trailingEps", "beta", "grossMargins"))
    if not has_data:
        return {"symbol": symbol, "error": f"No fundamentals available for {symbol} right now."}

    result = {
        "symbol": symbol,
        "name": _safe(info, "longName", _safe(info, "shortName", symbol)),
        "sector": _safe(info, "sector", "—"),
        "industry": _safe(info, "industry", "—"),
        "country": _safe(info, "country", "—"),
        "exchange": _safe(info, "exchange", "—"),
        "currency": price_currency,
        "market_cap_currency": market_cap_currency,
        "eps_currency": eps_currency,
        "financial_currency": financial_currency,
        "website": _safe(info, "website"),
        "description": _safe(info, "longBusinessSummary", ""),
        # Valuation
        "market_cap": _safe(info, "marketCap"),
        "enterprise_value": _safe(info, "enterpriseValue"),
        "pe_trailing": _safe(info, "trailingPE"),
        "pe_forward": _safe(info, "forwardPE"),
        "peg_ratio": _safe(info, "pegRatio"),
        "price_to_book": _safe(info, "priceToBook"),
        "price_to_sales": _safe(info, "priceToSalesTrailing12Months"),
        "ev_to_revenue": _safe(info, "enterpriseToRevenue"),
        "ev_to_ebitda": _safe(info, "enterpriseToEbitda"),
        # Financials
        "revenue": _safe(info, "totalRevenue"),
        "revenue_per_share": _safe(info, "revenuePerShare"),
        "revenue_growth": _safe(info, "revenueGrowth"),
        "earnings_growth": _safe(info, "earningsGrowth"),
        "gross_margins": _safe(info, "grossMargins"),
        "ebitda_margins": _safe(info, "ebitdaMargins"),
        "operating_margins": _safe(info, "operatingMargins"),
        "profit_margins": _safe(info, "profitMargins"),
        # Per share
        "eps_trailing": _safe(info, "trailingEps"),
        "eps_forward": _safe(info, "forwardEps"),
        "book_value": _safe(info, "bookValue"),
        # Balance sheet
        "total_cash": _safe(info, "totalCash"),
        "total_debt": _safe(info, "totalDebt"),
        "debt_to_equity": _safe(info, "debtToEquity"),
        "current_ratio": _safe(info, "currentRatio"),
        "quick_ratio": _safe(info, "quickRatio"),
        # Dividends
        "dividend_yield": _safe(info, "dividendYield"),
        "dividend_rate": _safe(info, "dividendRate"),
        "payout_ratio": _safe(info, "payoutRatio"),
        "ex_dividend_date": str(_safe(info, "exDividendDate", "")),
        # Targets & Recommendations
        "target_high": _safe(info, "targetHighPrice"),
        "target_low": _safe(info, "targetLowPrice"),
        "target_mean": _safe(info, "targetMeanPrice"),
        "target_median": _safe(info, "targetMedianPrice"),
        "recommendation": _safe(info, "recommendationKey"),
        "num_analysts": _safe(info, "numberOfAnalystOpinions"),
        # Trading info
        "beta": _safe(info, "beta"),
        "fifty_two_week_high": _safe(info, "fiftyTwoWeekHigh"),
        "fifty_two_week_low": _safe(info, "fiftyTwoWeekLow"),
        "fifty_day_avg": _safe(info, "fiftyDayAverage"),
        "two_hundred_day_avg": _safe(info, "twoHundredDayAverage"),
        "shares_outstanding": _safe(info, "sharesOutstanding"),
        "float_shares": _safe(info, "floatShares"),
        "short_ratio": _safe(info, "shortRatio"),
        "short_percent_of_float": _safe(info, "shortPercentOfFloat"),
        "fetched_at": datetime.now(UTC).isoformat(),
    }

    try:
        await r.set(cache_key, json.dumps(result, default=str), ex=CACHE_TTL)
    except Exception:
        pass

    return result
