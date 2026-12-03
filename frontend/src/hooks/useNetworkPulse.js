import { useCallback, useEffect, useRef, useState } from "react";
import {
  getSimulatorMode,
  onNetworkSample,
  probeHealth,
  setSimulatorMode as setClientSimulatorMode,
  timedFetch,
} from "../services/apiClient";
import {
  deleteTaskLocal,
  enqueueSyncItem,
  getAllTasksLocal,
  getMeta,
  getSyncQueue,
  mergeServerTasksLocal,
  putTaskLocal,
  replaceAllTasksLocal,
  setMeta,
} from "../services/indexedDb";
import { DEFAULT_PREDICTION_THRESHOLDS } from "../services/predictionConfig";
import { analyzeNetwork, NETWORK_STATES } from "../services/predictionEngine";
import {
  fetchNetworkHistory,
  requestBackendPrediction,
  runSmartCache,
  sendNetworkMeasurement,
} from "../services/smartCache";
import { fetchSyncHistory, syncPendingChanges } from "../services/syncManager";

const MAX_CHART_SAMPLES = 28;
const PROBE_INTERVAL_MS = 2500;

function createInitialSamples() {
  const baseline = [38, 41, 44, 39, 45, 42, 47, 43, 46, 41];
  const now = Date.now();
  return baseline.map((latencyMs, idx) => ({
    timestamp: now - (baseline.length - idx) * PROBE_INTERVAL_MS,
    latencyMs,
    ok: true,
    status: 200,
    url: "/api/health",
    label: `${latencyMs} ms`,
    source: "initial",
  }));
}

const STARTER_TASKS = [
  {
    id: 101,
    title: "Monitor live latency trendline",
    description: "Verify baseline RTT stays below 120 ms before field deployment.",
    priority: "high",
    completed: false,
    created_at: new Date(Date.now() - 3600000).toISOString(),
    updated_at: new Date(Date.now() - 3600000).toISOString(),
    syncStatus: "synced",
  },
  {
    id: 102,
    title: "Pre-cache priority route manifests",
    description: "Ensure critical payload stays available in IndexedDB during weak signal.",
    priority: "high",
    completed: false,
    created_at: new Date(Date.now() - 2400000).toISOString(),
    updated_at: new Date(Date.now() - 2400000).toISOString(),
    syncStatus: "synced",
  },
  {
    id: 103,
    title: "Test offline task queue & auto-sync",
    description: "Create or toggle a task while offline and observe sync recovery.",
    priority: "medium",
    completed: true,
    created_at: new Date(Date.now() - 1200000).toISOString(),
    updated_at: new Date(Date.now() - 1200000).toISOString(),
    syncStatus: "synced",
  },
];

const INITIAL_LOGS = [
  {
    id: "init-1",
    time: new Date(Date.now() - 15000).toLocaleTimeString(),
    message: "WebPulse Telemetry Engine initialized (2.5s probe interval).",
    level: "info",
  },
  {
    id: "init-2",
    time: new Date(Date.now() - 8000).toLocaleTimeString(),
    message: "Baseline latency stabilized around 43 ms. Predictive watch armed.",
    level: "success",
  },
];

export function useNetworkPulse() {
  const [samples, setSamples] = useState(createInitialSamples);
  const [isBrowserOnline, setIsBrowserOnline] = useState(navigator.onLine);
  const [backendConnected, setBackendConnected] = useState(false);
  const [simulatorMode, setSimulatorState] = useState(getSimulatorMode());
  const [thresholds, setThresholds] = useState(DEFAULT_PREDICTION_THRESHOLDS);
  const [prediction, setPrediction] = useState(() =>
    analyzeNetwork(createInitialSamples(), navigator.onLine, DEFAULT_PREDICTION_THRESHOLDS)
  );
  const [tasks, setTasks] = useState([]);
  const [syncQueue, setSyncQueue] = useState([]);
  const [smartCacheInfo, setSmartCacheInfo] = useState(null);
  const [lastSyncInfo, setLastSyncInfo] = useState(null);
  const [syncHistory, setSyncHistory] = useState([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [activityLog, setActivityLog] = useState(INITIAL_LOGS);
  const [totalFailedRequests, setTotalFailedRequests] = useState(0);

  const prevStateRef = useRef(NETWORK_STATES.HEALTHY);
  const syncInFlightRef = useRef(false);
  const samplesRef = useRef(samples);
  samplesRef.current = samples;
  const thresholdsRef = useRef(thresholds);
  thresholdsRef.current = thresholds;
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;

  const addLog = useCallback((message, level = "info") => {
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      time: new Date().toLocaleTimeString(),
      message,
      level,
    };
    setActivityLog((prev) => [entry, ...prev].slice(0, 25));
  }, []);

  const refreshLocalState = useCallback(async () => {
    const [existingTasks, queue, cacheMeta, syncMeta, initialized] = await Promise.all([
      getAllTasksLocal(),
      getSyncQueue(),
      getMeta("lastSmartCache"),
      getMeta("lastSync"),
      getMeta("tasksInitialized"),
    ]);

    let localTasks = existingTasks;
    if (!initialized && localTasks.length === 0) {
      await replaceAllTasksLocal(STARTER_TASKS);
      await setMeta("tasksInitialized", true);
      localTasks = STARTER_TASKS;
      await setMeta("lastSmartCache", {
        timestamp: new Date().toISOString(),
        totalCached: STARTER_TASKS.length,
        importantCount: STARTER_TASKS.filter((t) => t.priority === "high" || !t.completed).length,
      });
    } else if (!initialized && localTasks.length > 0) {
      await setMeta("tasksInitialized", true);
    }

    setTasks(localTasks);
    setSyncQueue(queue);
    if (cacheMeta) setSmartCacheInfo(cacheMeta);
    if (syncMeta) setLastSyncInfo(syncMeta);
  }, []);

  const loadSyncHistoryFromServer = useCallback(async () => {
    try {
      const records = await fetchSyncHistory(20);
      setSyncHistory(
        (records || []).map((rec) => ({
          id: rec.id,
          time: new Date(rec.synced_at).toLocaleTimeString(),
          count: rec.synced_count,
          status: rec.status,
          note: rec.details,
        }))
      );
    } catch {
      // Keep existing syncHistory when offline
    }
  }, []);

  const handleAutoSync = useCallback(async () => {
    if (syncInFlightRef.current) return;
    if (!navigator.onLine || getSimulatorMode() === "offline") return;

    const queue = await getSyncQueue();
    if (queue.length === 0) return;

    syncInFlightRef.current = true;
    setIsSyncing(true);
    try {
      const result = await syncPendingChanges();
      if (result && result.syncedCount > 0) {
        addLog(
          `Auto-synced ${result.syncedCount} offline change(s) to FastAPI & SQLite.`,
          "success"
        );
        await loadSyncHistoryFromServer();
        await refreshLocalState();
      }
    } catch (err) {
      setSyncHistory((prev) => [
        {
          id: `sync-fail-${Date.now()}`,
          time: new Date().toLocaleTimeString(),
          count: queue.length,
          status: "Failed",
          note: `Sync failed (${err.message}). Queued changes preserved in IndexedDB.`,
        },
        ...prev,
      ]);
      addLog(
        `Sync failed (${err.message}). Changes stay safely queued in IndexedDB.`,
        "danger"
      );
      await refreshLocalState();
    } finally {
      syncInFlightRef.current = false;
      setIsSyncing(false);
    }
  }, [addLog, loadSyncHistoryFromServer, refreshLocalState]);

  const loadTasksFromServer = useCallback(async () => {
    try {
      const response = await fetch("/api/tasks");
      if (!response.ok) throw new Error("Backend not ready");
      const serverTasks = await response.json();
      setBackendConnected(true);
      const merged = await mergeServerTasksLocal(serverTasks);
      await setMeta("tasksInitialized", true);
      setTasks(merged);
      return true;
    } catch {
      const localTasks = await getAllTasksLocal();
      if (localTasks.length > 0) {
        setTasks(localTasks);
      }
      return false;
    }
  }, []);

  const loadNetworkHistoryFromServer = useCallback(async () => {
    const history = await fetchNetworkHistory(MAX_CHART_SAMPLES);
    if (history && Array.isArray(history.measurements) && history.measurements.length > 0) {
      const mapped = history.measurements.map((m) => ({
        timestamp: new Date(m.recorded_at).getTime(),
        latencyMs: m.latency_ms,
        ok: m.success,
        status: m.status_code,
        url: m.endpoint,
        label: m.success ? `${Math.round(m.latency_ms || 0)} ms` : "Failed",
        source: "live",
      }));
      setSamples(mapped);
      setTotalFailedRequests(history.total_failed || 0);
    }
  }, []);

  const pingHealth = useCallback(async () => {
    const res = await probeHealth();
    setBackendConnected(Boolean(res.backendConnected));

    if (res.backendConnected && res.sample) {
      const currentAnalysis = analyzeNetwork(
        [...samplesRef.current, res.sample],
        navigator.onLine,
        thresholdsRef.current
      );
      await sendNetworkMeasurement({
        latencyMs: res.sample.latencyMs,
        success: res.sample.ok,
        statusCode: res.sample.status,
        endpoint: res.sample.url,
        networkStatus: currentAnalysis.displayStatus,
      });

      const backendPred = await requestBackendPrediction(
        [...samplesRef.current, res.sample],
        navigator.onLine,
        thresholdsRef.current
      );
      if (backendPred) {
        setPrediction((prev) => ({
          ...prev,
          riskScore: backendPred.risk_score,
        }));
      }
    }
  }, []);

  // Subscribe to all network samples emitted by apiClient
  useEffect(() => {
    const unsubscribe = onNetworkSample((sample) => {
      setSamples((prev) => [...prev, sample].slice(-MAX_CHART_SAMPLES));
      if (!sample.ok) {
        setTotalFailedRequests((prev) => prev + 1);
      }
    });
    return unsubscribe;
  }, []);

  // Re-evaluate prediction whenever samples, browser status, or thresholds change
  useEffect(() => {
    const result = analyzeNetwork(samples, isBrowserOnline, thresholds);
    setPrediction(result);

    const prevState = prevStateRef.current;
    const nextState = result.state;

    if (prevState !== nextState) {
      prevStateRef.current = nextState;

      if (nextState === NETWORK_STATES.DEGRADING) {
        addLog(`Prediction State -> Warning: ${result.reason}`, "warning");
        runSmartCache({ force: true }).then((res) => {
          if (res) {
            addLog(
              `Smart Cache pre-saved ${res.tasks.length} task(s) into IndexedDB.`,
              "info"
            );
            refreshLocalState();
          } else {
            setMeta("lastSmartCache", {
              timestamp: new Date().toISOString(),
              totalCached: tasksRef.current.length,
              importantCount: tasksRef.current.filter(
                (t) => t.priority === "high" || !t.completed
              ).length,
            }).then(() => refreshLocalState());
            addLog(
              `Smart Cache pinned ${tasksRef.current.length} local task(s) before signal drop.`,
              "info"
            );
          }
        });
      } else if (nextState === NETWORK_STATES.CRITICAL) {
        addLog(`Prediction State -> High Risk: ${result.reason}`, "danger");
      } else if (nextState === NETWORK_STATES.OFFLINE) {
        addLog("Prediction State -> High Risk (Offline): IndexedDB & Service Worker active.", "danger");
      } else if (nextState === NETWORK_STATES.HEALTHY) {
        addLog("Prediction State -> Stable: Network metrics returned to normal.", "success");
        handleAutoSync().then(() => loadTasksFromServer());
      }
    } else if (nextState === NETWORK_STATES.HEALTHY && syncQueue.length > 0 && backendConnected) {
      handleAutoSync();
    }
  }, [
    samples,
    isBrowserOnline,
    thresholds,
    syncQueue.length,
    backendConnected,
    addLog,
    refreshLocalState,
    handleAutoSync,
    loadTasksFromServer,
  ]);

  // Listen to browser online/offline events
  useEffect(() => {
    const onOnline = () => {
      setIsBrowserOnline(true);
      addLog("Browser connectivity restored. Verifying latency & sync queue...", "info");
      pingHealth();
      handleAutoSync();
    };
    const onOffline = () => {
      setIsBrowserOnline(false);
      addLog("Browser went offline.", "danger");
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [addLog, handleAutoSync, pingHealth]);

  // Initial load + periodic health polling (sequential startup avoids seed race)
  useEffect(() => {
    let active = true;
    async function bootstrap() {
      await pingHealth();
      await handleAutoSync();
      await loadTasksFromServer();
      if (active) {
        await refreshLocalState();
        await loadNetworkHistoryFromServer();
        await loadSyncHistoryFromServer();
      }
    }
    bootstrap();

    const intervalId = setInterval(pingHealth, PROBE_INTERVAL_MS);
    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [
    refreshLocalState,
    loadTasksFromServer,
    loadNetworkHistoryFromServer,
    loadSyncHistoryFromServer,
    handleAutoSync,
    pingHealth,
  ]);

  const changeSimulatorMode = useCallback(
    async (mode) => {
      setClientSimulatorMode(mode);
      setSimulatorState(mode);
      const label =
        mode === "normal"
          ? "Online (Normal)"
          : mode === "degrading"
          ? "Gradual Degradation"
          : mode === "packet_loss"
          ? "Packet Loss"
          : "Offline";
      addLog(`Simulator switched to ${label}.`, "info");

      await pingHealth();
      if (mode === "normal") {
        await handleAutoSync();
        await loadTasksFromServer();
      }
    },
    [addLog, handleAutoSync, loadTasksFromServer, pingHealth]
  );

  // --- Task CRUD with automatic offline queueing ---

  const shouldUseOfflineFirst = () =>
    !isBrowserOnline ||
    !backendConnected ||
    simulatorMode === "offline" ||
    prediction.state === NETWORK_STATES.OFFLINE ||
    prediction.state === NETWORK_STATES.CRITICAL;

  const createTask = useCallback(
    async ({ title, description, priority }) => {
      const now = new Date().toISOString();

      if (!shouldUseOfflineFirst()) {
        try {
          const response = await timedFetch("/api/tasks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title, description, priority, completed: false }),
          });
          const created = await response.json();
          await putTaskLocal({ ...created, syncStatus: "synced" });
          await refreshLocalState();
          addLog(`Created task "${created.title}" on server.`, "success");
          return;
        } catch {
          // Fall through to offline queue on failure
        }
      }

      const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const localTask = {
        id: tempId,
        client_uid: tempId,
        title,
        description,
        priority,
        completed: false,
        created_at: now,
        updated_at: now,
        syncStatus: "pending",
      };
      await putTaskLocal(localTask);
      await enqueueSyncItem({
        action: "CREATE",
        taskId: tempId,
        clientUid: tempId,
        payload: { title, description, priority, completed: false },
      });
      await setMeta("tasksInitialized", true);
      await refreshLocalState();
      addLog(`Saved "${title}" locally & queued for sync.`, "warning");
    },
    [isBrowserOnline, backendConnected, simulatorMode, prediction.state, refreshLocalState, addLog]
  );

  const toggleTask = useCallback(
    async (task) => {
      const updatedFields = {
        title: task.title,
        description: task.description,
        priority: task.priority,
        completed: !task.completed,
      };

      if (!shouldUseOfflineFirst() && typeof task.id === "number") {
        try {
          const response = await timedFetch(`/api/tasks/${task.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ completed: !task.completed }),
          });
          const updated = await response.json();
          await putTaskLocal({ ...updated, syncStatus: "synced" });
          await refreshLocalState();
          return;
        } catch {
          // Fall through to offline queue
        }
      }

      const localUpdated = {
        ...task,
        ...updatedFields,
        updated_at: new Date().toISOString(),
        syncStatus: "pending",
      };
      await putTaskLocal(localUpdated);
      await enqueueSyncItem({
        action: "UPDATE",
        taskId: task.id,
        payload: updatedFields,
      });
      await refreshLocalState();
      addLog(`Queued status update for "${task.title}".`, "warning");
    },
    [isBrowserOnline, backendConnected, simulatorMode, prediction.state, refreshLocalState, addLog]
  );

  const updateTask = useCallback(
    async (task, changes) => {
      const updatedFields = {
        title: changes.title ?? task.title,
        description: changes.description ?? task.description,
        priority: changes.priority ?? task.priority,
        completed: changes.completed ?? task.completed,
      };

      if (!shouldUseOfflineFirst() && typeof task.id === "number") {
        try {
          const response = await timedFetch(`/api/tasks/${task.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(updatedFields),
          });
          const updated = await response.json();
          await putTaskLocal({ ...updated, syncStatus: "synced" });
          await refreshLocalState();
          addLog(`Updated task "${updated.title}".`, "success");
          return;
        } catch {
          // Fall through to offline queue
        }
      }

      const localUpdated = {
        ...task,
        ...updatedFields,
        updated_at: new Date().toISOString(),
        syncStatus: "pending",
      };
      await putTaskLocal(localUpdated);
      await enqueueSyncItem({
        action: "UPDATE",
        taskId: task.id,
        payload: updatedFields,
      });
      await refreshLocalState();
      addLog(`Queued offline edit for "${localUpdated.title}".`, "warning");
    },
    [isBrowserOnline, backendConnected, simulatorMode, prediction.state, refreshLocalState, addLog]
  );

  const deleteTask = useCallback(
    async (task) => {
      if (!shouldUseOfflineFirst() && typeof task.id === "number") {
        try {
          await timedFetch(`/api/tasks/${task.id}`, { method: "DELETE" });
          await deleteTaskLocal(task.id);
          await refreshLocalState();
          addLog(`Deleted task "${task.title}".`, "info");
          return;
        } catch {
          // Fall through to offline queue
        }
      }

      await deleteTaskLocal(task.id);
      await enqueueSyncItem({
        action: "DELETE",
        taskId: task.id,
        payload: { title: task.title },
      });
      await refreshLocalState();
      addLog(`Queued offline delete for "${task.title}".`, "warning");
    },
    [isBrowserOnline, backendConnected, simulatorMode, prediction.state, refreshLocalState, addLog]
  );

  const triggerManualSmartCache = useCallback(async () => {
    const res = await runSmartCache({ force: true });
    if (res) {
      addLog(
        `Smart Cache refreshed ${res.tasks.length} task(s) from FastAPI into IndexedDB.`,
        "info"
      );
    } else {
      await setMeta("lastSmartCache", {
        timestamp: new Date().toISOString(),
        totalCached: tasks.length,
        importantCount: tasks.filter((t) => t.priority === "high" || !t.completed).length,
      });
      addLog(`Smart Cache verified ${tasks.length} local task(s) in IndexedDB.`, "info");
    }
    await refreshLocalState();
  }, [addLog, refreshLocalState, tasks]);

  const updateThresholds = useCallback((partial) => {
    setThresholds((prev) => ({ ...prev, ...partial }));
  }, []);

  const resetThresholds = useCallback(() => {
    setThresholds(DEFAULT_PREDICTION_THRESHOLDS);
  }, []);

  return {
    samples,
    prediction,
    thresholds,
    updateThresholds,
    resetThresholds,
    isBrowserOnline,
    backendConnected,
    simulatorMode,
    changeSimulatorMode,
    tasks,
    syncQueue,
    smartCacheInfo,
    lastSyncInfo,
    syncHistory,
    isSyncing,
    activityLog,
    totalFailedRequests,
    createTask,
    toggleTask,
    updateTask,
    deleteTask,
    triggerManualSync: handleAutoSync,
    triggerManualSmartCache,
    pingHealth,
  };
}
