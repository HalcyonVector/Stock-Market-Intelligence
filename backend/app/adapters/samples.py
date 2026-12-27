"""Sample (mock) quotes are the last resort when every real source fails. A
single stock's page labels them as sample data; market-wide scans have no room
for a label, so they leave those stocks out."""

from __future__ import annotations

from app.core.config import settings


def is_sample(q) -> bool:
    """True for a made-up quote in live mode (in mock mode everything is)."""
    return settings.DATA_MODE == "live" and getattr(q, "source", "live") == "mock"


def require_real(q):
    if is_sample(q):
        raise ValueError(f"only sample data for {q.symbol}")
    return q
