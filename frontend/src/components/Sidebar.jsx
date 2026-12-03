import {
  Activity,
  CheckSquare,
  History,
  LayoutDashboard,
  Radio,
  ShieldCheck,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "monitor", label: "Network Monitor", icon: Radio },
  { id: "tasks", label: "Offline Tasks", icon: CheckSquare },
  { id: "sync", label: "Sync History", icon: History },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  displayStatus,
  syncQueueCount,
  swReady,
  backendConnected,
  mobileOpen,
  onCloseMobile,
}) {
  const statusClass = displayStatus.toLowerCase();

  return (
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <div className="sidebar-top">
        <div className="brand">
          <div className="brand-pulse-wrap">
            <div className="brand-icon">
              <Activity size={22} />
            </div>
            <span className={`pulse-ring pulse-${statusClass}`} />
          </div>
          <div>
            <h1>WebPulse</h1>
            <p>Predictive Net-Aware</p>
          </div>
        </div>

        <button
          type="button"
          className="mobile-close-btn"
          onClick={onCloseMobile}
          aria-label="Close navigation"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="sidebar-nav" aria-label="Primary Navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${isActive ? "nav-item-active" : ""}`}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
            >
              <Icon size={18} />
              <span className="nav-label">{item.label}</span>
              {item.id === "sync" && syncQueueCount > 0 && (
                <span className="nav-badge">{syncQueueCount}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className={`sidebar-status-box status-box-${statusClass}`}>
          <div className="status-box-row">
            <span className="status-dot" />
            <strong>{displayStatus}</strong>
          </div>
          <span className="status-box-sub">
            {backendConnected
              ? "FastAPI Live Telemetry"
              : "Demo Telemetry Active"}
          </span>
        </div>

        <div className="sw-status-line">
          <ShieldCheck size={14} />
          <span>{swReady ? "Service Worker Cached" : "App Shell Ready"}</span>
        </div>
      </div>
    </aside>
  );
}

