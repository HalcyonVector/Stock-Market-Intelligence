"""
Portfolio optimization engine.

Production-grade implementation:
- Mean-variance optimization via scipy constrained optimizer
- Multiple allocation strategies: max-Sharpe, min-variance, risk parity, HRP
- 15,000-point Monte Carlo frontier + optimizer-traced efficient frontier curve
- Advanced risk metrics: CVaR, Sortino, Max Drawdown, Calmar, Beta, Treynor
- Correlated multi-asset GBM with fat-tail adjustment (2,000 paths)
- Historical stress testing (GFC 2008, COVID 2020, Rate Hike 2022)
- Rolling backtest with drawdown analysis
"""

from __future__ import annotations

import asyncio
import json
from datetime import UTC, datetime
from typing import Any

import numpy as np
from scipy import optimize

from app.adapters.registry import providers
from app.core.redis import get_redis
from app.services.currency import common_currency
from app.services.portfolio_metrics import (
    RISK_FREE_RATE,
    _calmar,
    _compute_risk_metrics,
    _cvar,
    _max_drawdown,
    _portfolio_return,
    _portfolio_vol,
    _sortino,
)
from app.services.portfolio_optimizer import (
    _hierarchical_risk_parity,
    _monte_carlo_cloud,
    _optimize,
    _trace_efficient_frontier,
)
from app.services.portfolio_simulation import _backtest, _monte_carlo_simulation, _stress_test

__all__ = [
    "DEFAULT_SYMBOLS",
    "PORTFOLIO_CACHE_TTL",
    "RISK_PROFILES",
    "_calmar",
    "_compute_risk_metrics",
    "_cvar",
    "_hierarchical_risk_parity",
    "_max_drawdown",
    "_monte_carlo_cloud",
    "_optimize",
    "_portfolio_return",
    "_portfolio_vol",
    "_sortino",
    "_trace_efficient_frontier",
    "analyze",
]

PORTFOLIO_CACHE_TTL = 600

DEFAULT_SYMBOLS = [
    "AAPL",
    "MSFT",
    "GOOGL",
    "AMZN",
    "NVDA",
    "META",
    "TSLA",
    "JPM",
    "V",
    "JNJ",
    "WMT",
    "PG",
    "XOM",
    "UNH",
    "HD",
]

# ── Risk profiles with more granularity ──────────────────────────────────────

RISK_PROFILES = {
    "ultra_aggressive": {"lambda": 0.25, "label": "Ultra Aggressive", "color": "#ff1744", "target_vol": 0.35},
    "aggressive": {"lambda": 0.75, "label": "Aggressive", "color": "#ff3b5c", "target_vol": 0.25},
    "growth": {"lambda": 1.5, "label": "Growth", "color": "#ff7849", "target_vol": 0.20},
    "balanced": {"lambda": 3.0, "label": "Balanced", "color": "#fbbf24", "target_vol": 0.15},
    "moderate": {"lambda": 5.0, "label": "Moderate", "color": "#6ee7b7", "target_vol": 0.12},
    "conservative": {"lambda": 8.0, "label": "Conservative", "color": "#34d399", "target_vol": 0.08},
    "ultra_safe": {"lambda": 15.0, "label": "Ultra Safe", "color": "#2dd4bf", "target_vol": 0.05},
}


# ── Data fetching ────────────────────────────────────────────────────────────


async def _get_returns(symbols: list[str], lookback: int = 252) -> tuple[list[str], np.ndarray]:
    """Fetch candles and compute daily log returns."""
    all_returns: dict[str, np.ndarray] = {}
    for sym in symbols:
        try:
            candles = await providers.market.candles(sym, "1d", lookback)
            if len(candles) < 60:
                continue
            prices = np.array([c.close for c in candles])
            log_ret = np.diff(np.log(prices))
            all_returns[sym] = log_ret
        except Exception:
            continue

    if len(all_returns) < 3:
        return [], np.array([])

    min_len = min(len(r) for r in all_returns.values())
    valid_syms = list(all_returns.keys())
    matrix = np.column_stack([all_returns[s][-min_len:] for s in valid_syms])
    return valid_syms, matrix


# ── Main analysis function ───────────────────────────────────────────────────


# One analysis at a time: the server has a fraction of a CPU, and a second visitor
# asking for the same stocks should find the first one's result, not repeat the work.
_analysis_lock = asyncio.Lock()


async def _cached(key: str) -> dict | None:
    try:
        hit = await get_redis().get(key)
        return json.loads(hit) if hit else None
    except Exception:  # noqa: BLE001 -- without the cache it is simply computed again
        return None


async def analyze(symbols: list[str] | None = None) -> dict:
    """Full portfolio analysis suite."""
    syms = symbols or DEFAULT_SYMBOLS
    cache_key = f"portfolio:v4:{','.join(sorted(syms))}"
    if hit := await _cached(cache_key):
        return hit
    async with _analysis_lock:
        return await _cached(cache_key) or await _analyze(syms, cache_key)


async def _analyze(syms: list[str], cache_key: str) -> dict:
    valid_syms, returns_matrix = await _get_returns(syms, lookback=252)
    if len(valid_syms) < 3:
        return {"error": "Insufficient data — need at least 3 assets with 60+ days of history", "symbols": syms}

    # In a thread, so the server keeps answering other requests while this runs.
    result = await asyncio.to_thread(_compute, valid_syms, returns_matrix)

    from app.services.attribution import attribute

    try:
        attribution = await attribute(valid_syms)
    except Exception:  # noqa: BLE001 -- optional section
        attribution = None
    result["attribution"] = attribution

    try:
        await get_redis().set(cache_key, json.dumps(result, default=str), ex=PORTFOLIO_CACHE_TTL)
    except Exception:
        pass

    return result


def _compute(valid_syms: list[str], returns_matrix: np.ndarray) -> dict[str, Any]:
    """Every number in the analysis that only needs the daily returns."""
    mean_ret = returns_matrix.mean(axis=0)
    cov_mat = np.cov(returns_matrix, rowvar=False)
    corr_mat = np.corrcoef(returns_matrix, rowvar=False)

    # ── Optimized portfolios ──
    max_sharpe_w = _optimize("max_sharpe", mean_ret, cov_mat)
    min_var_w = _optimize("min_variance", mean_ret, cov_mat)
    risk_parity_w = _optimize("risk_parity", mean_ret, cov_mat)
    hrp_w = _hierarchical_risk_parity(cov_mat, len(valid_syms))
    equal_w = np.ones(len(valid_syms)) / len(valid_syms)

    def _portfolio_summary(name: str, w: np.ndarray, color: str) -> dict:
        port_ret = returns_matrix @ w
        metrics = _compute_risk_metrics(port_ret)
        holdings = [{"symbol": valid_syms[i], "weight": round(float(w[i]), 4)} for i in np.argsort(-w) if w[i] > 0.005]
        return {"name": name, "color": color, "weights": w.tolist(), "holdings": holdings, **metrics}

    strategies = {
        "max_sharpe": _portfolio_summary("Max Sharpe", max_sharpe_w, "#ff3b5c"),
        "min_variance": _portfolio_summary("Min Variance", min_var_w, "#34d399"),
        "risk_parity": _portfolio_summary("Risk Parity", risk_parity_w, "#fbbf24"),
        "hrp": _portfolio_summary("Hierarchical RP", hrp_w, "#6ee7b7"),
        "equal_weight": _portfolio_summary("Equal Weight", equal_w, "#8b5cf6"),
    }

    # ── Risk profiles (utility-based) ──
    profiles = {}
    for key, profile in RISK_PROFILES.items():
        try:
            # Utility: max w'μ - (λ/2)w'Σw
            def _neg_utility(w, mr=mean_ret, cv=cov_mat, lam=profile["lambda"]):
                return -(np.dot(w, mr * 252) - (lam / 2) * np.dot(w, (cv * 252) @ w))

            n = len(mean_ret)
            result = optimize.minimize(
                _neg_utility,
                np.ones(n) / n,
                method="SLSQP",
                bounds=[(0.0, 0.4)] * n,
                constraints=[{"type": "eq", "fun": lambda w: np.sum(w) - 1.0}],
                options={"maxiter": 1000, "ftol": 1e-12},
            )
            w = result.x if result.success else np.ones(n) / n
        except Exception:
            w = np.ones(len(mean_ret)) / len(mean_ret)

        port_ret = returns_matrix @ w
        metrics = _compute_risk_metrics(port_ret)
        holdings = [{"symbol": valid_syms[i], "weight": round(float(w[i]), 4)} for i in np.argsort(-w) if w[i] > 0.005][
            :10
        ]

        profiles[key] = {
            "label": profile["label"],
            "color": profile["color"],
            "lambda": profile["lambda"],
            "target_vol": profile["target_vol"],
            "weights": w.tolist(),
            "holdings": holdings,
            **metrics,
        }

    # ── Efficient frontier (optimizer-traced + Monte Carlo cloud) ──
    frontier_curve = _trace_efficient_frontier(mean_ret, cov_mat, n_points=80)
    mc_cloud = _monte_carlo_cloud(mean_ret, cov_mat, n_portfolios=15000)

    # ── Monte Carlo growth simulation (balanced profile) ──
    balanced_w = np.array(profiles["balanced"]["weights"])
    mc_sim = _monte_carlo_simulation(balanced_w, returns_matrix, n_sims=2000)
    mc_sim["currency"] = common_currency(valid_syms)

    # ── Stress testing (max sharpe portfolio) ──
    stress = _stress_test(max_sharpe_w, mean_ret, cov_mat, returns_matrix)

    # ── Backtesting ──
    backtests = {}
    for name, strat in strategies.items():
        w = np.array(strat["weights"])
        backtests[name] = _backtest(w, returns_matrix)

    # ── Correlation matrix ──
    correlation = {
        "symbols": valid_syms,
        "matrix": np.round(corr_mat, 3).tolist(),
    }

    # ── Individual asset metrics ──
    assets = []
    for i, sym in enumerate(valid_syms):
        asset_metrics = _compute_risk_metrics(returns_matrix[:, i])
        assets.append({"symbol": sym, **asset_metrics})

    return {
        "symbols": valid_syms,
        "n_assets": len(valid_syms),
        "data_days": returns_matrix.shape[0],
        "risk_free_rate": RISK_FREE_RATE,
        "strategies": strategies,
        "profiles": profiles,
        "frontier": {
            "curve": frontier_curve,
            "cloud": {
                "returns": mc_cloud["returns"][::3],  # downsample for transfer
                "risks": mc_cloud["risks"][::3],
                "sharpes": mc_cloud["sharpes"][::3],
            },
        },
        "monte_carlo": mc_sim,
        "stress_tests": stress,
        "backtests": backtests,
        "correlation": correlation,
        "assets": assets,
        "generated_at": datetime.now(UTC).isoformat(),
    }
