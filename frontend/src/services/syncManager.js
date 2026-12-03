// Automatic synchronization manager: replays queued offline edits to POST /api/sync
// Uses client_uid to prevent duplicate tasks even if sync requests are retried.

import { getSimulatorMode, timedFetch } from "./apiClient";
import {
  clearSyncQueue,
  getSyncQueue,
  replaceAllTasksLocal,
  setMeta,
} from "./indexedDb";

let isSyncing = false;

export async function syncPendingChanges() {
  if (isSyncing) return { skipped: true };
  if (!navigator.onLine || getSimulatorMode() === "offline") {
    return { skipped: true, reason: "offline" };
  }

  const queue = await getSyncQueue();
  if (queue.length === 0) {
    return { syncedCount: 0 };
  }

  isSyncing = true;
  try {
    const items = queue.map((entry) => ({
      action: entry.action,
      task_id: entry.taskId,
      temp_id: typeof entry.taskId === "string" ? entry.taskId : null,
      client_uid:
        entry.clientUid ||
        (typeof entry.taskId === "string" ? entry.taskId : null),
      payload: entry.payload || {},
    }));

    const response = await timedFetch(
      "/api/sync",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      },
      { recordSample: false, applySimulation: false, timeoutMs: 6000 }
    );

    const data = await response.json();
    await clearSyncQueue();

    const syncedTasks = (data.tasks || []).map((t) => ({
      ...t,
      syncStatus: "synced",
    }));
    await replaceAllTasksLocal(syncedTasks);

    const syncedAt = new Date().toISOString();
    const statusInfo = {
      status: "success",
      count: data.synced_count,
      message: `Synchronized ${data.synced_count} change(s) successfully.`,
      timestamp: syncedAt,
    };
    await setMeta("lastSync", statusInfo);

    return {
      status: "success",
      syncedCount: data.synced_count,
      tasks: syncedTasks,
      syncRecord: data.sync_record,
      syncedAt,
    };
  } catch (err) {
    const failedAt = new Date().toISOString();
    const failInfo = {
      status: "failed",
      count: queue.length,
      message: `Sync failed (${err.message}). Pending changes remain safely in IndexedDB.`,
      timestamp: failedAt,
    };
    await setMeta("lastSync", failInfo);
    throw err;
  } finally {
    isSyncing = false;
  }
}

export async function fetchSyncHistory(limit = 20) {
  const response = await timedFetch(
    `/api/sync/history?limit=${limit}`,
    { method: "GET" },
    { recordSample: false, applySimulation: false, timeoutMs: 3500 }
  );
  return response.json();
}
