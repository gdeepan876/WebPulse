# Configurable thresholds for WebPulse's rule-based & trend-based predictor

DEFAULT_PREDICTION_THRESHOLDS = {
    "window_size": 12,
    "recent_sample_count": 3,
    "slope_sample_count": 4,
    "warning_latency_ms": 120.0,
    "high_risk_latency_ms": 400.0,
    "warning_slope_ms": 20.0,
    "high_risk_slope_ms": 35.0,
    "baseline_multiplier": 1.6,
    "warning_failure_rate": 0.10,
    "high_risk_failure_rate": 0.30,
    "consecutive_failures_high_risk": 3,
}

