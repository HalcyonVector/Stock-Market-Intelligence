from typing import Literal

from fastapi import APIRouter, Query, Response

from app.services.screener import screen

router = APIRouter(prefix="/screener", tags=["screener"])


@router.get("")
async def run_screener(
    response: Response,
    market: Literal["GLOBAL", "US", "IN"] = "GLOBAL",
    change_pct_min: float | None = Query(None),
    change_pct_max: float | None = Query(None),
    rsi_min: float | None = Query(None),
    rsi_max: float | None = Query(None),
    volume_ratio_min: float | None = Query(None),
    volume_ratio_max: float | None = Query(None),
    pe_min: float | None = Query(None),
    pe_max: float | None = Query(None),
    market_cap_min: float | None = Query(None, description="Billions USD"),
    market_cap_max: float | None = Query(None, description="Billions USD"),
    sector: str | None = Query(None),
):
    filters = {
        k: v
        for k, v in {
            "change_pct_min": change_pct_min,
            "change_pct_max": change_pct_max,
            "rsi_min": rsi_min,
            "rsi_max": rsi_max,
            "volume_ratio_min": volume_ratio_min,
            "volume_ratio_max": volume_ratio_max,
            "pe_min": pe_min,
            "pe_max": pe_max,
            "market_cap_min": market_cap_min,
            "market_cap_max": market_cap_max,
            "sector": sector,
        }.items()
        if v is not None
    }
    result = await screen(filters, market)
    if result["refreshing"]:
        # Newer prices are on the way: don't let the edge cache hold this one.
        response.headers["Cache-Control"] = "no-store"
    return {"data": result}
