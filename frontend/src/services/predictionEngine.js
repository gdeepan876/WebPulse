// Transparent rule-based & trend-based network degradation predictor
// Estimates risk from recent latency trend and failure rate (not ML).

import {
  DEFAULT_PREDICTION_THRESHOLDS,
  PREDICTION_STATES,
} from "./predictionConfig.js";

export const NETWORK_STATES = {
  HEALTHY: "HEALTHY",
  DEGRADING: "DEGRADING",
  CRITICAL: "CRITICAL",
  OFFLINE: "OFFLINE",
};

/**
 * Map internal state to Network Status card label: Online | Weak | Offline
 */
export function getDisplayStatus(state) {
  if (state === NETWORK_STATES.OFFLINE) return "Offline";
  if (state === NETWORK_STATES.DEGRADING || state === NETWORK_STATES.CRITICAL) {
    return "Weak";
  }
  return "Online";
}

/**
 * Analyze recent network measurements using configurable thresholds.
 * Always produces one of three prediction states: Stable, Warning, or High Risk.
 */
export function analyzeNetwork(
  samples,
  isBrowserOnline = true,
  customThresholds = {}
) {
  const cfg = { ...DEFAULT_PREDICTION_THRESHOLDS, ...customThresholds };

  if (!isBrowserOnline) {
    const metrics = computeMetrics(samples, cfg);
    return {
      predictionState: PREDICTION_STATES.HIGH_RISK,
      state: NETWORK_STATES.OFFLINE,
      displayStatus: "Offline",
      riskScore: 100,
      reason:
        "Browser reports no active connection (navigator.onLine = false). Operating from IndexedDB cache until connectivity returns.",
      recommendation:
        "Local offline storage and sync queue are active.",
      metrics,
    };
  }

  if (!samples || samples.length === 0) {
    return {
      predictionState: PREDICTION_STATES.STABLE,
      state: NETWORK_STATES.HEALTHY,
      displayStatus: "Online",
      riskScore: 0,
      reason: "Collecting initial latency measurements to establish a baseline.",
      recommendation: "Normal online operation.",
      metrics: computeMetrics([], cfg),
    };
  }

  const windowSamples = samples.slice(-cfg.windowSize);
  const metrics = computeMetrics(windowSamples, cfg);

  const riskScore = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        metrics.failureRate * 60 +
          Math.max(0, Math.min(30, metrics.trendSlope * 0.6)) +
          Math.max(0, Math.min(25, (metrics.recentAvg - cfg.warningLatencyMs) * 0.07))
      )
    )
  );

  // 1. High Risk: consecutive failures (connectivity likely lost)
  if (metrics.consecutiveFailures >= cfg.consecutiveFailuresHighRisk) {
    return {
      predictionState: PREDICTION_STATES.HIGH_RISK,
      state: NETWORK_STATES.OFFLINE,
      displayStatus: "Offline",
      riskScore: 100,
      reason: `${metrics.consecutiveFailures} consecutive requests failed, indicating likely loss of connectivity.`,
      recommendation:
        "Offline-first mode active. Edits are saved in IndexedDB and queued for sync.",
      metrics,
    };
  }

  // 2. High Risk: high failure rate, severe latency, or rapid climb
  const highFail = metrics.failureRate >= cfg.highRiskFailureRate;
  const highLat = metrics.recentAvg >= cfg.highRiskLatencyMs;
  const steepClimb =
    metrics.recentAvg >= cfg.warningLatencyMs * 1.8 &&
    metrics.trendSlope >= cfg.highRiskSlopeMs;

  if (highFail || highLat || steepClimb) {
    const reasons = [];
    if (highFail) {
      reasons.push(
        `request failure rate reached ${Math.round(metrics.failureRate * 100)}% (threshold ${Math.round(cfg.highRiskFailureRate * 100)}%)`
      );
    }
    if (highLat) {
      reasons.push(
        `average latency reached ${metrics.recentAvg} ms (threshold ${cfg.highRiskLatencyMs} ms)`
      );
    }
    if (steepClimb) {
      reasons.push(`latency is climbing rapidly (+${metrics.trendSlope} ms/check)`);
    }

    return {
      predictionState: PREDICTION_STATES.HIGH_RISK,
      state: NETWORK_STATES.CRITICAL,
      displayStatus: "Weak",
      riskScore: Math.max(riskScore, 78),
      reason: `Elevated risk of connectivity disruption: ${reasons.join(", ")}.`,
      recommendation:
        "Pre-caching important data and prioritizing local IndexedDB reads.",
      metrics,
    };
  }

  // 3. Warning: upward trend, baseline spike, or early failures
  const rising =
    metrics.trendSlope >= cfg.warningSlopeMs &&
    metrics.recentAvg >= cfg.warningLatencyMs * 0.8;
  const aboveBaseline =
    metrics.baselineAvg > 0 &&
    metrics.recentAvg >= metrics.baselineAvg * cfg.baselineMultiplier &&
    metrics.recentAvg >= cfg.warningLatencyMs;
  const earlyFailures = metrics.failureRate > cfg.warningFailureRate;

  if (rising || aboveBaseline || earlyFailures) {
    const reasons = [];
    if (rising) {
      reasons.push(`average latency is increasing (+${metrics.trendSlope} ms/check)`);
    }
    if (aboveBaseline) {
      reasons.push(
        `recent average (${metrics.recentAvg} ms) is ${(metrics.recentAvg / metrics.baselineAvg).toFixed(1)}x above baseline (${metrics.baselineAvg} ms)`
      );
    }
    if (earlyFailures) {
      reasons.push(
        `failure rate rose to ${Math.round(metrics.failureRate * 100)}% (threshold ${Math.round(cfg.warningFailureRate * 100)}%)`
      );
    }

    return {
      predictionState: PREDICTION_STATES.WARNING,
      state: NETWORK_STATES.DEGRADING,
      displayStatus: "Weak",
      riskScore: Math.max(riskScore, 45),
      reason: `Moderate degradation risk observed: ${reasons.join("; ")}.`,
      recommendation:
        "Proactively smart-caching critical tasks in IndexedDB before connectivity drops.",
      metrics,
    };
  }

  // 4. Stable
  return {
    predictionState: PREDICTION_STATES.STABLE,
    state: NETWORK_STATES.HEALTHY,
    displayStatus: "Online",
    riskScore,
    reason: `Average latency (${metrics.recentAvg} ms) and failure rate (${Math.round(metrics.failureRate * 100)}%) remain within normal thresholds.`,
    recommendation: "Normal online operation with continuous trend monitoring active.",
    metrics,
  };
}

function computeMetrics(windowSamples, cfg) {
  const total = windowSamples.length;
  if (total === 0) {
    return {
      latestLatency: 0,
      recentAvg: 0,
      baselineAvg: 0,
      trendSlope: 0,
      isLatencyIncreasing: false,
      failureRate: 0,
      consecutiveFailures: 0,
      totalSamples: 0,
      failedCount: 0,
    };
  }

  const failedCount = windowSamples.filter((s) => !s.ok).length;
  const failureRate = failedCount / total;

  let consecutiveFailures = 0;
  for (let i = total - 1; i >= 0; i -= 1) {
    if (!windowSamples[i].ok) {
      consecutiveFailures += 1;
    } else {
      break;
    }
  }

  const successfulLatencies = windowSamples
    .filter((s) => s.ok && typeof s.latencyMs === "number")
    .map((s) => s.latencyMs);

  if (successfulLatencies.length === 0) {
    return {
      latestLatency: 0,
      recentAvg: 0,
      baselineAvg: 0,
      trendSlope: 0,
      isLatencyIncreasing: false,
      failureRate,
      consecutiveFailures,
      totalSamples: total,
      failedCount,
    };
  }

  const latestLatency = successfulLatencies[successfulLatencies.length - 1];
  const recentSlice = successfulLatencies.slice(-cfg.recentSampleCount);
  const recentAvg = Math.round(
    recentSlice.reduce((sum, val) => sum + val, 0) / recentSlice.length
  );

  const baselineSlice = successfulLatencies.slice(
    0,
    Math.max(1, successfulLatencies.length - cfg.recentSampleCount)
  );
  const baselineAvg = Math.round(
    baselineSlice.reduce((sum, val) => sum + val, 0) / baselineSlice.length
  );

  const slopeSlice = successfulLatencies.slice(-cfg.slopeSampleCount);
  let trendSlope = 0;
  if (slopeSlice.length >= 2) {
    const first = slopeSlice[0];
    const last = slopeSlice[slopeSlice.length - 1];
    trendSlope = Math.round((last - first) / (slopeSlice.length - 1));
  }

  return {
    latestLatency,
    recentAvg,
    baselineAvg,
    trendSlope,
    isLatencyIncreasing: trendSlope > 5,
    failureRate,
    consecutiveFailures,
    totalSamples: total,
    failedCount,
  };
}
