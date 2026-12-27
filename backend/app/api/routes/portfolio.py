import json
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.core.redis import get_redis
from app.services import portfolio as svc
from app.services.rebalance import analyze_drift

router = APIRouter(prefix="/portfolio", tags=["portfolio"])


class SavedPortfolio(BaseModel):
    name: str
    symbols: list[str]
    weights: dict[str, float] | None = None  # optional manual weights


@router.get("/analyze")
async def analyze(
    symbols: str = Query(default="", description="Comma-separated symbols"),
):
    """Run full portfolio optimization on given or default symbols."""
    sym_list = [s.strip().upper() for s in symbols.split(",") if s.strip()] or None
    return {"data": await svc.analyze(sym_list)}


@router.get("/saved")
async def list_saved(user_id: str = Depends(get_current_user)):
    """List saved portfolios for a user."""
    r = get_redis()
    key = f"portfolios:{user_id}"
    try:
        raw = await r.get(key)
        return {"data": json.loads(raw) if raw else []}
    except Exception:
        return {"data": []}


@router.post("/saved")
async def save_portfolio(body: SavedPortfolio, user_id: str = Depends(get_current_user)):
    """Save a named portfolio."""
    r = get_redis()
    key = f"portfolios:{user_id}"
    try:
        raw = await r.get(key)
        portfolios = json.loads(raw) if raw else []
    except Exception:
        portfolios = []

    # Upsert by name
    entry = body.model_dump()
    portfolios = [p for p in portfolios if p["name"] != entry["name"]]
    portfolios.append(entry)

    try:
        await r.set(key, json.dumps(portfolios), ex=86400 * 30)  # 30 days
    except Exception:
        # Unlike the reads above, this write was never guarded -- a Redis
        # outage (e.g. Upstash's monthly command quota exhausted) turned this
        # into an unhandled 500 instead of "saved for this session but not
        # persisted", which is what every other Redis touch on this route
        # already degrades to.
        pass
    return {"data": entry}


@router.delete("/saved/{name}")
async def delete_saved(name: str, user_id: str = Depends(get_current_user)):
    """Delete a saved portfolio."""
    r = get_redis()
    key = f"portfolios:{user_id}"
    try:
        raw = await r.get(key)
        portfolios = json.loads(raw) if raw else []
        portfolios = [p for p in portfolios if p["name"] != name]
        await r.set(key, json.dumps(portfolios), ex=86400 * 30)
    except Exception:
        pass
    return {"status": "ok"}


class RebalanceRequest(BaseModel):
    symbols: list[str]
    target_weights: dict[str, float]
    holdings: dict[str, Annotated[float, Field(ge=0)]] = {}
    cash: float = Field(0, ge=0)
    currency: Literal["INR", "USD"] | None = None


@router.post("/rebalance")
async def rebalance(body: RebalanceRequest):
    """Analyze drift and suggest rebalancing trades. Holdings are not stored."""
    result = await analyze_drift(body.symbols, body.target_weights, body.holdings, body.cash, body.currency)
    return {"data": result}


class HoldingIn(BaseModel):
    symbol: str
    quantity: float
    avg_cost: float = 0


class HoldingsIn(BaseModel):
    market: str = "IN"
    holdings: list[HoldingIn]


@router.post("/holdings/value")
async def value_holdings(body: HoldingsIn):
    """Price holdings parsed (in the browser) from a broker CSV. Nothing is stored."""
    from app.services.holdings import value

    market = "IN" if body.market.upper() == "IN" else "US"
    return {"data": await value([h.model_dump() for h in body.holdings], market)}
