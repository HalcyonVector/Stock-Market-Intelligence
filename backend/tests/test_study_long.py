"""Long-history study checks, on synthetic prices (no network)."""

import numpy as np
import pandas as pd

from scripts import study_long as sl


def _prices(years=4, us=25, india=25, us_drift=0.0008, in_drift=0.0002, seed=1):
    rng = np.random.default_rng(seed)
    idx = pd.bdate_range("2021-01-04", periods=252 * years)
    cols = {}
    for i in range(us):
        cols[f"U{i}"] = 100 * np.cumprod(1 + rng.normal(us_drift, 0.01, len(idx)))
    for i in range(india):
        cols[f"I{i}"] = 100 * np.cumprod(1 + rng.normal(in_drift, 0.005, len(idx)))
    return pd.DataFrame(cols, index=idx), [f"U{i}" for i in range(us)], [f"I{i}" for i in range(india)]


def test_rolling_windows_recover_the_stronger_and_the_wilder_market():
    close, us, india = _prices()
    out = sl.rolling_windows(close, us, india)
    assert out["windows"] == len(out["points"]) > 30
    assert out["us_ahead_pct"] > 80 and out["us_more_volatile_pct"] == 100
    ends = pd.to_datetime(out["yearly"])
    assert ends[-1] == close.index[-1] and all(np.diff(ends).astype("timedelta64[D]").astype(int) > 330)


def test_rolling_windows_skip_stocks_not_listed_for_the_whole_window():
    close, us, india = _prices()
    close.loc[close.index[:600], us[0]] = np.nan
    pts = sl.rolling_windows(close, us, india)["points"]
    assert pts[0]["us_n"] == len(us) - 1 and pts[-1]["us_n"] == len(us)


def test_rupee_weakness_lowers_the_dollar_return():
    close, us, india = _prices()
    fx = pd.Series(np.linspace(70, 90, len(close)), index=close.index)
    out = sl.rolling_windows(close, us, india, fx)
    assert all(p["in_usd"] < p["in"] for p in out["points"])


def test_bootstrap_range_covers_the_estimate_and_excludes_zero_only_for_a_real_link():
    rng = np.random.default_rng(3)
    x = rng.normal(size=500)
    real = sl.boot_corr(x, 0.5 * x + rng.normal(size=500))
    none = sl.boot_corr(x, rng.normal(size=500))
    assert 0 < real["lo"] < real["corr"] < real["hi"]
    assert none["lo"] < 0 < none["hi"]


def test_link_tests_use_the_next_session_and_split_by_sector():
    rng = np.random.default_rng(5)
    idx = pd.bdate_range("2022-01-03", periods=800)
    spy = rng.normal(0, 1, 800)
    follow = np.r_[0, spy[:-1]]  # India's day t follows the US day t-1
    price = lambda r: 100 * np.cumprod(1 + r / 100)  # noqa: E731
    close = pd.DataFrame({"SPY": price(spy), "^NSEI": price(0.4 * follow + rng.normal(0, 1, 800))}, index=idx)
    for i in range(3):
        close[f"T{i}"] = price(0.6 * follow + rng.normal(0, 1, 800))
        close[f"B{i}"] = price(rng.normal(0, 1, 800))
    sectors = {f"T{i}": "Tech" for i in range(3)} | {f"B{i}": "Banks" for i in range(3)}
    out = sl.link_tests(close, list(sectors), sectors)
    assert out["all"]["lo"] > 0.2 and out["rolling"]
    assert [s["sector"] for s in out["sectors"]] == ["Tech", "Banks"]
    assert out["sectors"][1]["all"]["lo"] < 0 < out["sectors"][1]["all"]["hi"]


def test_outliers_tell_a_bad_price_from_a_long_climb():
    idx = pd.bdate_range("2025-01-06", periods=250)
    climb = pd.Series(100 * 1.008 ** np.arange(250), index=idx)
    spike = pd.Series(100.0, index=idx)
    spike.iloc[100] = 180.0
    step = pd.Series(np.where(np.arange(250) < 120, 100.0, 400.0), index=idx)
    calm = pd.Series(100 + np.arange(250) * 0.01, index=idx)
    rows = {
        o["symbol"]: o["check"]
        for o in sl.outliers(
            pd.DataFrame({"CLIMB": climb, "SPIKE": spike, "STEP": step, "CALM": calm}),
            ["CLIMB", "SPIKE", "STEP", "CALM"],
        )
    }
    assert rows == {
        "CLIMB": "built over many days",
        "SPIKE": "jump reversed within days",
        "STEP": "one-day jump that held",
    }


def test_weekly_paths_start_at_zero_and_end_at_the_return():
    close, us, _ = _prices(years=1)
    out = sl.weekly_paths(close, us)
    p = out["paths"]["U0"]
    assert p[0] == 0 and len(p) == len(out["dates"])
    assert p[-1] == round((close["U0"].iloc[-1] / close["U0"].iloc[0] - 1) * 100)


def test_history_keeps_old_weeks_and_replaces_a_rerun():
    def rep(end, v):
        m = {
            "stocks": 1,
            "median_return_pct": v,
            "share_rose_pct": 1,
            "median_volatility_pct": 1,
            "median_max_drawdown_pct": -1,
        }
        return {"window": ["2025-01-01", end, 250], "US": m, "IN": m, "lag_study": {"next_day_corr": 0.2}}

    first = sl.append_history(rep("2026-12-11", 5), rep("2026-12-18", 6))
    assert [r["end"] for r in first] == ["2026-12-11", "2026-12-18"]
    again = sl.append_history({"history": first}, rep("2026-12-18", 7))
    assert len(again) == 2 and again[-1]["US"]["median_return_pct"] == 7
