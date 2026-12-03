// Beginner-friendly IndexedDB wrapper for WebPulse offline storage

const DB_NAME = "webpulse_db";
const DB_VERSION = 1;

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains("tasks")) {
        db.createObjectStore("tasks", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("syncQueue")) {
        db.createObjectStore("syncQueue", { keyPath: "queueId", autoIncrement: true });
      }
      if (!db.objectStoreNames.contains("meta")) {
        db.createObjectStore("meta", { keyPath: "key" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function runTransaction(storeName, mode, operation) {
  return openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const request = operation(store);

        if (request && typeof request === "object" && "onsuccess" in request) {
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        } else {
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        }
      })
  );
}

// --- Task Store Helpers ---

export async function getAllTasksLocal() {
  const tasks = await runTransaction("tasks", "readonly", (store) => store.getAll());
  // Sort newest first by created_at / updated_at
  return (tasks || []).sort((a, b) =>
    String(b.created_at || "").localeCompare(String(a.created_at || ""))
  );
}

export async function putTaskLocal(task) {
  return runTransaction("tasks", "readwrite", (store) => store.put(task));
}

export async function deleteTaskLocal(id) {
  return runTransaction("tasks", "readwrite", (store) => store.delete(id));
}

export async function replaceAllTasksLocal(tasks) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("tasks", "readwrite");
    const store = tx.objectStore("tasks");
    store.clear();
    for (const task of tasks) {
      store.put({ ...task, syncStatus: task.syncStatus || "synced" });
    }
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Merge fresh server tasks into IndexedDB without wiping unsynced offline edits.
 */
export async function mergeServerTasksLocal(serverTasks) {
  const existingTasks = await getAllTasksLocal();
  const queue = await getSyncQueue();

  const pendingDeleteIds = new Set(
    queue.filter((q) => q.action === "DELETE").map((q) => q.taskId)
  );
  const pendingLocalMap = new Map(
    existingTasks
      .filter((t) => t.syncStatus === "pending")
      .map((t) => [t.id, t])
  );

  const merged = [];

  // Keep server tasks unless deleted or modified locally
  for (const serverTask of serverTasks) {
    if (pendingDeleteIds.has(serverTask.id)) {
      continue;
    }
    if (pendingLocalMap.has(serverTask.id)) {
      merged.push(pendingLocalMap.get(serverTask.id));
      pendingLocalMap.delete(serverTask.id);
    } else {
      merged.push({ ...serverTask, syncStatus: "synced" });
    }
  }

  // Add offline-created tasks (temp_* IDs) that don't exist on server yet
  for (const localTask of pendingLocalMap.values()) {
    merged.push(localTask);
  }

  await replaceAllTasksLocal(merged);
  return merged;
}

// --- Sync Queue Helpers ---

export async function getSyncQueue() {
  const items = await runTransaction("syncQueue", "readonly", (store) => store.getAll());
  return (items || []).sort((a, b) => a.queueId - b.queueId);
}

export async function enqueueSyncItem(item) {
  const entry = {
    ...item,
    createdAt: new Date().toISOString(),
  };
  return runTransaction("syncQueue", "readwrite", (store) => store.add(entry));
}

export async function clearSyncQueue() {
  return runTransaction("syncQueue", "readwrite", (store) => store.clear());
}

// --- Metadata Helpers ---

export async function setMeta(key, value) {
  return runTransaction("meta", "readwrite", (store) =>
    store.put({ key, value, updatedAt: new Date().toISOString() })
  );
}

export async function getMeta(key) {
  const result = await runTransaction("meta", "readonly", (store) => store.get(key));
  return result ? result.value : null;
}

