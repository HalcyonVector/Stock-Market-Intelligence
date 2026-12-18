"""Splitting a return into market, sector and stock (no network)."""
from datetime import date, timedelta

from app.adapters.mock import _UNIVERSE
from app.adapters.sectors import SECTOR_SYMBOLS, sector_benchmark
from app.services.attribution import split

DAYS = [(date(2026, 1, 1) + timedelta(days=i)).isoformat() for i in range(101)]


def _series(daily_pct, days=DAYS):
    return {d: 100 * (1 + daily_pct / 100) ** i for i, d in enumerate(days)}


def test_the_three_parts_add_up():
    out = split(_series(0.5), _series(0.1), _series(0.2))
    assert abs(out["market_pct"] - (1.001 ** 100 - 1) * 100) < 0.01
    assert abs(out["sector_pct"] - (1.002 ** 100 - 1.001 ** 100) * 100) < 0.01
    assert abs(out["market_pct"] + out["sector_pct"] + out["stock_pct"] - out["return_pct"]) < 0.03


def test_without_a_sector_index_the_rest_goes_to_the_stock():
    out = split(_series(0.5), _series(0.1), {})
    assert out["sector_pct"] is None
    assert abs(out["market_pct"] + out["stock_pct"] - out["return_pct"]) < 0.02


def test_a_stale_index_is_not_used():
    old = _series(0.2, [(date(2025, 1, 1) + timedelta(days=i)).isoformat() for i in range(101)])
    assert split(_series(0.5), _series(0.1), old)["sector_pct"] is None


def test_short_history_is_not_split():
    assert split(_series(0.5, DAYS[:30]), _series(0.1), None) is None


def test_every_us_stock_has_a_sector_index_the_job_fetches():
    for m in ("US", "IN"):
        for s in _UNIVERSE[m]:
            b = sector_benchmark(s, m)
            assert b is None or b[0] in SECTOR_SYMBOLS
            assert b is not None or m == "IN"
    assert sector_benchmark("META", "US")[0] == "XLC"
    assert sector_benchmark("MARUTI", "IN")[0] == "^CNXAUTO"
    assert sector_benchmark("TITAN", "IN") is None
