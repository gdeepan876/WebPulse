import asyncio
from fastapi import APIRouter, HTTPException, Query
from database import get_connection, utc_now_iso

router = APIRouter(prefix="/api", tags=["Health"])


@router.get("/health")
async def health_check(
    delay_ms: int = Query(default=0, ge=0, le=5000),
    fail: bool = Query(default=False),
):
    """
    Check backend and SQLite database status.
    Supports optional `delay_ms` and `fail` query params for degradation simulation.
    """
    if delay_ms > 0:
        await asyncio.sleep(delay_ms / 1000.0)

    if fail:
        raise HTTPException(status_code=503, detail="Simulated network failure")

    with get_connection() as conn:
        conn.execute("SELECT 1").fetchone()

    return {
        "status": "ok",
        "database": "connected",
        "timestamp": utc_now_iso(),
    }
