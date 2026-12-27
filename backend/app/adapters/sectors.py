"""
Sector of every tracked stock, and the index that stands for each sector.

US sectors use the S&P 500 sector funds, Indian ones NSE's sector indices.
Both are weighted by company size, so one small stock that multiplies in value
(Moderna rose 177% in a day in August 2026) can't drag its whole sector with
it, which an equal-weighted average of the tracked stocks allows.

Kept free of service imports: the price-history job installs only yfinance and
redis.
"""

from __future__ import annotations

# Hardcoded sectors — avoids slow fundamentals lookups per symbol
SECTOR_MAP: dict[str, str] = {
    # Technology
    "AAPL": "Technology",
    "MSFT": "Technology",
    "NVDA": "Technology",
    "GOOGL": "Technology",
    "META": "Technology",
    "AVGO": "Technology",
    "AMD": "Technology",
    "CRM": "Technology",
    "ORCL": "Technology",
    "ADBE": "Technology",
    "CSCO": "Technology",
    "ACN": "Technology",
    "IBM": "Technology",
    "SHOP": "Technology",
    "SNOW": "Technology",
    "PANW": "Technology",
    "NOW": "Technology",
    "PLTR": "Technology",
    "INTC": "Technology",
    "QCOM": "Technology",
    "MU": "Technology",
    "TXN": "Technology",
    "MRVL": "Technology",
    "ON": "Technology",
    "LRCX": "Technology",
    "KLAC": "Technology",
    "AMAT": "Technology",
    "SMCI": "Technology",
    # Communication Services
    "NFLX": "Communication Services",
    "DIS": "Communication Services",
    "T": "Communication Services",
    "VZ": "Communication Services",
    "CMCSA": "Communication Services",
    "TMUS": "Communication Services",
    # Consumer Cyclical
    "AMZN": "Consumer Cyclical",
    "TSLA": "Consumer Cyclical",
    "HD": "Consumer Cyclical",
    "NKE": "Consumer Cyclical",
    "SBUX": "Consumer Cyclical",
    "MCD": "Consumer Cyclical",
    "LOW": "Consumer Cyclical",
    "TGT": "Consumer Cyclical",
    "LULU": "Consumer Cyclical",
    "UBER": "Consumer Cyclical",
    "ABNB": "Consumer Cyclical",
    "NIO": "Consumer Cyclical",
    "BABA": "Consumer Cyclical",
    "RIVN": "Consumer Cyclical",
    "MANU": "Consumer Cyclical",
    # Consumer Defensive
    "WMT": "Consumer Defensive",
    "COST": "Consumer Defensive",
    "KO": "Consumer Defensive",
    "PEP": "Consumer Defensive",
    "PG": "Consumer Defensive",
    # Financial Services
    "JPM": "Financial Services",
    "V": "Financial Services",
    "MA": "Financial Services",
    "GS": "Financial Services",
    "BAC": "Financial Services",
    "MS": "Financial Services",
    "WFC": "Financial Services",
    "BLK": "Financial Services",
    "SCHW": "Financial Services",
    "AXP": "Financial Services",
    "C": "Financial Services",
    "BRK-B": "Financial Services",
    "COIN": "Financial Services",
    "XYZ": "Financial Services",
    "PYPL": "Financial Services",
    "SOFI": "Financial Services",
    "HOOD": "Financial Services",
    "MARA": "Financial Services",
    "AFRM": "Financial Services",
    # Healthcare
    "UNH": "Healthcare",
    "JNJ": "Healthcare",
    "LLY": "Healthcare",
    "PFE": "Healthcare",
    "ABBV": "Healthcare",
    "MRK": "Healthcare",
    "TMO": "Healthcare",
    "AMGN": "Healthcare",
    "GILD": "Healthcare",
    "ISRG": "Healthcare",
    "DXCM": "Healthcare",
    "MRNA": "Healthcare",
    "VRTX": "Healthcare",
    # Energy
    "XOM": "Energy",
    "CVX": "Energy",
    "COP": "Energy",
    # Industrials
    "CAT": "Industrials",
    "BA": "Industrials",
    "GE": "Industrials",
    "HON": "Industrials",
    "UPS": "Industrials",
    "DE": "Industrials",
    "RTX": "Industrials",
    "LMT": "Industrials",
    # Rest of the S&P 100
    "ANET": "Technology",
    "DELL": "Technology",
    "INTU": "Technology",
    "SNDK": "Technology",
    "ABT": "Healthcare",
    "BMY": "Healthcare",
    "CVS": "Healthcare",
    "DHR": "Healthcare",
    "MDT": "Healthcare",
    "BNY": "Financial Services",
    "COF": "Financial Services",
    "USB": "Financial Services",
    "BKNG": "Consumer Cyclical",
    "GM": "Consumer Cyclical",
    "MDLZ": "Consumer Defensive",
    "MO": "Consumer Defensive",
    "PM": "Consumer Defensive",
    "EMR": "Industrials",
    "FDX": "Industrials",
    "GD": "Industrials",
    "GEV": "Industrials",
    "MMM": "Industrials",
    "UNP": "Industrials",
    "DUK": "Utilities",
    "NEE": "Utilities",
    "SO": "Utilities",
    "LIN": "Materials",
    "AMT": "Real Estate",
    # --- India (GLOBAL universe) ---
    # Banking / Finance
    "HDFCBANK": "Financial Services",
    "ICICIBANK": "Financial Services",
    "SBIN": "Financial Services",
    "KOTAKBANK": "Financial Services",
    "AXISBANK": "Financial Services",
    "BAJFINANCE": "Financial Services",
    "BAJAJFINSV": "Financial Services",
    "HDFCLIFE": "Financial Services",
    "SBILIFE": "Financial Services",
    "PNBHOUSING": "Financial Services",
    # IT
    "TCS": "Technology",
    "INFY": "Technology",
    "WIPRO": "Technology",
    "TECHM": "Technology",
    "LTM": "Technology",
    "HCLTECH": "Technology",
    "PERSISTENT": "Technology",
    "COFORGE": "Technology",
    # Auto
    "TMPV": "Consumer Cyclical",
    "TMCV": "Industrials",
    "MARUTI": "Consumer Cyclical",
    "M&M": "Consumer Cyclical",
    "BAJAJ-AUTO": "Consumer Cyclical",
    "EICHERMOT": "Consumer Cyclical",
    "TVSMOTOR": "Consumer Cyclical",
    "HEROMOTOCO": "Consumer Cyclical",
    # Pharma / Healthcare
    "SUNPHARMA": "Healthcare",
    "DRREDDY": "Healthcare",
    "CIPLA": "Healthcare",
    "DIVISLAB": "Healthcare",
    "APOLLOHOSP": "Healthcare",
    "MAXHEALTH": "Healthcare",
    "BIOCON": "Healthcare",
    # Defence / Capital Goods
    "HAL": "Industrials",
    "BEL": "Industrials",
    "LT": "Industrials",
    "BHEL": "Industrials",
    "MAZDOCK": "Industrials",
    "COCHINSHIP": "Industrials",
    # Energy / Power (Reliance is primarily oil & gas / energy conglomerate)
    "RELIANCE": "Energy",
    "NTPC": "Energy",
    "POWERGRID": "Energy",
    "ADANIGREEN": "Energy",
    "ONGC": "Energy",
    "COALINDIA": "Energy",
    "TATAPOWER": "Energy",
    "GAIL": "Energy",
    # FMCG / Consumer
    "ITC": "Consumer Defensive",
    "HINDUNILVR": "Consumer Defensive",
    "NESTLEIND": "Consumer Defensive",
    "BRITANNIA": "Consumer Defensive",
    "TATACONSUM": "Consumer Defensive",
    "DABUR": "Consumer Defensive",
    "MARICO": "Consumer Defensive",
    "GODREJCP": "Consumer Defensive",
    # Infrastructure / Metals
    "ADANIENT": "Industrials",
    "TATASTEEL": "Materials",
    "HINDALCO": "Materials",
    "JSWSTEEL": "Materials",
    "ADANIPORTS": "Industrials",
    "DLF": "Real Estate",
    # Telecom
    "BHARTIARTL": "Communication Services",
    "IDEA": "Communication Services",
    # Rest of the Nifty 50
    "ASIANPAINT": "Materials",
    "GRASIM": "Materials",
    "ULTRACEMCO": "Materials",
    "BSE": "Financial Services",
    "JIOFIN": "Financial Services",
    "SHRIRAMFIN": "Financial Services",
    "ETERNAL": "Consumer Cyclical",
    "TITAN": "Consumer Cyclical",
    "TRENT": "Consumer Cyclical",
    "INDIGO": "Industrials",
}

US_SECTOR_FUNDS = {
    "Technology": "XLK",
    "Healthcare": "XLV",
    "Financial Services": "XLF",
    "Consumer Cyclical": "XLY",
    "Consumer Defensive": "XLP",
    "Energy": "XLE",
    "Industrials": "XLI",
    "Utilities": "XLU",
    "Materials": "XLB",
    "Real Estate": "XLRE",
    "Communication Services": "XLC",
}
# S&P files these under Communication Services, not Technology.
_US_COMMS = {"GOOGL", "META"}

IN_SECTOR_INDICES = {
    "Technology": ("^CNXIT", "Nifty IT"),
    "Healthcare": ("^CNXPHARMA", "Nifty Pharma"),
    "Financial Services": ("^NSEBANK", "Nifty Bank"),
    "Consumer Defensive": ("^CNXFMCG", "Nifty FMCG"),
    "Energy": ("^CNXENERGY", "Nifty Energy"),
    "Industrials": ("^CNXINFRA", "Nifty Infrastructure"),
    "Real Estate": ("^CNXREALTY", "Nifty Realty"),
}
# NSE's auto and metal indices cover only part of the app's wider sectors.
_IN_AUTO = {"TMPV", "TMCV", "MARUTI", "M&M", "BAJAJ-AUTO", "EICHERMOT", "TVSMOTOR", "HEROMOTOCO"}
_IN_METAL = {"TATASTEEL", "HINDALCO", "JSWSTEEL", "ADANIENT"}

# Everything the price-history job has to fetch for these.
SECTOR_SYMBOLS = [*US_SECTOR_FUNDS.values(), *(s for s, _ in IN_SECTOR_INDICES.values()), "^CNXAUTO", "^CNXMETAL"]


def sector_benchmark(symbol: str, market: str) -> tuple[str, str] | None:
    """(price-history symbol, display name) of the stock's sector index, or
    None when no index fits it."""
    sym = symbol.removesuffix(".NS")
    sector = SECTOR_MAP.get(sym)
    if market == "US":
        if sym in _US_COMMS:
            sector = "Communication Services"
        fund = US_SECTOR_FUNDS.get(sector or "")
        return (fund, f"S&P 500 {sector}") if fund else None
    if sym in _IN_AUTO:
        return "^CNXAUTO", "Nifty Auto"
    if sym in _IN_METAL:
        return "^CNXMETAL", "Nifty Metal"
    return IN_SECTOR_INDICES.get(sector or "")
