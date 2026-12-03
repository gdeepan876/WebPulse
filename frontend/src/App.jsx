import { useState } from "react";
import { Menu } from "lucide-react";
import LatencyChart from "./components/LatencyChart";
import NetworkStats from "./components/NetworkStats";
import PredictionConfigCard from "./components/PredictionConfigCard";
import RecentActivity from "./components/RecentActivity";
import Sidebar from "./components/Sidebar";
import SimulatorPanel from "./components/SimulatorPanel";
import StatusBanner from "./components/StatusBanner";
import SyncQueuePanel from "./components/SyncQueuePanel";
import TaskManager from "./components/TaskManager";
import { useNetworkPulse } from "./hooks/useNetworkPulse";
import { NETWORK_STATES } from "./services/predictionEngine";

const TAB_TITLES = {
  dashboard: {
    title: "WebPulse Dashboard",
    subtitle: "Predictive network monitoring, smart caching & offline resilience",
  },
  monitor: {
    title: "Network Monitor",
    subtitle: "Live latency probes, trend-slope prediction & condition simulator",
  },
  tasks: {
    title: "Offline Tasks",
    subtitle: "IndexedDB-backed task workspace that works smoothly even offline",
  },
  sync: {
    title: "Sync History",
    subtitle: "Pending offline queue, batch reconciliation & recent activity",
  },
};

export default function App({ swReady }) {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);

  const {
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
    triggerManualSync,
    triggerManualSmartCache,
    pingHealth,
  } = useNetworkPulse();

  const isOfflineMode =
    !isBrowserOnline ||
    !backendConnected ||
    simulatorMode === "offline" ||
    prediction.state === NETWORK_STATES.OFFLINE ||
    prediction.state === NETWORK_STATES.CRITICAL;

  const headerInfo = TAB_TITLES[activeTab] || TAB_TITLES.dashboard;

  return (
    <div className="workspace-layout">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        displayStatus={prediction.displayStatus}
        syncQueueCount={syncQueue.length}
        swReady={swReady}
        backendConnected={backendConnected}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="content-area">
        <header className="page-header">
          <div className="header-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div>
              <h2>{headerInfo.title}</h2>
              <p>{headerInfo.subtitle}</p>
            </div>
          </div>

          <div className="header-pills">
            <span className="pill-telemetry">
              {backendConnected ? "FastAPI Connected" : "Frontend Demo Mode"}
            </span>
            <span
              className={`state-pill state-${prediction.displayStatus.toLowerCase()}`}
            >
              <span className="dot" /> {prediction.displayStatus}
            </span>
          </div>
        </header>

        <main className="main-content">
          <StatusBanner
            prediction={prediction}
            smartCacheInfo={smartCacheInfo}
            isSyncing={isSyncing}
          />

          {activeTab === "dashboard" && (
            <>
              <NetworkStats
                prediction={prediction}
                syncQueueCount={syncQueue.length}
                totalFailedRequests={totalFailedRequests}
                onGoToSync={() => setActiveTab("sync")}
              />

              <div className="dashboard-split">
                <LatencyChart samples={samples} onPingNow={pingHealth} />
                <RecentActivity activityLog={activityLog} limit={7} />
              </div>

              <SimulatorPanel
                simulatorMode={simulatorMode}
                onChangeMode={changeSimulatorMode}
                onManualSmartCache={triggerManualSmartCache}
              />

              <PredictionConfigCard
                thresholds={thresholds}
                prediction={prediction}
                onUpdateThresholds={updateThresholds}
                onResetThresholds={resetThresholds}
              />

              <TaskManager
                tasks={tasks}
                onCreateTask={createTask}
                onToggleTask={toggleTask}
                onUpdateTask={updateTask}
                onDeleteTask={deleteTask}
                isOfflineMode={isOfflineMode}
              />
            </>
          )}

          {activeTab === "monitor" && (
            <>
              <NetworkStats
                prediction={prediction}
                syncQueueCount={syncQueue.length}
                totalFailedRequests={totalFailedRequests}
                onGoToSync={() => setActiveTab("sync")}
              />
              <SimulatorPanel
                simulatorMode={simulatorMode}
                onChangeMode={changeSimulatorMode}
                onManualSmartCache={triggerManualSmartCache}
              />
              <PredictionConfigCard
                thresholds={thresholds}
                prediction={prediction}
                onUpdateThresholds={updateThresholds}
                onResetThresholds={resetThresholds}
              />
              <LatencyChart samples={samples} onPingNow={pingHealth} />
              <RecentActivity activityLog={activityLog} limit={12} />
            </>
          )}

          {activeTab === "tasks" && (
            <TaskManager
              tasks={tasks}
              onCreateTask={createTask}
              onToggleTask={toggleTask}
              onUpdateTask={updateTask}
              onDeleteTask={deleteTask}
              isOfflineMode={isOfflineMode}
            />
          )}

          {activeTab === "sync" && (
            <>
              <SyncQueuePanel
                syncQueue={syncQueue}
                syncHistory={syncHistory}
                lastSyncInfo={lastSyncInfo}
                isSyncing={isSyncing}
                onManualSync={triggerManualSync}
              />
              <RecentActivity activityLog={activityLog} limit={15} />
            </>
          )}
        </main>
      </div>
    </div>
  );
}
