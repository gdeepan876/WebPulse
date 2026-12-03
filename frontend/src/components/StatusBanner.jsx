import { AlertTriangle, CheckCircle2, ShieldAlert, Sparkles } from "lucide-react";
import { PREDICTION_STATES } from "../services/predictionConfig";

const STATE_CONFIG = {
  [PREDICTION_STATES.STABLE]: {
    className: "banner banner-healthy",
    pillClass: "pred-pill pred-stable",
    icon: CheckCircle2,
    title: "Degradation Prediction: Stable",
  },
  [PREDICTION_STATES.WARNING]: {
    className: "banner banner-degrading",
    pillClass: "pred-pill pred-warning",
    icon: AlertTriangle,
    title: "Degradation Prediction: Warning",
  },
  [PREDICTION_STATES.HIGH_RISK]: {
    className: "banner banner-critical",
    pillClass: "pred-pill pred-high-risk",
    icon: ShieldAlert,
    title: "Degradation Prediction: High Risk",
  },
};

export default function StatusBanner({ prediction, smartCacheInfo, isSyncing }) {
  const predState = prediction.predictionState || PREDICTION_STATES.STABLE;
  const config = STATE_CONFIG[predState] || STATE_CONFIG[PREDICTION_STATES.STABLE];
  const Icon = config.icon;
  const { metrics } = prediction;

  return (
    <section className={config.className} role="status" aria-live="polite">
      <div className="banner-left">
        <div className="banner-icon-box">
          <Icon size={22} />
        </div>
        <div>
          <div className="banner-badge-row">
            <span className={config.pillClass}>{predState.toUpperCase()}</span>
            <span className="pill pill-syncing">
              Risk Score: {prediction.riskScore ?? 0}/100
            </span>
            <span className="pill pill-trend">
              Trend: {metrics.isLatencyIncreasing ? "Increasing" : "Steady"} (
              {metrics.trendSlope > 0 ? `+${metrics.trendSlope}` : metrics.trendSlope} ms/check)
            </span>
            {isSyncing && (
              <span className="pill pill-syncing">
                <Sparkles size={12} /> Auto-syncing queue...
              </span>
            )}
          </div>
          <div className="banner-title">{config.title}</div>
          <p className="banner-reason">{prediction.reason}</p>
          <p className="banner-rec">{prediction.recommendation}</p>
        </div>
      </div>

      {smartCacheInfo && (
        <div className="banner-meta">
          <span className="meta-label">Smart Cache Ready</span>
          <span className="meta-value">
            {smartCacheInfo.totalCached} tasks cached ({smartCacheInfo.importantCount} priority)
          </span>
          <span className="meta-time">
            Protected at {new Date(smartCacheInfo.timestamp).toLocaleTimeString()}
          </span>
        </div>
      )}
    </section>
  );
}
