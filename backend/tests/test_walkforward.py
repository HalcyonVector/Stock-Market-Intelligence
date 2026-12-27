"""Walk-forward testing, on synthetic prices (no network)."""

import numpy as np

from app.services import walkforward as wf
from app.services.backtester import IN_COSTS, STRATEGIES, US_COSTS, Costs, _generate_signals, _simulate

NO_TAX = Costs("IN", "INR", IN_COSTS.buy, IN_COSTS.sell, False, ())


def _prices(n=400, seed=0):
    rng = np.random.default_rng(seed)
    return 100 * np.cumprod(1 + rng.normal(0.0003, 0.015, n) + 0.004 * np.sin(np.arange(n) / 9))


def test_growth_matches_the_backtester_before_tax():
    px = _prices()
    days = [f"2026-01-{i % 28 + 1:02d}" for i in range(len(px))]
    for sid, info in STRATEGIES.items():
        sig = _generate_signals(sid, px, px, px, info["params"])
        want = _simulate(px, days, sig, 10_000, NO_TAX)
        got = wf.final(px, np.asarray(sig), NO_TAX.buy, NO_TAX.sell)
        assert want["num_trades"] > 0
        assert abs(got * 10_000 - want["final_value"]) < 0.02


def test_folds_never_tune_on_the_days_they_trade():
    px = _prices()
    out = wf.walk_forward(px, px, px, "rsi_oversold", STRATEGIES["rsi_oversold"]["params"], 0, 0, 120, 30)
    for f in out["folds"]:
        assert f["train"][1] == f["test"][0] - 1
    spans = [f["test"] for f in out["folds"]]
    assert spans[0][0] == 120 and spans[-1][1] == len(px) - 1
    assert all(b[0] == a[1] + 1 for a, b in zip(spans, spans[1:]))


def test_future_prices_do_not_change_past_choices():
    px = _prices()
    changed = px.copy()
    changed[300:] *= np.linspace(1, 3, 100)
    args = ("bollinger_bounce", STRATEGIES["bollinger_bounce"]["params"], 0, 0, 120, 30)
    a = wf.walk_forward(px, px, px, *args)["folds"]
    b = wf.walk_forward(changed, changed, changed, *args)["folds"]
    for x, y in zip(a, b):
        if x["test"][0] <= 300:
            assert x["params"] == y["params"]


def test_fold_returns_multiply_up_to_the_stitched_result():
    px = _prices()
    out = wf.walk_forward(px, px, px, "macd_crossover", STRATEGIES["macd_crossover"]["params"], 0, 0, 120, 30)
    total = np.prod([1 + f["test_pct"] / 100 for f in out["folds"]])
    assert abs(total - (1 + out["results_pct"]["walk_forward"] / 100)) < 1e-9
    assert out["results_pct"]["hindsight"] >= out["results_pct"]["default"]


def test_short_history_gives_nothing():
    px = _prices(150)
    assert wf.walk_forward(px, px, px, "sma_crossover", STRATEGIES["sma_crossover"]["params"], 0, 0, 120, 30) is None


def test_tuning_does_not_beat_holding_on_random_walks():
    rng = np.random.default_rng(1)
    prices = {f"S{i}": 100 * np.cumprod(1 + rng.normal(0.0005, 0.015, 1386)) for i in range(24)}
    out = wf.across_stocks(prices, {s: (US_COSTS.buy, US_COSTS.sell) for s in prices})
    assert len(out["strategies"]) == 4
    for s in out["strategies"]:
        assert s["median_pct_a_year"]["tuned_on"] > s["median_pct_a_year"]["walk_forward"]
