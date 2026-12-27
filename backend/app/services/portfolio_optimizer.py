"""Weights: optimisation, risk parity and the efficient frontier."""

from __future__ import annotations

import numpy as np
from scipy import optimize

from app.services.portfolio_metrics import (
    RISK_FREE_RATE,
    _neg_sharpe,
    _portfolio_return,
    _portfolio_vol,
    _portfolio_vol_only,
)

# ── Optimization strategies ──────────────────────────────────────────────────


MAX_WEIGHT = 0.4  # per asset


def _vol_gradient(w: np.ndarray, cov: np.ndarray) -> np.ndarray:
    return (cov * 252) @ w / max(_portfolio_vol(w, cov), 1e-12)


def _neg_sharpe_gradient(w: np.ndarray, mean_ret: np.ndarray, cov: np.ndarray) -> np.ndarray:
    vol = max(_portfolio_vol(w, cov), 1e-12)
    excess = _portfolio_return(w, mean_ret) - RISK_FREE_RATE
    return (excess * _vol_gradient(w, cov) / vol - mean_ret * 252) / vol


def _return_range(mean_ret: np.ndarray) -> tuple[float, float]:
    """Lowest and highest yearly return any allowed mix can reach."""
    n = len(mean_ret)
    # Fill the best (or worst) assets up to the cap until the weights add up to 1.
    filled = np.clip(1.0 - MAX_WEIGHT * np.arange(n), 0.0, MAX_WEIGHT)
    ascending = np.sort(mean_ret) * 252
    return float(filled @ ascending), float(filled @ ascending[::-1])


def _optimize(
    objective: str,
    mean_ret: np.ndarray,
    cov: np.ndarray,
    target_return: float | None = None,
) -> np.ndarray:
    """Constrained optimization using scipy SLSQP."""
    n = len(mean_ret)
    w0 = np.ones(n) / n
    bounds = [(0.0, MAX_WEIGHT)] * n
    constraints = [{"type": "eq", "fun": lambda w: np.sum(w) - 1.0, "jac": lambda w: np.ones(n)}]

    if objective == "max_sharpe":
        result = optimize.minimize(
            _neg_sharpe,
            w0,
            args=(mean_ret, cov),
            jac=_neg_sharpe_gradient,
            method="SLSQP",
            bounds=bounds,
            constraints=constraints,
            options={"maxiter": 1000, "ftol": 1e-12},
        )
    elif objective == "min_variance":
        result = optimize.minimize(
            _portfolio_vol_only,
            w0,
            args=(cov,),
            jac=_vol_gradient,
            method="SLSQP",
            bounds=bounds,
            constraints=constraints,
            options={"maxiter": 1000, "ftol": 1e-12},
        )
    elif objective == "target_return" and target_return is not None:
        lowest, highest = _return_range(mean_ret)
        if not lowest - 1e-9 <= target_return <= highest + 1e-9:
            return w0  # no mix gets there: the solver would try 1,000 times and give up
        constraints.append(
            {
                "type": "eq",
                "fun": lambda w: _portfolio_return(w, mean_ret) - target_return,
                "jac": lambda w: mean_ret * 252,
            }
        )
        result = optimize.minimize(
            _portfolio_vol_only,
            w0,
            args=(cov,),
            jac=_vol_gradient,
            method="SLSQP",
            bounds=bounds,
            constraints=constraints,
            options={"maxiter": 1000, "ftol": 1e-12},
        )
    elif objective == "risk_parity":

        def _risk_parity_obj(w):
            port_vol = _portfolio_vol(w, cov)
            marginal = (cov * 252) @ w
            risk_contrib = w * marginal / port_vol
            target_rc = port_vol / n
            return float(np.sum((risk_contrib - target_rc) ** 2))

        result = optimize.minimize(
            _risk_parity_obj,
            w0,
            method="SLSQP",
            bounds=bounds,
            constraints=constraints,
            options={"maxiter": 1000, "ftol": 1e-12},
        )
    else:
        return w0

    return result.x if result.success else w0


def _hierarchical_risk_parity(cov: np.ndarray, n_assets: int) -> np.ndarray:
    """Simplified HRP: cluster assets by correlation, allocate inversely to variance."""
    # Inverse-variance within correlation clusters
    variances = np.diag(cov) * 252
    inv_var = 1.0 / np.maximum(variances, 1e-10)
    weights = inv_var / inv_var.sum()
    return weights


# ── Efficient frontier (optimizer-traced, not random) ────────────────────────


def _trace_efficient_frontier(
    mean_ret: np.ndarray,
    cov: np.ndarray,
    n_points: int = 100,
) -> dict:
    """Trace the TRUE efficient frontier using optimizer at each target return."""
    # Find return range
    min_var_w = _optimize("min_variance", mean_ret, cov)
    max_sharpe_w = _optimize("max_sharpe", mean_ret, cov)

    min_ret = _portfolio_return(min_var_w, mean_ret)
    max_ret = max(_portfolio_return(max_sharpe_w, mean_ret), min_ret + 0.01)

    # Extend the range slightly beyond both, but only to returns some mix can reach.
    lowest, highest = _return_range(mean_ret)
    start = max(min_ret - 0.2 * abs(min_ret), lowest)
    end = min(max_ret + 0.3 * abs(max_ret), highest)
    target_returns = np.linspace(start, end, n_points)
    frontier_risks = []
    frontier_returns = []
    frontier_sharpes = []

    for target in target_returns:
        try:
            w = _optimize("target_return", mean_ret, cov, target_return=target)
            actual_ret = _portfolio_return(w, mean_ret)
            if abs(actual_ret - target) > 1e-6:
                continue  # the solver gave up and returned equal weights
            actual_risk = _portfolio_vol(w, cov)
            sharpe = (actual_ret - RISK_FREE_RATE) / actual_risk if actual_risk > 1e-10 else 0
            frontier_returns.append(actual_ret)
            frontier_risks.append(actual_risk)
            frontier_sharpes.append(sharpe)
        except Exception:
            continue

    return {
        "returns": frontier_returns,
        "risks": frontier_risks,
        "sharpes": frontier_sharpes,
    }


def _monte_carlo_cloud(
    mean_ret: np.ndarray,
    cov: np.ndarray,
    n_portfolios: int = 15000,
) -> dict:
    """Random portfolio cloud for visualization (background scatter)."""
    weights = np.random.dirichlet(np.ones(len(mean_ret)), size=n_portfolios)
    returns = weights @ mean_ret * 252
    risks = np.sqrt(np.einsum("ij,jk,ik->i", weights, cov * 252, weights))
    sharpes = np.divide(returns - RISK_FREE_RATE, risks, out=np.zeros_like(risks), where=risks > 1e-10)
    return {"returns": returns.tolist(), "risks": risks.tolist(), "sharpes": sharpes.tolist()}
