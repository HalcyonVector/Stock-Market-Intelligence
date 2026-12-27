"""
Walk-forward testing: choose a strategy's settings on one stretch of history,
then score them on the next stretch, which the choice never saw.

A backtest that picks the best settings and reports them on the same data is
grading its own homework. Here each fold tunes on ``train`` sessions and trades
the following ``test`` sessions; the folds are stitched into one unseen record
and compared with the default settings, with the best settings in hindsight
(not achievable, shown as the ceiling) and with buying and holding.

Growth figures are after trading costs and before tax.
"""

from __future__ import annotations

from itertools import product

import numpy as np

GRIDS: dict[str, list[dict]] = {
    "rsi_oversold": [
        {"buy_threshold": b, "sell_threshold": s, "period": 14} for b, s in product((25, 30, 35), (65, 70, 75))
    ],
    "macd_crossover": [
        {"fast": f, "slow": s, "signal": g} for f, s, g in ((12, 26, 9), (8, 17, 9), (19, 39, 9), (5, 35, 5))
    ],
    "sma_crossover": [{"short_period": a, "long_period": b} for a, b in ((20, 50), (10, 50), (10, 30), (5, 20))],
    "bollinger_bounce": [{"period": p, "std_dev": d} for p, d in product((10, 20), (1.5, 2.0, 2.5))],
}


def held(signals: np.ndarray) -> np.ndarray:
    """1 on days that end holding the stock, 0 in cash: the latest non-zero
    signal decides, starting in cash."""
    at = np.where(signals != 0, np.arange(len(signals)), -1)
    last = np.maximum.accumulate(at)
    return np.where(last >= 0, signals[np.maximum(last, 0)] == 1, False).astype(float)


def growth(closes: np.ndarray, signals: np.ndarray, buy: float, sell: float) -> np.ndarray:
    """Value of 1 unit at each close, all in or all out, trading at the close.
    Matches the backtester's simulation before tax."""
    pos = held(signals)
    step = np.ones(len(closes))
    step[1:] = np.where(pos[:-1] == 1, closes[1:] / closes[:-1], 1.0)
    change = np.diff(np.r_[0.0, pos])
    step *= np.where(change > 0, 1 / (1 + buy), np.where(change < 0, 1 - sell, 1.0))
    return np.cumprod(step)


def final(closes: np.ndarray, signals: np.ndarray, buy: float, sell: float) -> float:
    """Growth with any open position sold on the last day."""
    g = growth(closes, signals, buy, sell)[-1]
    return float(g * (1 - sell)) if held(signals)[-1] else float(g)


def walk_forward(
    closes: np.ndarray,
    highs: np.ndarray,
    lows: np.ndarray,
    strategy: str,
    defaults: dict,
    buy: float,
    sell: float,
    train: int,
    test: int,
    min_folds: int = 2,
) -> dict | None:
    """Returns None when the history is too short for ``min_folds`` folds."""
    from app.services.backtester import _generate_signals

    n = len(closes)
    starts = list(range(train, n - test + 1, test))
    if len(starts) < min_folds:
        return None
    grid = [defaults] + [p for p in GRIDS[strategy] if p != defaults]
    # Indicators only look backwards, so each setting's signals can be worked
    # out once over the whole series without leaking the future.
    sigs = [np.asarray(_generate_signals(strategy, closes, highs, lows, p)) for p in grid]

    stitched = np.zeros(n, dtype=int)
    folds = []
    for k, a in enumerate(starts):
        b = n if k == len(starts) - 1 else a + test  # the last fold takes the remainder
        score = [final(closes[a - train : a], s[a - train : a], buy, sell) for s in sigs]
        pick = int(np.argmax(score))  # ties go to the defaults, listed first
        stitched[a:b] = sigs[pick][a:b]
        folds.append(
            {
                "train": [a - train, a - 1],
                "test": [a, b - 1],
                "params": grid[pick],
                "train_pct": (score[pick] - 1) * 100,
            }
        )
    o = starts[0]
    unseen = closes[o:]
    curve = growth(unseen, stitched[o:], buy, sell)
    for f in folds:
        a, b = f["test"][0] - o, f["test"][1] - o
        f["test_pct"] = (curve[b] / (curve[a - 1] if a else 1.0) - 1) * 100
        f["hold_pct"] = (unseen[b] / unseen[max(a - 1, 0)] - 1) * 100
    results = {
        "walk_forward": final(unseen, stitched[o:], buy, sell),
        "default": final(unseen, sigs[0][o:], buy, sell),
        "hindsight": max(final(unseen, s[o:], buy, sell) for s in sigs),
        "buy_hold": float(unseen[-1] / unseen[0] / (1 + buy) * (1 - sell)),
    }
    return {
        "folds": folds,
        "from": o,
        "sessions": n - o,
        "settings_tried": len(grid),
        "results_pct": {k: (v - 1) * 100 for k, v in results.items()},
    }


def across_stocks(
    prices: dict[str, np.ndarray], costs: dict[str, tuple[float, float]], train: int = 504, test: int = 126
) -> dict | None:
    """The same test on many stocks: does tuning help in general, or was it
    luck on one chart? Uses closes only, which is all the strategies need."""
    from app.services.backtester import STRATEGIES

    rows = []
    for sid, info in STRATEGIES.items():
        res = []
        for sym, px in prices.items():
            r = walk_forward(px, px, px, sid, info["params"], *costs[sym], train, test, min_folds=4)
            if r:
                yearly = {k: ((1 + v / 100) ** (252 / r["sessions"]) - 1) * 100 for k, v in r["results_pct"].items()}
                seen = np.prod([1 + f["train_pct"] / 100 for f in r["folds"]]) ** (252 / (train * len(r["folds"])))
                res.append({**yearly, "tuned_on": (seen - 1) * 100})
        if len(res) < 20:
            continue
        med = {k: round(float(np.median([x[k] for x in res])), 1) for k in res[0]}
        pct = lambda a, b: round(float(np.mean([x[a] > x[b] for x in res]) * 100), 1)  # noqa: E731
        rows.append(
            {
                "id": sid,
                "name": info["name"],
                "stocks": len(res),
                "median_pct_a_year": med,
                "beat_hold_pct": pct("walk_forward", "buy_hold"),
                "beat_default_pct": pct("walk_forward", "default"),
            }
        )
    return {"train": train, "test": test, "strategies": rows} if rows else None
