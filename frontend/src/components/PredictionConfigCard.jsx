import { RotateCcw, SlidersHorizontal } from "lucide-react";

export default function PredictionConfigCard({
  thresholds,
  prediction,
  onUpdateThresholds,
  onResetThresholds,
}) {
  const { metrics } = prediction;

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2>
            <SlidersHorizontal size={18} className="inline-icon icon-cyan" />{" "}
            Prediction Rules & Configurable Thresholds
          </h2>
          <p className="card-subtitle">
            Transparent rule-based & trend-based risk estimator (no black-box ML). Adjust
            thresholds live to test sensitivity.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onResetThresholds}
        >
          <RotateCcw size={14} /> Reset Defaults
        </button>
      </div>

      <div className="threshold-grid">
        <label className="threshold-field">
          <span>Warning Latency (ms)</span>
          <input
            type="number"
            min={30}
            max={2000}
            step={10}
            value={thresholds.warningLatencyMs}
            onChange={(e) =>
              onUpdateThresholds({ warningLatencyMs: Number(e.target.value) || 120 })
            }
          />
          <small>Current avg: {metrics.recentAvg} ms</small>
        </label>

        <label className="threshold-field">
          <span>High Risk Latency (ms)</span>
          <input
            type="number"
            min={80}
            max={5000}
            step={20}
            value={thresholds.highRiskLatencyMs}
            onChange={(e) =>
              onUpdateThresholds({ highRiskLatencyMs: Number(e.target.value) || 400 })
            }
          />
          <small>Baseline avg: {metrics.baselineAvg} ms</small>
        </label>

        <label className="threshold-field">
          <span>Warning Slope (ms/check)</span>
          <input
            type="number"
            min={5}
            max={500}
            step={5}
            value={thresholds.warningSlopeMs}
            onChange={(e) =>
              onUpdateThresholds({ warningSlopeMs: Number(e.target.value) || 20 })
            }
          />
          <small>Current slope: {metrics.trendSlope} ms/check</small>
        </label>

        <label className="threshold-field">
          <span>High Risk Failure Rate (%)</span>
          <input
            type="number"
            min={5}
            max={100}
            step={5}
            value={Math.round(thresholds.highRiskFailureRate * 100)}
            onChange={(e) =>
              onUpdateThresholds({
                highRiskFailureRate: Math.min(1, Math.max(0.05, Number(e.target.value) / 100)),
              })
            }
          />
          <small>Current rate: {Math.round((metrics.failureRate || 0) * 100)}%</small>
        </label>
      </div>

      <div className="algo-explain">
        <strong>How the algorithm works:</strong> WebPulse inspects the last{" "}
        <code>{thresholds.windowSize}</code> probes, compares the recent{" "}
        <code>{thresholds.recentSampleCount}</code>-sample average against the earlier baseline,
        measures the step-by-step latency slope, and tracks failed requests. Rising latency or early
        failures trigger <strong>Warning</strong> (smart pre-caching starts); severe latency,
        rapid climbing, or high failure rates trigger <strong>High Risk</strong> (offline-first
        protection activates).
      </div>
    </div>
  );
}

