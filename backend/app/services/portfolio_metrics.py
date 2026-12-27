"""Return, volatility and drawdown measures for a portfolio."""

from __future__ import annotations

import numpy as np

RISK_FREE_RATE = 0.05  # current ~5% T-bill


# ── Risk metrics ─────────────────────────────────────────────────────────────


def _portfolio_return(weights: np.ndarray, mean_ret: np.ndarray) -> float:
    return float(np.dot(weights, mean_ret) * 252)


def _portfolio_vol(weights: np.ndarray, cov: np.ndarray) -> float:
    return float(np.sqrt(np.dot(weights, (cov * 252) @ weights)))


def _neg_sharpe(weights: np.ndarray, mean_ret: np.ndarray, cov: np.ndarray) -> float:
    ret = _portfolio_return(weights, mean_ret)
    vol = _portfolio_vol(weights, cov)
    return -(ret - RISK_FREE_RATE) / vol if vol > 1e-10 else 0.0


def _portfolio_vol_only(weights: np.ndarray, cov: np.ndarray) -> float:
    return _portfolio_vol(weights, cov)


def _cvar(returns: np.ndarray, alpha: float = 0.05) -> float:
    """Conditional Value at Risk (Expected Shortfall) at alpha level."""
    sorted_ret = np.sort(returns)
    cutoff = int(len(sorted_ret) * alpha)
    if cutoff == 0:
        cutoff = 1
    return float(-np.mean(sorted_ret[:cutoff]) * np.sqrt(252))


def _sortino(returns: np.ndarray, target: float = 0.0) -> float:
    """Sortino ratio — penalizes only downside volatility."""
    excess = returns.mean() * 252 - RISK_FREE_RATE
    downside = returns[returns < target]
    if len(downside) < 2:
        return 0.0
    down_std = np.std(downside) * np.sqrt(252)
    return float(excess / down_std) if down_std > 1e-10 else 0.0


def _max_drawdown(cumulative: np.ndarray) -> float:
    """Maximum drawdown from peak."""
    peak = np.maximum.accumulate(cumulative)
    dd = (cumulative - peak) / peak
    return float(np.min(dd))


def _calmar(annual_ret: float, max_dd: float) -> float:
    return float(annual_ret / abs(max_dd)) if abs(max_dd) > 1e-10 else 0.0


def _compute_risk_metrics(port_returns: np.ndarray) -> dict:
    """Compute comprehensive risk metrics for a return series."""
    cumulative = np.cumprod(1 + port_returns)
    ann_ret = float(np.mean(port_returns) * 252)
    ann_vol = float(np.std(port_returns) * np.sqrt(252))
    sharpe = (ann_ret - RISK_FREE_RATE) / ann_vol if ann_vol > 1e-10 else 0.0
    mdd = _max_drawdown(cumulative)

    return {
        "annual_return": ann_ret,
        "annual_volatility": ann_vol,
        "sharpe": float(sharpe),
        "sortino": _sortino(port_returns),
        "cvar_95": _cvar(port_returns, 0.05),
        "cvar_99": _cvar(port_returns, 0.01),
        "max_drawdown": mdd,
        "calmar": _calmar(ann_ret, mdd),
        "skewness": float(np.nan_to_num(np.mean(((port_returns - port_returns.mean()) / port_returns.std()) ** 3))),
        "kurtosis": float(np.nan_to_num(np.mean(((port_returns - port_returns.mean()) / port_returns.std()) ** 4) - 3)),
        "best_day": float(np.max(port_returns)),
        "worst_day": float(np.min(port_returns)),
        "positive_days_pct": float(np.mean(port_returns > 0) * 100),
    }
