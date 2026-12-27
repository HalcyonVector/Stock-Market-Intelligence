"""The analysis must not waste CPU or block the server: it runs on a fraction of a core."""

import asyncio
import json
import time

import numpy as np
from app.services import portfolio as pf
from app.services import portfolio_optimizer as opt
from scipy.optimize import approx_fprime

COV = np.array([[4.0, 1.0, 0.5, 0.2], [1.0, 3.0, 0.4, 0.1], [0.5, 0.4, 2.0, 0.3], [0.2, 0.1, 0.3, 1.0]]) * 1e-4
MEAN = np.array([-1.0, 0.5, 1.0, 2.0]) * 1e-3
WEIGHTS = np.array([0.1, 0.2, 0.3, 0.4])


def test_gradients_match_numerical_ones():
    vol = approx_fprime(WEIGHTS, opt._portfolio_vol, 1e-7, COV)
    sharpe = approx_fprime(WEIGHTS, opt._neg_sharpe, 1e-7, MEAN, COV)
    np.testing.assert_allclose(opt._vol_gradient(WEIGHTS, COV), vol, atol=1e-5)
    np.testing.assert_allclose(opt._neg_sharpe_gradient(WEIGHTS, MEAN, COV), sharpe, atol=1e-4)


def test_return_range_respects_the_weight_cap():
    lowest, highest = opt._return_range(MEAN)
    np.testing.assert_allclose(highest, (0.4 * 2.0 + 0.4 * 1.0 + 0.2 * 0.5) * 1e-3 * 252, atol=1e-12)
    np.testing.assert_allclose(lowest, (0.4 * -1.0 + 0.4 * 0.5 + 0.2 * 1.0) * 1e-3 * 252, atol=1e-12)


def test_unreachable_return_never_starts_the_solver(monkeypatch):
    _, highest = opt._return_range(MEAN)
    reached = opt._optimize("target_return", MEAN, COV, target_return=highest * 0.9)
    np.testing.assert_allclose(reached @ MEAN * 252, highest * 0.9, rtol=1e-6)

    def fail(*args, **kwargs):
        raise AssertionError("solver called")

    monkeypatch.setattr(opt.optimize, "minimize", fail)
    np.testing.assert_allclose(opt._optimize("target_return", MEAN, COV, target_return=highest * 1.1), 0.25)


def test_frontier_ends_at_the_highest_reachable_return():
    for mean in (MEAN, -np.abs(MEAN)):  # rising and falling markets
        curve = opt._trace_efficient_frontier(mean, COV, n_points=40)
        returns = np.array(curve["returns"])
        assert len(returns) >= 38
        assert np.all(np.diff(returns) > 0)  # never jumps back
        assert returns[-1] <= opt._return_range(mean)[1] + 1e-6


class _MemoryRedis:
    def __init__(self):
        self.data = {}

    async def get(self, key):
        return self.data.get(key)

    async def set(self, key, value, ex=None):
        self.data[key] = value


def test_visitors_share_one_run_and_the_server_keeps_answering(monkeypatch):
    runs = []

    async def returns(symbols, lookback):
        return symbols, np.zeros((60, 3))

    def slow_compute(symbols, matrix):
        runs.append(symbols)
        time.sleep(0.3)
        return {"symbols": symbols}

    redis = _MemoryRedis()
    monkeypatch.setattr(pf, "get_redis", lambda: redis)
    monkeypatch.setattr(pf, "_get_returns", returns)
    monkeypatch.setattr(pf, "_compute", slow_compute)

    async def scenario():
        work = asyncio.gather(*(pf.analyze(["A", "B", "C"]) for _ in range(3)))
        ticks = 0
        while not work.done():
            await asyncio.sleep(0.01)
            ticks += 1
        return ticks, await work

    monkeypatch.setattr("app.services.attribution.attribute", _no_attribution)
    ticks, results = asyncio.run(scenario())
    assert len(runs) == 1
    assert ticks >= 5  # a blocked server would manage one
    assert all(json.dumps(r) == json.dumps(results[0]) for r in results)


async def _no_attribution(symbols):
    return None
