"""Monte Carlo paths, stress tests and the backtest."""

from __future__ import annotations

import numpy as np

from app.services.portfolio_metrics import RISK_FREE_RATE, _portfolio_vol

# ── Multi-asset correlated GBM with fat tails ───────────────────────────────


def _monte_carlo_simulation(
    weights: np.ndarray,
    returns_matrix: np.ndarray,
    initial: float = 10000,
    days: int = 252,
    n_sims: int = 2000,
) -> dict:
    """Correlated multi-asset GBM with Student-t innovation for fat tails."""
    port_returns = returns_matrix @ weights
    mu = np.mean(port_returns)
    sigma = np.std(port_returns)

    # Estimate degrees of freedom for t-distribution (fat tails)
    kurt = np.mean(((port_returns - mu) / sigma) ** 4) - 3
    df = max(4, 6 / max(kurt, 0.01) + 4)  # heuristic: higher kurtosis → lower df

    paths = np.zeros((n_sims, days + 1))
    paths[:, 0] = initial

    for t in range(1, days + 1):
        # Student-t innovations for fat tails
        z = np.random.standard_t(df, size=n_sims) * (sigma / np.sqrt(df / (df - 2)))
        paths[:, t] = paths[:, t - 1] * np.exp(mu - 0.5 * sigma**2 + z)

    final = paths[:, -1]
    pcts = [1, 5, 10, 25, 50, 75, 90, 95, 99]
    percentiles = {f"p{p}": float(np.percentile(final, p)) for p in pcts}

    # Drawdown analysis across paths
    peak_paths = np.maximum.accumulate(paths, axis=1)
    drawdowns = (paths - peak_paths) / peak_paths
    avg_max_dd = float(np.mean(np.min(drawdowns, axis=1)))
    worst_max_dd = float(np.min(drawdowns))

    # Sample 80 paths for visualization (stratified: pick from different final value quintiles)
    n_sample = min(80, n_sims)
    sorted_idx = np.argsort(final)
    sample_idx = sorted_idx[np.linspace(0, n_sims - 1, n_sample, dtype=int)]
    # Downsample time points for transfer
    t_step = max(1, days // 120)
    sample_paths = paths[sample_idx][:, ::t_step].tolist()

    return {
        "initial": initial,
        "days": days,
        "n_sims": n_sims,
        "df_fat_tail": round(df, 1),
        "percentiles": percentiles,
        "sample_paths": sample_paths,
        "time_points": list(range(0, days + 1, t_step)),
        "prob_profit": float(np.mean(final > initial) * 100),
        "prob_loss_10pct": float(np.mean(final < initial * 0.9) * 100),
        "prob_gain_20pct": float(np.mean(final > initial * 1.2) * 100),
        "expected_value": float(np.mean(final)),
        "median_value": float(np.median(final)),
        "avg_max_drawdown": avg_max_dd,
        "worst_max_drawdown": worst_max_dd,
    }


# ── Stress testing ───────────────────────────────────────────────────────────


def _stress_test(
    weights: np.ndarray,
    mean_ret: np.ndarray,
    cov: np.ndarray,
    returns_matrix: np.ndarray,
) -> list[dict]:
    """Simulate portfolio under historical crash scenarios."""
    port_vol = _portfolio_vol(weights, cov)
    port_daily_ret = float(np.mean(returns_matrix @ weights))

    scenarios = [
        {
            "name": "GFC 2008",
            "market_shock": -0.38,
            "vol_mult": 3.5,
            "duration_days": 252,
            "description": "Global financial crisis — credit freeze, bank failures",
        },
        {
            "name": "COVID Mar 2020",
            "market_shock": -0.34,
            "vol_mult": 4.0,
            "duration_days": 23,
            "description": "Pandemic panic — fastest 30% decline in history",
        },
        {
            "name": "Rate Hike 2022",
            "market_shock": -0.25,
            "vol_mult": 1.8,
            "duration_days": 280,
            "description": "Fed tightening cycle — growth-to-value rotation",
        },
        {
            "name": "Flash Crash",
            "market_shock": -0.09,
            "vol_mult": 8.0,
            "duration_days": 1,
            "description": "Single-day liquidity crisis",
        },
        {
            "name": "Dot-com Burst",
            "market_shock": -0.49,
            "vol_mult": 2.0,
            "duration_days": 630,
            "description": "Tech bubble collapse — prolonged bear market",
        },
        {
            "name": "Black Monday 1987",
            "market_shock": -0.22,
            "vol_mult": 10.0,
            "duration_days": 1,
            "description": "Single-day crash — 22.6% S&P 500 decline",
        },
    ]

    results = []
    for s in scenarios:
        # Scale shock to portfolio beta (approximate via vol ratio)
        beta_approx = port_vol / 0.16  # assume market vol ~16%
        portfolio_shock = s["market_shock"] * beta_approx
        stressed_vol = port_vol * s["vol_mult"]

        # Simulate recovery path
        recovery_days = int(s["duration_days"] * 1.5)
        n_sims = 500
        paths = np.zeros((n_sims, s["duration_days"] + recovery_days + 1))
        paths[:, 0] = 10000

        for t in range(1, s["duration_days"] + 1):
            daily_shock = portfolio_shock / s["duration_days"]
            z = np.random.standard_normal(n_sims) * stressed_vol / np.sqrt(252)
            paths[:, t] = paths[:, t - 1] * np.exp(daily_shock / s["duration_days"] + z)

        for t in range(s["duration_days"] + 1, paths.shape[1]):
            z = np.random.standard_normal(n_sims) * port_vol / np.sqrt(252)
            paths[:, t] = paths[:, t - 1] * np.exp(port_daily_ret + z)

        final = paths[:, -1]
        trough = np.min(paths, axis=1)

        results.append(
            {
                "scenario": s["name"],
                "description": s["description"],
                "duration_days": s["duration_days"],
                "market_shock_pct": s["market_shock"] * 100,
                "portfolio_shock_pct": round(portfolio_shock * 100, 1),
                "avg_trough_pct": round(float(np.mean((trough - 10000) / 10000) * 100), 1),
                "worst_case_pct": round(float(np.min((trough - 10000) / 10000) * 100), 1),
                "recovery_prob_pct": round(float(np.mean(final >= 10000) * 100), 1),
                "avg_final_value": round(float(np.mean(final)), 0),
                "median_final_value": round(float(np.median(final)), 0),
            }
        )

    return results


# ── Rolling backtest ─────────────────────────────────────────────────────────


def _backtest(
    weights: np.ndarray,
    returns_matrix: np.ndarray,
    window: int = 60,
) -> dict:
    """Rolling backtest with drawdown analysis."""
    port_returns = returns_matrix @ weights
    cumulative = np.cumprod(1 + port_returns)
    peak = np.maximum.accumulate(cumulative)
    drawdown = (cumulative - peak) / peak

    # Rolling Sharpe (annualized)
    rolling_sharpe = []
    for i in range(window, len(port_returns)):
        chunk = port_returns[i - window : i]
        rs = (chunk.mean() * 252 - RISK_FREE_RATE) / (chunk.std() * np.sqrt(252))
        rolling_sharpe.append(float(np.nan_to_num(rs)))

    # Rolling volatility
    rolling_vol = []
    for i in range(window, len(port_returns)):
        chunk = port_returns[i - window : i]
        rolling_vol.append(float(chunk.std() * np.sqrt(252)))

    return {
        "cumulative": cumulative.tolist(),
        "drawdown": drawdown.tolist(),
        "rolling_sharpe": rolling_sharpe,
        "rolling_vol": rolling_vol,
        "window": window,
        "total_return": float(cumulative[-1] - 1),
        "n_days": len(port_returns),
    }
