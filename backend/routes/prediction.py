from fastapi import APIRouter
from database import get_connection
from prediction_config import DEFAULT_PREDICTION_THRESHOLDS
from schemas import PredictionRequest

router = APIRouter(prefix="/api", tags=["Prediction"])


@router.get("/prediction/config")
def get_prediction_config():
    """Return the default configurable thresholds used by the trend-based predictor."""
    return DEFAULT_PREDICTION_THRESHOLDS


def compute_prediction(
    samples: list[dict],
    is_browser_online: bool = True,
    thresholds: dict | None = None,
) -> dict:
    """
    Estimate network degradation risk using a transparent rule-based + trend-based algorithm.
    Returns three clear prediction states: 'Stable', 'Warning', or 'High Risk'.
    """
    cfg = {**DEFAULT_PREDICTION_THRESHOLDS, **(thresholds or {})}

    if not is_browser_online:
        return {
            "prediction_state": "High Risk",
            "state": "OFFLINE",
            "display_status": "Offline",
            "risk_score": 100,
            "reason": "Browser reports no active connection. Operating from IndexedDB cache until connectivity returns.",
            "recommendation": "Local offline storage and sync queue are active.",
            "thresholds": cfg,
            "metrics": {
                "latest_latency": 0,
                "recent_avg": 0,
                "baseline_avg": 0,
                "trend_slope": 0,
                "is_latency_increasing": False,
                "failure_rate": 1.0,
                "consecutive_failures": 0,
                "total_samples": len(samples),
                "failed_count": len(samples),
            },
        }

    window = samples[-int(cfg["window_size"]) :]
    total = len(window)
    if total == 0:
        return {
            "prediction_state": "Stable",
            "state": "HEALTHY",
            "display_status": "Online",
            "risk_score": 0,
            "reason": "Collecting initial latency measurements to establish a baseline.",
            "recommendation": "Normal online operation.",
            "thresholds": cfg,
            "metrics": {
                "latest_latency": 0,
                "recent_avg": 0,
                "baseline_avg": 0,
                "trend_slope": 0,
                "is_latency_increasing": False,
                "failure_rate": 0.0,
                "consecutive_failures": 0,
                "total_samples": 0,
                "failed_count": 0,
            },
        }

    failed_count = sum(1 for s in window if not s["success"])
    failure_rate = round(failed_count / total, 3)

    consecutive_failures = 0
    for s in reversed(window):
        if not s["success"]:
            consecutive_failures += 1
        else:
            break

    latencies = [
        float(s["latency_ms"])
        for s in window
        if s["success"] and s["latency_ms"] is not None
    ]

    recent_n = int(cfg["recent_sample_count"])
    slope_n = int(cfg["slope_sample_count"])

    if not latencies:
        latest_latency = 0.0
        recent_avg = 0.0
        baseline_avg = 0.0
        trend_slope = 0.0
    else:
        latest_latency = round(latencies[-1], 1)
        recent_slice = latencies[-recent_n:]
        recent_avg = round(sum(recent_slice) / len(recent_slice), 1)
        baseline_slice = latencies[: max(1, len(latencies) - recent_n)]
        baseline_avg = round(sum(baseline_slice) / len(baseline_slice), 1)
        slope_slice = latencies[-slope_n:]
        if len(slope_slice) >= 2:
            trend_slope = round((slope_slice[-1] - slope_slice[0]) / (len(slope_slice) - 1), 1)
        else:
            trend_slope = 0.0

    is_latency_increasing = trend_slope > 5.0
    metrics = {
        "latest_latency": latest_latency,
        "recent_avg": recent_avg,
        "baseline_avg": baseline_avg,
        "trend_slope": trend_slope,
        "is_latency_increasing": is_latency_increasing,
        "failure_rate": failure_rate,
        "consecutive_failures": consecutive_failures,
        "total_samples": total,
        "failed_count": failed_count,
    }

    risk_score = min(
        100,
        max(
            0,
            int(
                (failure_rate * 60)
                + max(0.0, min(30.0, trend_slope * 0.6))
                + max(0.0, min(25.0, (recent_avg - cfg["warning_latency_ms"]) * 0.07))
            ),
        ),
    )

    # Rule 1: High Risk
    if consecutive_failures >= int(cfg["consecutive_failures_high_risk"]):
        return {
            "prediction_state": "High Risk",
            "state": "OFFLINE",
            "display_status": "Offline",
            "risk_score": 100,
            "reason": f"{consecutive_failures} consecutive requests failed, indicating likely loss of connectivity.",
            "recommendation": "Offline-first mode active. Edits are saved in IndexedDB and queued for sync.",
            "thresholds": cfg,
            "metrics": metrics,
        }

    high_fail = failure_rate >= cfg["high_risk_failure_rate"]
    high_lat = recent_avg >= cfg["high_risk_latency_ms"]
    steep_climb = (
        recent_avg >= cfg["warning_latency_ms"] * 1.8
        and trend_slope >= cfg["high_risk_slope_ms"]
    )

    if high_fail or high_lat or steep_climb:
        reasons = []
        if high_fail:
            reasons.append(
                f"request failure rate reached {int(failure_rate * 100)}% (threshold {int(cfg['high_risk_failure_rate'] * 100)}%)"
            )
        if high_lat:
            reasons.append(
                f"average latency reached {recent_avg} ms (threshold {int(cfg['high_risk_latency_ms'])} ms)"
            )
        if steep_climb:
            reasons.append(
                f"latency is climbing rapidly (+{trend_slope} ms/check)"
            )
        return {
            "prediction_state": "High Risk",
            "state": "CRITICAL",
            "display_status": "Weak",
            "risk_score": max(risk_score, 78),
            "reason": f"Elevated risk of connectivity disruption: {', '.join(reasons)}.",
            "recommendation": "Pre-caching important data and prioritizing local IndexedDB reads.",
            "thresholds": cfg,
            "metrics": metrics,
        }

    # Rule 2: Warning
    rising = trend_slope >= cfg["warning_slope_ms"] and recent_avg >= cfg["warning_latency_ms"] * 0.8
    above_baseline = (
        baseline_avg > 0
        and recent_avg >= baseline_avg * cfg["baseline_multiplier"]
        and recent_avg >= cfg["warning_latency_ms"]
    )
    early_failures = failure_rate > cfg["warning_failure_rate"]

    if rising or above_baseline or early_failures:
        reasons = []
        if rising:
            reasons.append(
                f"average latency is increasing (+{trend_slope} ms/check)"
            )
        if above_baseline:
            reasons.append(
                f"recent average ({recent_avg} ms) is {round(recent_avg / baseline_avg, 1)}x above baseline ({baseline_avg} ms)"
            )
        if early_failures:
            reasons.append(
                f"failure rate rose to {int(failure_rate * 100)}% (threshold {int(cfg['warning_failure_rate'] * 100)}%)"
            )
        return {
            "prediction_state": "Warning",
            "state": "DEGRADING",
            "display_status": "Weak",
            "risk_score": max(risk_score, 45),
            "reason": f"Moderate degradation risk observed: {'; '.join(reasons)}.",
            "recommendation": "Proactively smart-caching important tasks into IndexedDB.",
            "thresholds": cfg,
            "metrics": metrics,
        }

    # Rule 3: Stable
    return {
        "prediction_state": "Stable",
        "state": "HEALTHY",
        "display_status": "Online",
        "risk_score": risk_score,
        "reason": f"Average latency ({recent_avg} ms) and failure rate ({int(failure_rate * 100)}%) remain within normal thresholds.",
        "recommendation": "Normal online operation with continuous trend monitoring active.",
        "thresholds": cfg,
        "metrics": metrics,
    }


@router.post("/prediction")
def predict_network_degradation(payload: PredictionRequest):
    """
    Estimate network degradation risk from recent latency and failure measurements.
    Uses submitted samples if provided, otherwise reads the latest measurements from SQLite.
    """
    thresholds = payload.thresholds.model_dump() if payload.thresholds else None
    window_limit = int((thresholds or {}).get("window_size", DEFAULT_PREDICTION_THRESHOLDS["window_size"]))

    if payload.samples is not None and len(payload.samples) > 0:
        samples = [
            {"latency_ms": s.latency_ms, "success": s.success}
            for s in payload.samples
        ]
    else:
        with get_connection() as conn:
            rows = conn.execute(
                """
                SELECT latency_ms, success
                FROM network_measurements
                ORDER BY id DESC
                LIMIT ?
                """,
                (window_limit,),
            ).fetchall()
        samples = [
            {"latency_ms": row["latency_ms"], "success": bool(row["success"])}
            for row in reversed(rows)
        ]

    return compute_prediction(samples, payload.is_browser_online, thresholds)
