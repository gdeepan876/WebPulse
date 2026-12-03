import { AlertCircle, CheckCircle2, Clock, RefreshCw } from "lucide-react";

export default function SyncQueuePanel({
  syncQueue,
  syncHistory,
  lastSyncInfo,
  isSyncing,
  onManualSync,
}) {
  return (
    <div className="sync-section">
      {lastSyncInfo && (
        <div
          className={`sync-status-banner ${
            lastSyncInfo.status === "failed"
              ? "sync-status-failed"
              : "sync-status-success"
          }`}
          role="status"
        >
          {lastSyncInfo.status === "failed" ? (
            <AlertCircle size={18} />
          ) : (
            <CheckCircle2 size={18} />
          )}
          <div className="sync-status-text">
            <strong>
              {lastSyncInfo.status === "failed"
                ? "Last Synchronization Failed"
                : "Last Synchronization Succeeded"}
            </strong>
            <span>
              {" — "}
              {lastSyncInfo.message} (
              {new Date(lastSyncInfo.timestamp).toLocaleTimeString()})
            </span>
          </div>
        </div>
      )}

      <div className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h2>Pending Offline Changes ({syncQueue.length})</h2>
              <p className="card-subtitle">
                Saved persistently in IndexedDB across refreshes until synced
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={syncQueue.length === 0 || isSyncing}
              onClick={onManualSync}
            >
              <RefreshCw size={15} className={isSyncing ? "spin" : ""} /> Sync Now
            </button>
          </div>

          {syncQueue.length === 0 ? (
            <div className="empty-state">
              Zero pending changes. IndexedDB and SQLite are in sync.
            </div>
          ) : (
            <ul className="queue-list">
              {syncQueue.map((item) => (
                <li key={item.queueId} className="queue-item">
                  <span className={`badge action-${item.action.toLowerCase()}`}>
                    {item.action}
                  </span>
                  <span className="queue-text">
                    {item.payload?.title || `Task #${item.taskId}`}
                  </span>
                  <span className="queue-time">
                    {new Date(item.createdAt).toLocaleTimeString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2>Sync History</h2>
              <p className="card-subtitle">
                Successful and failed synchronization attempts
              </p>
            </div>
          </div>

          {syncHistory.length === 0 ? (
            <div className="empty-state">No sync batches recorded yet.</div>
          ) : (
            <ul className="queue-list">
              {syncHistory.map((item) => {
                const isFailed = item.status === "Failed";
                return (
                  <li key={item.id} className="queue-item">
                    {isFailed ? (
                      <AlertCircle size={16} className="icon-red" />
                    ) : (
                      <CheckCircle2 size={16} className="icon-cyan" />
                    )}
                    <div className="queue-text">
                      <strong>
                        {item.status}: {item.count} item(s)
                      </strong>
                      <div className="sync-note">{item.note}</div>
                    </div>
                    <span className="queue-time">
                      <Clock size={12} /> {item.time}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
