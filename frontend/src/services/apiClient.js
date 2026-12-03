// Timed fetch wrapper + demo network simulator controls
// Automatically uses the live FastAPI backend when running, and falls back
// to realistic demo telemetry when testing the frontend standalone.

let simulatorMode = "normal"; // 'normal' | 'degrading' | 'packet_loss' | 'offline'
let degradingStep = 0;
let sampleListeners = [];
let backendReachable = false;

export function getSimulatorMode() {
  return simulatorMode;
}

export function isBackendReachable() {
  return backendReachable;
}

export function setSimulatorMode(mode) {
  simulatorMode = mode;
  if (mode === "degrading") {
    degradingStep = 0;
  }
}

export function onNetworkSample(listener) {
  sampleListeners.push(listener);
  return () => {
    sampleListeners = sampleListeners.filter((fn) => fn !== listener);
  };
}

function notifySample(sample) {
  for (const listener of sampleListeners) {
    listener(sample);
  }
}

function getSimulationParams() {
  if (simulatorMode === "offline") {
    return { blockClient: true, delayMs: 0, fail: true };
  }
  if (simulatorMode === "degrading") {
    degradingStep += 1;
    const delayMs = Math.min(820, 55 + degradingStep * 65);
    const fail = degradingStep >= 9 && degradingStep % 3 === 0;
    return { blockClient: false, delayMs, fail };
  }
  if (simulatorMode === "packet_loss") {
    return {
      blockClient: false,
      delayMs: 185 + Math.floor(Math.random() * 140),
      fail: Math.random() < 0.42,
    };
  }
  return { blockClient: false, delayMs: 0, fail: false };
}

function appendSimQuery(url, delayMs, fail) {
  if (!delayMs && !fail) return url;
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}delay_ms=${delayMs}&fail=${fail}`;
}

/**
 * Probe /api/health. Uses FastAPI if available; otherwise generates realistic
 * frontend demo telemetry so the UI can be previewed and tested standalone.
 */
export async function probeHealth() {
  const sim = getSimulationParams();
  const start = performance.now();

  if (!navigator.onLine || sim.blockClient) {
    const sample = {
      timestamp: Date.now(),
      latencyMs: null,
      ok: false,
      status: 0,
      url: "/api/health",
      label: "Offline",
      source: backendReachable ? "live" : "demo",
    };
    notifySample(sample);
    return { ok: false, sample, backendConnected: backendReachable };
  }

  const targetUrl = appendSimQuery("/api/health", sim.delayMs, sim.fail);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const response = await fetch(targetUrl, { method: "GET", signal: controller.signal });
    const measured = Math.round(performance.now() - start);

    // Vite proxy returns 500/502/504 when FastAPI isn't started yet
    const proxyUnavailable = response.status >= 500 && !sim.fail;
    if (proxyUnavailable && !backendReachable) {
      return emitDemoHealthSample(sim);
    }

    if (response.ok) {
      backendReachable = true;
    }

    const sample = {
      timestamp: Date.now(),
      latencyMs: measured,
      ok: response.ok,
      status: response.status,
      url: "/api/health",
      label: response.ok ? `${measured} ms` : `HTTP ${response.status}`,
      source: "live",
    };
    notifySample(sample);
    return { ok: response.ok, sample, backendConnected: true };
  } catch {
    if (!backendReachable) {
      return emitDemoHealthSample(sim);
    }
    const latencyMs = Math.round(performance.now() - start);
    const sample = {
      timestamp: Date.now(),
      latencyMs,
      ok: false,
      status: 0,
      url: "/api/health",
      label: "Failed",
      source: "live",
    };
    notifySample(sample);
    return { ok: false, sample, backendConnected: false };
  } finally {
    clearTimeout(timer);
  }
}

function emitDemoHealthSample(sim) {
  const base = 36 + Math.floor(Math.random() * 18);
  const latencyMs = sim.delayMs > 0 ? sim.delayMs + Math.floor(Math.random() * 24) : base;
  const ok = !sim.fail;

  const sample = {
    timestamp: Date.now(),
    latencyMs: ok ? latencyMs : latencyMs,
    ok,
    status: ok ? 200 : 503,
    url: "/api/health",
    label: ok ? `${latencyMs} ms (Demo)` : "Simulated Failure",
    source: "demo",
  };
  notifySample(sample);
  return { ok, sample, backendConnected: false };
}

/**
 * Fetch wrapper for task & metrics API calls.
 */
export async function timedFetch(url, options = {}, config = {}) {
  const { recordSample = true, applySimulation = true, timeoutMs = 4000 } = config;
  const start = performance.now();

  const sim = applySimulation
    ? getSimulationParams()
    : { blockClient: false, delayMs: 0, fail: false };

  if (!navigator.onLine || sim.blockClient) {
    if (recordSample) {
      notifySample({
        timestamp: Date.now(),
        latencyMs: null,
        ok: false,
        status: 0,
        url,
        label: "Offline",
      });
    }
    throw new Error("Network is offline");
  }

  const targetUrl = appendSimQuery(url, sim.delayMs, sim.fail);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(targetUrl, {
      ...options,
      signal: controller.signal,
    });
    const latencyMs = Math.round(performance.now() - start);
    const ok = response.ok;

    if (ok) {
      backendReachable = true;
    }

    if (recordSample) {
      notifySample({
        timestamp: Date.now(),
        latencyMs,
        ok,
        status: response.status,
        url,
        label: ok ? `${latencyMs} ms` : `HTTP ${response.status}`,
      });
    }

    if (!ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return response;
  } catch (err) {
    const latencyMs = Math.round(performance.now() - start);
    if (recordSample) {
      notifySample({
        timestamp: Date.now(),
        latencyMs: err.name === "AbortError" ? timeoutMs : latencyMs,
        ok: false,
        status: 0,
        url,
        label: "Request Failed",
      });
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
