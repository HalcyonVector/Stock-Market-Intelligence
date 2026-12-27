"""The curated instruments and risk profiles behind the Safe Investment Guide."""

from __future__ import annotations

from app.services.safe_invest_india import INDIA
from app.services.safe_invest_us import UNITED_STATES

# ── Instrument Database ──────────────────────────────────────────────────────

# Indian government small-savings rates (PPF, SCSS, SSY, NSC, KVP, POMIS, POTD,
# RD) are official, notified quarterly by the Ministry of Finance, and are
# current as of the quarter below. Bank-FD, mutual-fund, NPS/ELSS/index and the
# US instruments are market-linked *estimates* that drift — treat them as
# indicative, not guaranteed.
RATES_AS_OF = "Q3 FY2026-27 (Oct–Dec 2026)"
# Last day the official rates above apply. The UI warns once this has passed:
# the Finance Ministry announces the next quarter's rates around the 30th of
# Mar/Jun/Sep/Dec, then update RATES_AS_OF and this date.
RATES_VALID_UNTIL = "2026-12-31"

INSTRUMENTS = {"IN": INDIA, "US": UNITED_STATES}


RISK_PROFILES = [
    {
        "id": "ultra_safe",
        "name": "Ultra Safe (Zero Loss)",
        "description": "You cannot afford to lose even ₹1. Only government-backed instruments.",
        "max_risk": "zero",
        "instruments_in": [
            "ppf",
            "fd",
            "rd",
            "nsc",
            "kvp",
            "pomis",
            "potd",
            "scss",
            "ssy",
            "epf",
            "post_office_savings",
            "tax_saver_fd",
            "post_office_rd",
            "mssc",
        ],
        "instruments_us": ["hysa", "treasury", "cd", "ibond", "eebond", "brokered_cd"],
        "suggested_split": {"guaranteed": 100},
    },
    {
        "id": "conservative",
        "name": "Conservative (Minimal Risk)",
        "description": "Okay with tiny fluctuations but want 95%+ safety. Liquid/debt funds acceptable.",
        "max_risk": "very_low",
        "instruments_in": [
            "ppf",
            "fd",
            "rd",
            "nsc",
            "kvp",
            "pomis",
            "potd",
            "liquid_fund",
            "debt_fund",
            "sgb",
            "sfb_fd",
            "overnight_fund",
            "ultra_short_fund",
            "arbitrage_fund",
        ],
        "instruments_us": ["hysa", "treasury", "money_market", "cd", "bond_etf", "tips"],
        "suggested_split": {"guaranteed": 70, "low_risk": 30},
    },
    {
        "id": "balanced_safe",
        "name": "Balanced Safe (Small Risk for Better Returns)",
        "description": "Can tolerate small short-term dips for better long-term growth. 3+ year horizon.",
        "max_risk": "low",
        "instruments_in": [
            "ppf",
            "fd",
            "nsc",
            "kvp",
            "liquid_fund",
            "debt_fund",
            "sgb",
            "nps",
            "elss",
            "gilt_fund",
            "banking_psu_fund",
            "corporate_bond_fund",
            "hybrid_conservative",
            "corporate_fd",
        ],
        "instruments_us": ["hysa", "treasury", "money_market", "bond_etf", "cd", "municipal_bond"],
        "suggested_split": {"guaranteed": 50, "low_risk": 30, "moderate": 20},
    },
    {
        "id": "growth",
        "name": "Growth (Long-Term Wealth Building)",
        "description": "5+ year horizon. Can handle market ups and downs for higher returns.",
        "max_risk": "medium",
        "instruments_in": [
            "ppf",
            "nsc",
            "liquid_fund",
            "debt_fund",
            "elss",
            "index_fund",
            "sgb",
            "nps",
            "multi_asset_fund",
        ],
        "instruments_us": ["hysa", "treasury", "bond_etf", "sp500_etf", "corporate_bond_etf"],
        "suggested_split": {"guaranteed": 20, "low_risk": 30, "moderate": 50},
    },
]
