from fastapi import APIRouter, Query
from database import get_connection, utc_now_iso
from schemas import NetworkMeasureCreate

router = APIRouter(prefix="/api/network", tags=["Network"])


def row_to_measurement(row) -> dict:
    """Convert a SQLite row into a JSON measurement object."""
    return {
        "id": row["id"],
        "latency_ms": row["latency_ms"],
        "success": bool(row["success"]),
        "status_code": row["status_code"],
        "endpoint": row["endpoint"],
        "network_status": row["network_status"],
        "recorded_at": row["recorded_at"],
    }


@router.post("/measure", status_code=201)
def record_measurement(payload: NetworkMeasureCreate):
    """Receive network measurement data from the client and save it to SQLite."""
    now = utc_now_iso()
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO network_measurements
                (latency_ms, success, status_code, endpoint, network_status, recorded_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                payload.latency_ms,
                int(payload.success),
                payload.status_code,
                payload.endpoint.strip(),
                payload.network_status,
                now,
            ),
        )
        row = conn.execute(
            "SELECT * FROM network_measurements WHERE id = ?",
            (cursor.lastrowid,),
        ).fetchone()

    return row_to_measurement(row)


@router.get("/history")
def get_network_history(limit: int = Query(default=30, ge=1, le=200)):
    """Return previous network measurements stored in SQLite (oldest to newest)."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT * FROM network_measurements
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

        totals = conn.execute(
            """
            SELECT
                COUNT(*) AS total_count,
                SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END) AS failed_count
            FROM network_measurements
            """
        ).fetchone()

    measurements = [row_to_measurement(row) for row in reversed(rows)]
    return {
        "count": len(measurements),
        "total_recorded": totals["total_count"] or 0,
        "total_failed": totals["failed_count"] or 0,
        "measurements": measurements,
    }

