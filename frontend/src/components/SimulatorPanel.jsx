import { HardDriveDownload, Sliders } from "lucide-react";

const MODES = [
  {
    id: "normal",
    label: "Online (Healthy)",
    desc: "Stable low latency (~40 ms)",
  },
  {
    id: "degrading",
    label: "Weak (Degrading)",
    desc: "Ramps latency up to trigger prediction",
  },
  {
    id: "packet_loss",
    label: "Unstable (Loss)",
    desc: "Injects ~42% failed requests",
  },
  {
    id: "offline",
    label: "Offline",
    desc: "Simulates full disconnect",
  },
];

export default function SimulatorPanel({
  simulatorMode,
  onChangeMode,
  onManualSmartCache,
}) {
  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2>
            <Sliders size={18} className="inline-icon icon-purple" /> Condition Simulator
          </h2>
          <p className="card-subtitle">
            Test Online, Weak, and Offline transitions live for demonstration
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onManualSmartCache}
        >
          <HardDriveDownload size={15} /> Smart Cache Now
        </button>
      </div>

      <div className="sim-grid">
        {MODES.map((mode) => {
          const isActive = simulatorMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              className={`sim-btn ${isActive ? `sim-btn-active sim-${mode.id}` : ""}`}
              onClick={() => onChangeMode(mode.id)}
            >
              <span className="sim-title">{mode.label}</span>
              <span className="sim-desc">{mode.desc}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
