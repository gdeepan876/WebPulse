import { Activity } from "lucide-react";

export default function RecentActivity({ activityLog, limit = 8 }) {
  const visibleLogs = activityLog.slice(0, limit);

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2>
            <Activity size={18} className="inline-icon icon-cyan" /> Recent Network Activity
          </h2>
          <p className="card-subtitle">
            Live stream of latency alerts, smart pre-caching, and sync events
          </p>
        </div>
      </div>

      {visibleLogs.length === 0 ? (
        <div className="empty-state">Monitoring started. Activity will appear here.</div>
      ) : (
        <ul className="log-list">
          {visibleLogs.map((entry) => (
            <li key={entry.id} className={`log-item log-${entry.level}`}>
              <span className="log-dot" />
              <span className="log-msg">{entry.message}</span>
              <span className="log-time">{entry.time}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

