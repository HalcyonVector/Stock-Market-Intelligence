"""
Safe Investment Guide — zero/minimal loss instruments for beginners.

SIP calculator, instrument database with historical returns, risk profiling,
goal planner, and AI-powered personalized advice.

Supports India (default) and US instruments.
"""

from __future__ import annotations

import json

from app.adapters.registry import providers
from app.services import live_rates
from app.services.safe_invest_data import INSTRUMENTS, RATES_AS_OF, RATES_VALID_UNTIL, RISK_PROFILES


async def get_instruments(country: str = "IN") -> dict:
    """Static instrument table for ``country``, with live-rate overlays applied
    wherever a free public feed exists (see ``app.services.live_rates``).

    Every instrument gets ``rate_source`` ("static" by default, or the actual
    live source when overridden) and ``rate_as_of`` so the UI never presents a
    stale hardcoded number as if it were current.
    """
    base = INSTRUMENTS.get(country.upper(), INSTRUMENTS["IN"])
    overrides = await live_rates.get_live_overrides()

    out = []
    for inst in base["instruments"]:
        inst = dict(inst)
        override = overrides.get(inst["id"])
        if override:
            inst["current_rate"] = override["current_rate"]
            inst["rate_source"] = override["rate_source"]
            inst["rate_as_of"] = override.get("rate_as_of")
            if override.get("reference_fund"):
                inst["reference_fund"] = override["reference_fund"]
        else:
            inst.setdefault("rate_source", "static")
            inst.setdefault("rate_as_of", None)
        out.append(inst)

    return {
        "currency": base["currency"],
        "instruments": out,
        "rates_as_of": RATES_AS_OF,
        "rates_valid_until": RATES_VALID_UNTIL,
    }


# ── SIP Calculator ───────────────────────────────────────────────────────────


def sip_calculator(
    monthly_amount: float,
    annual_rate: float,
    years: int,
    step_up_pct: float = 0,  # annual increase in SIP amount
    lump_sum: float = 0,  # one-time amount invested upfront
) -> dict:
    """Calculate returns for a one-time lump sum plus a monthly SIP.

    The lump sum is invested at the start and compounds for the full duration;
    the monthly contribution (with optional annual step-up) is added on top. Set
    ``monthly_amount=0`` for a pure lump-sum projection, or ``lump_sum=0`` for a
    pure SIP.
    """
    months = years * 12
    monthly_rate = annual_rate / 100 / 12

    total_invested = lump_sum
    current_value = lump_sum  # lump sum starts compounding immediately
    current_sip = monthly_amount
    yearly_data = []

    for month in range(1, months + 1):
        # Annual step-up
        if step_up_pct > 0 and month > 1 and (month - 1) % 12 == 0:
            current_sip *= 1 + step_up_pct / 100

        total_invested += current_sip
        current_value = (current_value + current_sip) * (1 + monthly_rate)

        if month % 12 == 0:
            yearly_data.append(
                {
                    "year": month // 12,
                    "invested": round(total_invested),
                    "value": round(current_value),
                    "gains": round(current_value - total_invested),
                    "gains_pct": round((current_value - total_invested) / total_invested * 100, 1)
                    if total_invested > 0
                    else 0,
                }
            )

    return {
        "monthly_sip": round(monthly_amount),
        "lump_sum": round(lump_sum),
        "annual_rate": annual_rate,
        "years": years,
        "step_up_pct": step_up_pct,
        "total_invested": round(total_invested),
        "final_value": round(current_value),
        "total_gains": round(current_value - total_invested),
        "gains_pct": round((current_value - total_invested) / total_invested * 100, 1) if total_invested > 0 else 0,
        "yearly_data": yearly_data,
    }


def goal_planner(
    target_amount: float,
    years: int,
    annual_rate: float,
) -> dict:
    """How much to invest monthly to reach a target."""
    monthly_rate = annual_rate / 100 / 12
    months = years * 12

    if monthly_rate == 0:
        monthly_sip = target_amount / months
    else:
        monthly_sip = target_amount * monthly_rate / ((1 + monthly_rate) ** months - 1)

    total_invested = monthly_sip * months
    return {
        "target_amount": round(target_amount),
        "years": years,
        "annual_rate": annual_rate,
        "monthly_sip_needed": round(monthly_sip),
        "total_invested": round(total_invested),
        "gains": round(target_amount - total_invested),
    }


# ── Allocation Calculator ────────────────────────────────────────────────────


def allocation_calc(
    total_monthly: float,
    allocations: list[dict],  # [{"instrument_id": "ppf", "pct": 50}, ...]
    years: int,
    country: str = "IN",
    lump_sum: float = 0,  # one-time amount invested upfront, split by the same pcts
) -> dict:
    """Calculate combined returns from a multi-instrument allocation.

    Supports a one-time ``lump_sum`` invested upfront in addition to the recurring
    ``total_monthly`` SIP — both are split across instruments by their pct weights.
    Each instrument's lock-in / liquidity is surfaced so the caller knows when the
    money can actually be withdrawn.
    """
    insts = {i["id"]: i for i in INSTRUMENTS.get(country, INSTRUMENTS["IN"])["instruments"]}

    results = []
    total_invested = 0
    total_value = 0
    combined_yearly: dict[int, dict] = {}
    max_risk = "zero"
    risk_order = ["zero", "very_low", "low", "low_to_medium", "medium"]
    # Most→least liquid, for finding the binding (longest) lock-in.
    liquidity_order = ["very_high", "high", "medium", "low", "very_low"]

    for alloc in allocations:
        inst = insts.get(alloc["instrument_id"])
        if not inst:
            continue

        pct = alloc["pct"]
        monthly = total_monthly * pct / 100
        inst_lump = lump_sum * pct / 100
        rate = inst["current_rate"]

        # Track highest risk
        inst_risk_idx = risk_order.index(inst["risk"]) if inst["risk"] in risk_order else 0
        max_risk_idx = risk_order.index(max_risk) if max_risk in risk_order else 0
        if inst_risk_idx > max_risk_idx:
            max_risk = inst["risk"]

        sip = sip_calculator(monthly, rate, years, lump_sum=inst_lump)
        total_invested += sip["total_invested"]
        total_value += sip["final_value"]

        for yd in sip["yearly_data"]:
            y = yd["year"]
            if y not in combined_yearly:
                combined_yearly[y] = {"year": y, "invested": 0, "value": 0}
            combined_yearly[y]["invested"] += yd["invested"]
            combined_yearly[y]["value"] += yd["value"]

        results.append(
            {
                "instrument_id": alloc["instrument_id"],
                "name": inst["name"],
                "risk": inst["risk"],
                "rate": rate,
                "pct": pct,
                "monthly": round(monthly),
                "lump_sum": round(inst_lump),
                "invested": sip["total_invested"],
                "final_value": sip["final_value"],
                "gains": sip["total_gains"],
                # Withdrawal / access info
                "lock_in": inst.get("lock_in", "—"),
                "liquidity": inst.get("liquidity", "medium"),
            }
        )

    yearly = sorted(combined_yearly.values(), key=lambda x: x["year"])
    for yd in yearly:
        yd["invested"] = round(yd["invested"])
        yd["value"] = round(yd["value"])
        yd["gains"] = yd["value"] - yd["invested"]

    guaranteed_pct = sum(r["pct"] for r in results if r["risk"] == "zero")
    weighted_rate = sum(r["rate"] * r["pct"] / 100 for r in results) if results else 0

    # Liquidity summary: which slice is locked up longest vs. accessible anytime.
    def _liq_rank(r):
        return liquidity_order.index(r["liquidity"]) if r["liquidity"] in liquidity_order else 2

    most_restrictive = max(results, key=_liq_rank) if results else None
    liquid_now_pct = sum(r["pct"] for r in results if r["liquidity"] in ("very_high", "high"))

    return {
        "total_monthly": round(total_monthly),
        "lump_sum": round(lump_sum),
        "years": years,
        "rates_as_of": RATES_AS_OF,
        "total_invested": round(total_invested),
        "total_value": round(total_value),
        "total_gains": round(total_value - total_invested),
        "gains_pct": round((total_value - total_invested) / total_invested * 100, 1) if total_invested > 0 else 0,
        "weighted_rate": round(weighted_rate, 2),
        "max_risk": max_risk,
        "guaranteed_pct": round(guaranteed_pct),
        "liquidity": {
            "liquid_now_pct": round(liquid_now_pct),
            "longest_lock_in": most_restrictive["lock_in"] if most_restrictive else "—",
            "longest_lock_in_instrument": most_restrictive["name"] if most_restrictive else None,
        },
        "instruments": results,
        "yearly_data": yearly,
    }


# ── AI Advisor ───────────────────────────────────────────────────────────────

ADVISOR_SYSTEM = """You are a friendly, patient financial guide for complete beginners in India (and globally).
The user has ZERO experience with investing. Explain everything simply, like talking to a friend.

Rules:
1. NEVER recommend specific stocks or time the market
2. Always prioritize SAFETY — the user cannot afford to lose money
3. Recommend specific platforms/apps where they can start (Groww, Zerodha, Kuvera for India)
4. Use the local currency (₹ for India, $ for US)
5. Give step-by-step actionable advice, not vague theory
6. Mention tax benefits where applicable (80C for India)
7. Always suggest starting small — even ₹100/month is fine
8. Compare with relatable things ("instead of 2 coffees a month, invest that ₹200")
9. Be encouraging and supportive — investing feels scary for beginners
10. If they mention a specific amount, calculate what it could become
11. Always mention that past returns don't guarantee future results
12. Suggest a specific split/allocation based on their situation
13. Keep it SHORT — beginners get overwhelmed by walls of text
"""


async def ai_advise(question: str, context: dict) -> str:
    """Get AI investment advice for beginners."""
    profile = context.get("risk_profile", "ultra_safe")
    monthly = context.get("monthly_amount", 1000)
    country = context.get("country", "IN")
    age = context.get("age", "student")

    currency = "₹" if country == "IN" else "$"
    instruments = INSTRUMENTS.get(country, INSTRUMENTS["IN"])

    profile_info = next((p for p in RISK_PROFILES if p["id"] == profile), RISK_PROFILES[0])

    prompt = f"""User's situation:
- Country: {country}
- Age/Status: {age}
- Monthly budget: {currency}{monthly}
- Risk profile: {profile_info["name"]} — {profile_info["description"]}
- Suitable instruments: {
        ", ".join(profile_info.get(f"instruments_{country.lower()}", profile_info.get("instruments_in", [])))
    }

Available instruments in their country:
{
        json.dumps(
            [
                {
                    "name": i["name"],
                    "risk": i["risk"],
                    "current_rate": i["current_rate"],
                    "where_to_invest": i["where_to_invest"],
                    "ideal_for": i["ideal_for"],
                    "tax_benefit": i["tax_benefit"],
                }
                for i in instruments["instruments"]
            ],
            indent=2,
        )
    }

User's question: {question}

Give a personalized, actionable answer. Include specific amounts and platform recommendations."""

    try:
        return await providers.ai.explain(ADVISOR_SYSTEM, prompt)
    except Exception as e:
        return f"AI advisor is currently unavailable. Error: {e}"
