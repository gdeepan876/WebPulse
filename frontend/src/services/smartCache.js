// Smart pre-caching + backend network telemetry & prediction API helpers

import { timedFetch } from "./apiClient";
import { mergeServerTasksLocal, setMeta } from "./indexedDb";

let lastPrefetchAt = 0;
const PREFETCH_COOLDOWN_MS = 8000;

export async function runSmartCache({ force = false } = {}) {
  const now = Date.now();
  if (!force && now - lastPrefetchAt < PREFETCH_COOLDOWN_MS) {
    return null;
  }

  try {
    lastPrefetchAt = now;
    const response = await timedFetch(
      "/api/tasks",
      { method: "GET" },
      { recordSample: false, applySimulation: false, timeoutMs: 3500 }
    );
    const serverTasks = await response.json();
    const mergedTasks = await mergeServerTasksLocal(serverTasks);

    const importantCount = mergedTasks.filter(
      (t) => t.priority === "high" || !t.completed
    ).length;

    const timestamp = new Date().toISOString();
    await setMeta("lastSmartCache", {
      timestamp,
      totalCached: mergedTasks.length,
      importantCount,
    });

    return { timestamp, tasks: mergedTasks, importantCount };
  } catch {
    return null;
  }
}

export async function sendNetworkMeasurement({
  latencyMs,
  success,
  statusCode = 200,
  endpoint = "/api/health",
  networkStatus = "Online",
}) {
  try {
    const response = await timedFetch(
      "/api/network/measure",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latency_ms: latencyMs,
          success,
          status_code: statusCode,
          endpoint,
          network_status: networkStatus,
        }),
      },
      { recordSample: false, applySimulation: false, timeoutMs: 2500 }
    );
    return await response.json();
  } catch {
    return null;
  }
}

export async function fetchNetworkHistory(limit = 30) {
  try {
    const response = await timedFetch(
      `/api/network/history?limit=${limit}`,
      { method: "GET" },
      { recordSample: false, applySimulation: false, timeoutMs: 3000 }
    );
    return await response.json();
  } catch {
    return null;
  }
}

export async function requestBackendPrediction(
  samples,
  isBrowserOnline = true,
  thresholds = null
) {
  try {
    const payloadSamples = samples.slice(-12).map((s) => ({
      latency_ms: typeof s.latencyMs === "number" ? s.latencyMs : null,
      success: Boolean(s.ok),
    }));

    const body = {
      samples: payloadSamples,
      is_browser_online: isBrowserOnline,
    };

    if (thresholds) {
      body.thresholds = {
        window_size: thresholds.windowSize,
        recent_sample_count: thresholds.recentSampleCount,
        slope_sample_count: thresholds.slopeSampleCount,
        warning_latency_ms: thresholds.warningLatencyMs,
        high_risk_latency_ms: thresholds.highRiskLatencyMs,
        warning_slope_ms: thresholds.warningSlopeMs,
        high_risk_slope_ms: thresholds.highRiskSlopeMs,
        baseline_multiplier: thresholds.baselineMultiplier,
        warning_failure_rate: thresholds.warningFailureRate,
        high_risk_failure_rate: thresholds.highRiskFailureRate,
        consecutive_failures_high_risk: thresholds.consecutiveFailuresHighRisk,
      };
    }

    const response = await timedFetch(
      "/api/prediction",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
      { recordSample: false, applySimulation: false, timeoutMs: 2500 }
    );
    return await response.json();
  } catch {
    return null;
  }
}
