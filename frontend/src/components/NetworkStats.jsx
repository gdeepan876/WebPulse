import {
  AlertOctagon,
  CloudCog,
  Gauge,
  Wifi,
  WifiLow,
  WifiOff,
} from "lucide-react";

export default function NetworkStats({
  prediction,
  syncQueueCount,
  totalFailedRequests,
  onGoToSync,
}) {
  const { metrics, displayStatus } = prediction;
  const statusLower = displayStatus.toLowerCase();

  const StatusIcon =
    displayStatus === "Offline"
      ? WifiOff
      : displayStatus === "Weak"
      ? WifiLow
      : Wifi;

  const statusSub =
    displayStatus === "Offline"
      ? "Local IndexedDB active"
      : displayStatus === "Weak"
      ? "Degradation predicted"
      : "Stable connection";

  const slopeSign = metrics.trendSlope > 0 ? "+" : "";

  return (
    <section className="stats-grid">
      <div className={`stat-card stat-status stat-status-${statusLower}`}>
        <div className="stat-header">
          <span>Network Status</span>
          <StatusIcon size={20} />
        </div>
        <div className="stat-value status-word">{displayStatus}</div>
        <div className="stat-foot">{statusSub}</div>
      </div>

      <div className="stat-card stat-cyan">
        <div className="stat-header">
          <span>Current Latency</span>
          <Gauge size={20} className="icon-cyan" />
        </div>
        <div className="stat-value">
          {displayStatus === "Offline" ? "—" : `${metrics.latestLatency} ms`}
        </div>
        <div className="stat-foot">
          Recent avg: {metrics.recentAvg} ms • Trend: {slopeSign}
          {metrics.trendSlope} ms
        </div>
      </div>

      <div className="stat-card stat-purple">
        <div className="stat-header">
          <span>Failed Requests</span>
          <AlertOctagon size={20} className="icon-purple" />
        </div>
        <div className="stat-value">{totalFailedRequests}</div>
        <div className="stat-foot">
          Window failure rate: {Math.round((metrics.failureRate || 0) * 100)}%
        </div>
      </div>

      <div
        className="stat-card stat-blue stat-clickable"
        onClick={onGoToSync}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") onGoToSync();
        }}
      >
        <div className="stat-header">
          <span>Pending Offline Changes</span>
          <CloudCog size={20} className="icon-blue" />
        </div>
        <div className="stat-value">{syncQueueCount}</div>
        <div className="stat-foot">
          {syncQueueCount > 0
            ? "Queued in IndexedDB • Click to inspect"
            : "All local changes synced"}
        </div>
      </div>
    </section>
  );
}
