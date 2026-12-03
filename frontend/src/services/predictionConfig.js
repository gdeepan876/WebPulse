// Configurable thresholds for WebPulse's rule-based & trend-based predictor

export const DEFAULT_PREDICTION_THRESHOLDS = {
  windowSize: 12,
  recentSampleCount: 3,
  slopeSampleCount: 4,
  warningLatencyMs: 120,
  highRiskLatencyMs: 400,
  warningSlopeMs: 20,
  highRiskSlopeMs: 35,
  baselineMultiplier: 1.6,
  warningFailureRate: 0.10,
  highRiskFailureRate: 0.30,
  consecutiveFailuresHighRisk: 3,
};

export const PREDICTION_STATES = {
  STABLE: "Stable",
  WARNING: "Warning",
  HIGH_RISK: "High Risk",
};

