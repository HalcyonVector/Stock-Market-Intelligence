"""Which currency a stock trades in, and how to write an amount in it."""

from __future__ import annotations

SYMBOLS = {"USD": "$", "INR": "₹"}


def currency_of(symbol: str) -> str:
    # Tracked NSE stocks have no suffix (RELIANCE), others do (IRCTC.NS).
    from app.adapters.history_store import is_indian

    return "INR" if is_indian(symbol) else "USD"


def common_currency(symbols: list[str]) -> str | None:
    """The one currency these stocks share, or None when US and Indian stocks are mixed."""
    currencies = {currency_of(s) for s in symbols}
    return currencies.pop() if len(currencies) == 1 else None


def amount(value: float | None, currency: str | None, billions: bool = False) -> str:
    """``₹2474.9``, ``CNY 45.7``; no sign when the currency is unknown, ``?`` when the value is."""
    if value is None:
        return "?"
    text = f"{value / 1e9:.1f}B" if billions else str(value)
    if not currency:
        return text
    return f"{SYMBOLS.get(currency, currency + ' ')}{text}"
