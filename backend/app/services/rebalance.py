"""
Portfolio rebalancing: compare what is owned with the target mix and suggest trades.

The current mix comes from the shares the user owns, plus any cash waiting to be
invested. Prices are real quotes only: one missing price makes every weight
wrong, so the analysis stops and says which stock it is instead of guessing.
"""

from __future__ import annotations

import asyncio

from app.adapters.registry import providers
from app.services.currency import common_currency, currency_of
from app.services.fundamentals import usd_inr_rate
from app.services.paper import is_sample

DRIFT_LIMIT_PCT = 5  # further than this from a target counts as needing a rebalance
SMALLEST_TRADE = 10  # in the portfolio's currency


async def _real_price(symbol: str) -> float | None:
    try:
        quote = await providers.market.quote(symbol)
    except Exception:  # noqa: BLE001 -- reported to the user as a missing price
        return None
    if is_sample(quote) or not quote.price or quote.price <= 0:
        return None
    return quote.price


def _converter(base: str, rate: float | None):
    """Function turning a price in a stock's own currency into the base currency."""

    def convert(price: float, currency: str) -> float:
        if currency == base:
            return price
        return price * rate if base == "INR" else price / rate

    return convert


async def analyze_drift(
    symbols: list[str],
    target_weights: dict[str, float],
    holdings: dict[str, float] | None = None,
    cash: float = 0,
    currency: str | None = None,
) -> dict:
    """Drift of each stock from its target weight, and the trades that close it.

    ``currency`` is what ``cash`` and the totals are in. By default it is the
    stocks' own currency, or rupees when US and Indian stocks are mixed.
    """
    holdings = holdings or {}
    base = currency or common_currency(symbols) or "INR"

    total_target = sum(target_weights.get(s, 0) for s in symbols)
    if total_target <= 0:
        return {"error": "Set a target weight for at least one stock."}

    found = await asyncio.gather(*(_real_price(s) for s in symbols))
    prices = dict(zip(symbols, found, strict=True))
    missing = [s for s in symbols if prices[s] is None]
    if missing:
        return {"error": f"No real price for {', '.join(missing)} right now, so no trades are suggested."}

    rate = None
    if any(currency_of(s) != base for s in symbols):
        rate = await usd_inr_rate()
        if rate is None:
            return {"error": "No dollar to rupee rate right now, so US and Indian stocks can't be compared."}
    convert = _converter(base, rate)

    base_prices = {s: convert(prices[s], currency_of(s)) for s in symbols}
    values = {s: holdings.get(s, 0) * base_prices[s] for s in symbols}
    total = sum(values.values()) + cash
    if total <= 0:
        return {"error": "Enter the shares you own, or some cash to invest."}

    assets = []
    for sym in symbols:
        target = target_weights.get(sym, 0) / total_target
        current = values[sym] / total
        trade_value = target * total - values[sym]
        assets.append(
            {
                "symbol": sym,
                "price": prices[sym],
                "currency": currency_of(sym),
                "shares": holdings.get(sym, 0),
                "target_weight": round(target * 100, 2),
                "current_weight": round(current * 100, 2),
                "drift_pct": round((current - target) * 100, 2),
                "target_value": round(target * total, 2),
                "current_value": round(values[sym], 2),
                "trade_value": round(trade_value, 2),
                "trade_shares": round(trade_value / base_prices[sym], 2),
                "action": "BUY"
                if trade_value > SMALLEST_TRADE
                else "SELL"
                if trade_value < -SMALLEST_TRADE
                else "HOLD",
            }
        )

    trades = [
        {
            "symbol": a["symbol"],
            "action": a["action"],
            "shares": abs(a["trade_shares"]),
            "value": abs(a["trade_value"]),
        }
        for a in assets
        if a["action"] != "HOLD"
    ]
    volume = sum(t["value"] for t in trades)
    max_drift = max(abs(a["drift_pct"]) for a in assets)

    return {
        "portfolio_value": round(total, 2),
        "currency": base,
        "usd_inr": rate,
        "assets": sorted(assets, key=lambda a: abs(a["drift_pct"]), reverse=True),
        "trades": sorted(trades, key=lambda t: t["value"], reverse=True),
        "summary": {
            "max_drift_pct": max_drift,
            "total_trade_volume": round(volume, 2),
            "turnover_pct": round(volume / total * 100, 2),
            "num_trades": len(trades),
            "needs_rebalance": max_drift > DRIFT_LIMIT_PCT,
        },
    }
