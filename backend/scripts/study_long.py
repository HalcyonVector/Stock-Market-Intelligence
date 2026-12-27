"""
Long-history checks for the Market Study.

One year is one sample. These functions ask whether its findings survive:
every 1-year window over the last decade, confidence ranges on the US to
India link, the link sector by sector, and a check on extreme stocks. They
take price frames and return small JSON-ready summaries, so the decade of
daily prices stays inside the weekly job and is never stored.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

YEAR = pd.DateOffset(years=1)
BLOCK = 10  # sessions per bootstrap block: keeps short-run dependence
MIN_STOCKS = 20  # fewer names than this and a median says little
HISTORY_KEEP = 260  # weekly rows, about five years


# ------------------------------------------------------------ rolling windows
def _window(px: pd.DataFrame, start: pd.Timestamp, end: pd.Timestamp) -> tuple[pd.Series, pd.Series]:
    """1-year return and annualised volatility (both %) of every column that
    traded through the whole window."""
    w = px.loc[start:end].dropna(how="all")
    if len(w) < 200:
        return pd.Series(dtype=float), pd.Series(dtype=float)
    near = pd.Timedelta(days=14)
    w = w.loc[:, w.notna().mean() > 0.9]
    ok = [c for c in w.columns if w[c].first_valid_index() <= start + near and w[c].last_valid_index() >= end - near]
    w = w[ok].ffill().bfill()
    if w.empty:
        return pd.Series(dtype=float), pd.Series(dtype=float)
    ret = (w.iloc[-1] / w.iloc[0] - 1) * 100
    vol = w.pct_change(fill_method=None).std() * np.sqrt(252) * 100
    return ret, vol


def rolling_windows(
    close: pd.DataFrame, us: list[str], india: list[str], usdinr: pd.Series | None = None
) -> dict | None:
    """Recompute the headline statistics for a 1-year window ending each month.

    Windows overlap, so neighbours are nearly the same sample. ``yearly``
    holds the non-overlapping ones, counted back from the latest."""
    idx = close.index
    ends = sorted(set(pd.Series(idx, index=idx).groupby(idx.to_period("M")).last()))
    us = [s for s in us if s in close.columns]
    india = [s for s in india if s in close.columns]
    points = []
    for end in ends:
        start = end - YEAR
        if start < idx[0] - pd.Timedelta(days=7):
            continue
        ur, uv = _window(close[us], start, end)
        ir, iv = _window(close[india], start, end)
        if len(ur) < MIN_STOCKS or len(ir) < MIN_STOCKS:
            continue
        p = {
            "end": str(end.date()),
            "us_n": len(ur),
            "in_n": len(ir),
            "us": round(float(ur.median()), 1),
            "in": round(float(ir.median()), 1),
            "us_rose": round(float((ur > 0).mean() * 100), 1),
            "in_rose": round(float((ir > 0).mean() * 100), 1),
            "us_vol": round(float(uv.median()), 1),
            "in_vol": round(float(iv.median()), 1),
        }
        for key, col in (("spy", "SPY"), ("nifty", "^NSEI")):
            if col in close.columns:
                r, _ = _window(close[[col]], start, end)
                p[key] = round(float(r.iloc[0]), 1) if len(r) else None
        if usdinr is not None:
            fx = usdinr.dropna()
            a, b = fx.asof(max(start, fx.index[0])), fx.asof(end)
            if a > 0 and b > 0:
                p["in_usd"] = round(((1 + p["in"] / 100) * a / b - 1) * 100, 1)
        points.append(p)
    if len(points) < 13:
        return None

    def share(a: str, b: str) -> float | None:
        both = [p for p in points if p.get(a) is not None and p.get(b) is not None]
        return round(sum(p[a] > p[b] for p in both) / len(both) * 100, 1) if both else None

    gaps = [p["us"] - p["in"] for p in points]
    return {
        "points": points,
        "windows": len(points),
        "us_ahead_pct": share("us", "in"),
        "us_ahead_usd_pct": share("us", "in_usd"),
        "us_index_ahead_pct": share("spy", "nifty"),
        "us_more_volatile_pct": share("us_vol", "in_vol"),
        "widest_us_lead": max(zip(gaps, (p["end"] for p in points)))[1],
        "widest_india_lead": min(zip(gaps, (p["end"] for p in points)))[1],
        "yearly": [p["end"] for p in points[::-1][::12]][::-1],
    }


# ------------------------------------------------- is the US -> India link real?
def boot_corr(x: np.ndarray, y: np.ndarray, reps: int = 2000, seed: int = 7) -> dict:
    """Correlation with a 95% range from a moving-block bootstrap (blocks of
    consecutive sessions, because calm and wild days cluster)."""
    n = len(x)
    rng = np.random.default_rng(seed)
    starts = rng.integers(0, n - BLOCK + 1, size=(reps, -(-n // BLOCK)))
    take = (starts[:, :, None] + np.arange(BLOCK)).reshape(reps, -1)[:, :n]
    a, b = x[take], y[take]
    a = a - a.mean(axis=1, keepdims=True)
    b = b - b.mean(axis=1, keepdims=True)
    r = (a * b).sum(axis=1) / np.sqrt((a * a).sum(axis=1) * (b * b).sum(axis=1))
    lo, hi = np.nanpercentile(r, [2.5, 97.5])
    return {
        "corr": round(float(np.corrcoef(x, y)[0, 1]), 2),
        "lo": round(float(lo), 2),
        "hi": round(float(hi), 2),
        "sessions": n,
    }


def next_session(us_ret: pd.Series, in_ret: pd.Series) -> pd.DataFrame:
    """Each US session's return beside India's next session's return."""
    us_ret, in_ret = us_ret.dropna(), in_ret.dropna()
    pos = in_ret.index.searchsorted(us_ret.index, side="right")
    keep = pos < len(in_ret)
    return pd.DataFrame({"us": us_ret.values[keep], "india": in_ret.values[pos[keep]]}, index=us_ret.index[keep])


def _ret(s: pd.Series) -> pd.Series:
    return s.dropna().pct_change().dropna() * 100


def link_tests(close: pd.DataFrame, india: list[str], sector_of: dict[str, str]) -> dict | None:
    """Confidence ranges for the S&P 500 to next-session Nifty correlation:
    the past year, all years, month by month, without its strongest quarter,
    and by Indian sector."""
    if "SPY" not in close.columns or "^NSEI" not in close.columns:
        return None
    spy = _ret(close["SPY"])
    pairs = next_session(spy, _ret(close["^NSEI"]))
    if len(pairs) < 250:
        return None
    cut = pairs.index[-1] - YEAR
    year = pairs[pairs.index > cut]
    test = lambda df, reps=2000: boot_corr(df["us"].values, df["india"].values, reps)  # noqa: E731

    rolling = []
    ends = pd.Series(pairs.index, index=pairs.index).groupby(pairs.index.to_period("M")).last()
    for end in ends:
        w = pairs[(pairs.index > end - YEAR) & (pairs.index <= end)]
        if end - YEAR >= pairs.index[0] - pd.Timedelta(days=7) and len(w) >= 200:
            rolling.append({"end": str(end.date()), **test(w, 500)})

    quarters = {q: g for q, g in year.groupby(year.index.to_period("Q")) if len(g) >= 30}
    without = None
    if len(quarters) > 1:
        best = max(quarters, key=lambda q: quarters[q]["us"].corr(quarters[q]["india"]))
        without = {"quarter": str(best), **test(year[year.index.to_period("Q") != best])}

    sectors = []
    groups: dict[str, list[str]] = {}
    for s in india:
        if s in close.columns:
            groups.setdefault(sector_of.get(s, "Other"), []).append(s)
    for name, syms in groups.items():
        if len(syms) < 3:
            continue
        # Each stock on its own trading days, then the equal-weighted average.
        basket = pd.DataFrame({s: _ret(close[s]) for s in syms}).mean(axis=1)
        p = next_session(spy, basket)
        py = p[p.index > cut]
        if len(py) >= 100:
            sectors.append({"sector": name, "stocks": len(syms), "year": test(py), "all": test(p)})
    sectors.sort(key=lambda s: -s["all"]["corr"])
    return {
        "from": str(pairs.index[0].date()),
        "year": test(year),
        "all": test(pairs),
        "without_strongest_quarter": without,
        "rolling": rolling,
        "rolling_above_zero_pct": round(sum(r["lo"] > 0 for r in rolling) / len(rolling) * 100, 1) if rolling else None,
        "sectors": sectors,
    }


# ------------------------------------------------------------------ outliers
def outliers(close: pd.DataFrame, symbols: list[str]) -> list[dict]:
    """Stocks extreme enough to doubt the data: a 1-year return above +200%,
    volatility above 100%, or a one-day move of 35% or more.

    A bad price usually shows as a jump that reverses within days. A jump that
    holds is either news or a missed split, so it deserves a look by hand.
    ``check`` says which pattern the prices follow."""
    out = []
    for s in symbols:
        if s not in close.columns:
            continue
        px = close[s].dropna()
        if len(px) < 30:
            continue
        r = px.pct_change().dropna()
        total, vol = px.iloc[-1] / px.iloc[0] - 1, r.std() * np.sqrt(252)
        day = r.abs().idxmax()
        big = float(r[day])
        if not (total > 2 or vol > 1 or abs(big) >= 0.35):
            continue
        i = px.index.get_loc(day)
        after = px.iloc[min(i + 5, len(px) - 1)]
        # Share of the jump given back within five sessions.
        undone = 1 - (after / px.iloc[i - 1] - 1) / big
        if abs(big) >= 0.35 and undone > 0.8 and i + 5 < len(px):
            check = "jump reversed within days"
        elif abs(big) >= 0.35:
            check = "one-day jump that held"
        else:
            check = "built over many days"
        out.append(
            {
                "symbol": s,
                "return_pct": round(float(total * 100), 1),
                "volatility_pct": round(float(vol * 100), 1),
                "biggest_day_pct": round(big * 100, 1),
                "biggest_day": str(day.date()),
                "first": round(float(px.iloc[0]), 2),
                "last": round(float(px.iloc[-1]), 2),
                "days_over_10pct": int((r.abs() >= 0.10).sum()),
                "check": check,
            }
        )
    return sorted(out, key=lambda o: -abs(o["return_pct"]))


# ------------------------------------------------------- paths and history
def weekly_paths(close: pd.DataFrame, symbols: list[str]) -> dict:
    """Each stock's return since the window opened, at every week's end (whole
    %), for the opening chart."""
    cols = [s for s in symbols if s in close.columns]
    px = close[cols].ffill().bfill()
    weekly = px.groupby(px.index.to_period("W")).last()
    last_day = pd.Series(px.index, index=px.index).groupby(px.index.to_period("W")).last()
    pct = (weekly / px.iloc[0] - 1) * 100
    return {
        "dates": [str(px.index[0].date())] + [str(d.date()) for d in last_day],
        "paths": {s: [0] + [int(round(v)) for v in pct[s]] for s in cols},
    }


def history_row(report: dict) -> dict:
    pick = ("stocks", "median_return_pct", "share_rose_pct", "median_volatility_pct", "median_max_drawdown_pct")
    return {
        "end": report["window"][1],
        **{m: {k: report[m][k] for k in pick} for m in ("US", "IN")},
        "link": (report.get("lag_study") or {}).get("next_day_corr"),
    }


def append_history(previous: dict | None, report: dict) -> list[dict]:
    """The earlier weekly rows plus this run's. A rerun for the same end date
    replaces its row. Reports from before history was kept count as one row."""
    rows = list((previous or {}).get("history") or [])
    if previous and not rows and previous.get("window"):
        rows = [history_row(previous)]
    new = history_row(report)
    rows = [r for r in rows if r["end"] != new["end"]] + [new]
    return sorted(rows, key=lambda r: r["end"])[-HISTORY_KEEP:]
