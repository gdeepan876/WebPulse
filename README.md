<div align="center">

# 🌐 WebPulse

### Predictive Network Monitoring, Smart Caching & Offline Resilience

**Anticipate network drops before they break user workflows — monitor latency trends, pre-cache critical data, work seamlessly offline, and auto-sync without duplicates.**

<p>
  <img src="https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=0B1120" alt="React 18" />
  <img src="https://img.shields.io/badge/JavaScript-ES2023-F7DF1E?style=for-the-badge&logo=javascript&logoColor=0B1120" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Vite-6.0-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Chart.js-4.4-FF6384?style=for-the-badge&logo=chartdotjs&logoColor=white" alt="Chart.js" />
  <img src="https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/SQLite-3-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" />
  <img src="https://img.shields.io/badge/IndexedDB-Offline_Store-8B5CF6?style=for-the-badge" alt="IndexedDB" />
  <img src="https://img.shields.io/badge/Service_Worker-PWA_Shell-06B6D4?style=for-the-badge" alt="Service Worker" />
  <img src="https://img.shields.io/badge/License-MIT-10B981?style=for-the-badge" alt="MIT License" />
</p>

<p>
  <a href="#-project-overview">Overview</a> •
  <a href="#-system-architecture">Architecture</a> •
  <a href="#-how-webpulse-works">Prediction Engine</a> •
  <a href="#-installation--execution">Installation</a> •
  <a href="#-api-reference">API Reference</a> •
  <a href="#-application-screenshots">Screenshots</a>
</p>

</div>

---

## 📑 Table of Contents

1. [Introduction](#-introduction)
2. [Project Overview](#-project-overview)
3. [Problem Statement](#-problem-statement)
4. [Proposed Solution](#-proposed-solution)
5. [Unique Selling Points (USP)](#-unique-selling-points-usp)
6. [Key Features](#-key-features)
7. [How WebPulse Works](#-how-webpulse-works)
8. [System Architecture](#-system-architecture)
9. [Online, Offline & Sync Workflow](#-online-offline--sync-workflow)
10. [Technology Stack](#-technology-stack)
11. [Repository Structure](#-repository-structure)
12. [API Reference](#-api-reference)
13. [Application Screenshots](#-application-screenshots)
14. [Installation & Execution](#-installation--execution)
15. [Project Workflow & Demo Guide](#-project-workflow--demo-guide)
16. [Future Enhancements](#-future-enhancements)
17. [Team, License & Acknowledgements](#-team-license--acknowledgements)

---

## 📖 Introduction

**WebPulse** is an offline-capable, network-aware web application built for **SNH'26 (`SNH-WD-04 – Predictive Network-Aware Application`)**. Instead of waiting for a complete connection failure before reacting, WebPulse continuously probes network health, analyzes rising latency trends and request failures using transparent configurable rules, proactively caches critical data into **IndexedDB**, and keeps task management functional across offline sessions and page refreshes.

---

## 🎯 Project Overview

Modern single-page web applications typically fail abruptly when a user moves from stable Wi-Fi into an unstable cellular zone or loses connectivity mid-edit. WebPulse bridges that gap with four coordinated layers:

- **Continuous Telemetry:** Probes backend health every `2.5` seconds and times API requests.
- **Trend-Based Risk Estimation:** Evaluates rolling average latency, step-by-step latency slope, and failure rates to classify risk as **Stable**, **Warning**, or **High Risk**.
- **Proactive Local Protection:** Triggers **Smart Caching** into IndexedDB (`webpulse_db`) and caches the app shell with a **Service Worker** (`sw.js`) so the interface remains reloadable offline.
- **Duplicate-Safe Auto-Sync:** Queues offline creations, edits, toggles, and deletions in IndexedDB and replays them in FIFO order to **FastAPI + SQLite** when connectivity recovers.

---

## ❗ Problem Statement

> **SNH-WD-04 – Predictive Network-Aware Application**

Most web apps follow a binary online/offline model:
1. They wait until requests fail or time out completely (`navigator.onLine === false`) before notifying the user.
2. Unsaved edits made during unstable connectivity are often lost on refresh or fail with cryptic errors.
3. Retrying queued requests after reconnection can accidentally create duplicate records in the backend database.

---

## 💡 Proposed Solution

WebPulse shifts the client from **reactive error handling** to **proactive resilience**:

- **Before connectivity drops:** When latency climbs above baseline or early failures appear (**Warning**), WebPulse automatically pre-fetches and merges tasks into IndexedDB while bandwidth is still available.
- **While connectivity is weak or offline:** Users can continue viewing, creating, editing, toggling, and deleting tasks locally. Every mutation is stored in IndexedDB's `syncQueue` and survives page reloads via the Service Worker cache.
- **After reconnection:** WebPulse detects recovery, replays pending operations to `POST /api/sync`, maps temporary client IDs (`temp_*`) to SQLite IDs, uses a unique `client_uid` guard to prevent duplicates, and logs the batch in SQLite `sync_history`.

---

## ✨ Unique Selling Points (USP)

| Capability | Why It Matters |
|---|---|
| **Transparent Trend Prediction** | Uses explainable sliding-window rules (not black-box ML), showing exact reasons and live configurable thresholds directly on the dashboard. |
| **Pre-Drop Smart Caching** | Saves important data into IndexedDB *during* degradation (`Warning` / `High Risk`), before the network disconnects completely. |
| **Refresh-Safe Offline Workspace** | Service Worker (`webpulse-shell-v2`) serves the cached app shell offline while IndexedDB preserves both tasks and pending mutations across reloads. |
| **Idempotent Duplicate-Safe Sync** | Each offline-created task carries a unique `client_uid` enforced by a `UNIQUE` SQLite constraint so retried sync requests never duplicate rows. |
| **Built-In Condition Simulator** | Includes one-click **Online**, **Weak (Degrading)**, **Unstable (Loss)**, and **Offline** modes—plus standalone Frontend Demo fallback—for reliable live demonstrations. |

---

## 🚀 Key Features

### Implemented Capabilities
- 📊 **Live Network Dashboard:** Sidebar navigation across **Dashboard**, **Network Monitor**, **Offline Tasks**, and **Sync History**, showing network status (**Online** / **Weak** / **Offline**), current latency (`ms`), failed request counts, pending offline changes, and recent network activity.
- 📈 **Real-Time Latency & Failure Chart:** Interactive Chart.js line graph displaying rolling probe latency, a `220 ms` weak-signal watch threshold, and failed request markers.
- 🧠 **Rule-Based Degradation Predictor:** Evaluates a configurable sliding window (default `12` probes) and displays **Stable**, **Warning**, or **High Risk** alerts with plain-English explanations and a `0–100` risk score.
- ⚙️ **Live Threshold Configuration:** Adjust *Warning Latency (ms)*, *High Risk Latency (ms)*, *Warning Slope (ms/check)*, and *High Risk Failure Rate (%)* directly in the UI or via `GET /api/prediction/config`.
- 💾 **Smart Caching & IndexedDB Storage:** Stores `tasks`, `syncQueue`, and `meta` locally in `webpulse_db` and automatically runs smart caching when degradation is detected.
- 📝 **Full Offline Task CRUD:** View, create, inline-edit (`title`, `description`, `priority`), toggle completion, and delete tasks while online or offline, with **Synced** and **Queued** badges.
- 🔄 **Automatic & Manual Sync with Audit History:** Displays **Last Synchronization Succeeded / Failed** banners, replays queued edits to `POST /api/sync`, and records completed batches in SQLite `sync_history`.
- 🛡️ **Service Worker App Shell Caching:** Network-first with cache fallback in `frontend/public/sw.js` for static assets and offline navigation.

---

## 🔍 How WebPulse Works

WebPulse executes a continuous feedback loop between the React client and FastAPI backend using transparent, configurable rules (`backend/prediction_config.py` and `frontend/src/services/predictionConfig.js`):

### Default Prediction Thresholds

| Parameter | Default Value | Purpose |
|---|---|---|
| `windowSize` | `12` probes | Sliding window of recent network probes analyzed |
| `recentSampleCount` | `3` probes | Recent probes averaged for current latency |
| `slopeSampleCount` | `4` probes | Window used to compute latency slope (`ms/check`) |
| `warningLatencyMs` | `120 ms` | Elevated latency threshold for **Warning** evaluation |
| `highRiskLatencyMs` | `400 ms` | Severe latency threshold triggering **High Risk** |
| `warningSlopeMs` | `20 ms/check` | Upward latency trend slope triggering **Warning** |
| `highRiskSlopeMs` | `35 ms/check` | Steep climb slope triggering **High Risk** (with elevated latency) |
| `baselineMultiplier` | `1.6x` | Ratio over baseline average triggering **Warning** |
| `warningFailureRate` | `10%` | Rolling failure rate triggering **Warning** |
| `highRiskFailureRate` | `30%` | Rolling failure rate triggering **High Risk** |
| `consecutiveFailuresHighRisk` | `3` | Consecutive failed requests classifying **High Risk / Offline** |

### State Classification

- 🟢 **Stable (`Online`):** Latency, trend slope, and failure rate stay within configured limits.
- 🟡 **Warning (`Weak`):** Latency is trending upward (`>= 20 ms/check`), recent average exceeds `1.6x` baseline, or failure rate rises above `10%`. **Smart Caching triggers automatically.**
- 🔴 **High Risk (`Weak` or `Offline`):** Browser is offline, `3+` consecutive probes fail, failure rate reaches `30%+`, average latency reaches `400 ms+`, or latency climbs steeply. **Offline-first IndexedDB mode activates.**

> **Note:** WebPulse uses a deterministic rule-based and trend-based estimation model—not machine learning—and provides risk estimates rather than guaranteed predictions of future outages.

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    subgraph Client["Browser Client (React 18 + JavaScript + Vite)"]
        UI["Dashboard & Views<br/>(Dashboard | Network Monitor | Offline Tasks | Sync History)"]
        Monitor["Probe & Fetch Wrapper<br/>(apiClient.js + useNetworkPulse.js)"]
        Predictor["Trend-Based Predictor<br/>(predictionEngine.js + predictionConfig.js)"]
        CacheMgr["Smart Cache Manager<br/>(smartCache.js)"]
        SyncMgr["Sync Manager<br/>(syncManager.js)"]
        IDB[("IndexedDB: webpulse_db<br/>tasks | syncQueue | meta")]
        SW["Service Worker: sw.js<br/>(App Shell Cache)"]
    end

    subgraph Backend["Python FastAPI Backend"]
        API["REST Endpoints<br/>/api/health | /api/network/* | /api/prediction | /api/tasks | /api/sync"]
        PredSvc["Backend Risk Scorer<br/>(prediction.py + prediction_config.py)"]
        DB[("SQLite: backend/webpulse.db<br/>network_measurements | tasks | sync_history")]
    end

    UI --> Monitor
    UI --> IDB
    Monitor -->|"Latency & Failures"| Predictor
    Predictor -->|"Warning / High Risk"| CacheMgr
    CacheMgr -->|"Pre-fetch Tasks"| API
    CacheMgr --> IDB
    UI -->|"Offline CRUD"| IDB
    Monitor -->|"Online Recovery"| SyncMgr
    SyncMgr -->|"POST /api/sync (FIFO + client_uid)"| API
    IDB <--> SyncMgr
    SW -.->|"Serves Cached Shell Offline"| Client
    Monitor <-->|"Vite Proxy /api -> :8000"| API
    API <--> PredSvc
    API <--> DB
```

---

## 🔄 Online, Offline & Sync Workflow

```mermaid
sequenceDiagram
    autonumber
    participant User as User / Browser
    participant App as React + Predictor
    participant IDB as IndexedDB (webpulse_db)
    participant SW as Service Worker (sw.js)
    participant API as FastAPI + SQLite

    Note over User,API: 1. Online Monitoring & Early Degradation
    App->>API: GET /api/health (every 2.5s)
    API-->>App: 200 OK (measured RTT)
    App->>API: POST /api/network/measure & POST /api/prediction
    App->>App: Detects rising latency slope -> State: Warning
    App->>API: Smart Cache fetches GET /api/tasks
    App->>IDB: Merge tasks locally without overwriting pending edits

    Note over User,IDB: 2. Offline Operation & Page Refresh
    User--xAPI: Connection lost (navigator.onLine = false)
    User->>App: Create, Edit, Toggle, or Delete Task
    App->>IDB: Save task (syncStatus: "pending") + push to syncQueue
    User->>SW: Refresh page while offline
    SW-->>User: Serve cached index.html & JS/CSS bundle
    App->>IDB: Reload tasks & syncQueue intact

    Note over User,API: 3. Reconnection & Duplicate-Safe Sync
    User->>App: Connectivity restored (online event / healthy probe)
    App->>API: POST /api/sync (FIFO items with unique client_uid)
    API->>API: Deduplicate via UNIQUE client_uid & map temp_* IDs
    API-->>App: Return synced tasks & sync_history record
    App->>IDB: Clear syncQueue & mark tasks "synced"
```

---

## 🛠️ Technology Stack

| Layer | Technologies Used |
|---|---|
| **Frontend** | React `18.3`, JavaScript (ES Modules), Vite `6.0`, `@vitejs/plugin-react` |
| **Data Visualization** | Chart.js `4.4`, `react-chartjs-2` `5.2`, Lucide React `0.460` |
| **Offline Browser Storage** | Native `window.indexedDB` (`webpulse_db`: `tasks`, `syncQueue`, `meta`) |
| **Offline App Shell** | Web Service Worker API (`frontend/public/sw.js`) |
| **Backend API** | Python FastAPI (`>=0.115.0`), Uvicorn (`>=0.32.0`), Pydantic (`>=2.9.0`) |
| **Database** | SQLite 3 (`backend/webpulse.db` via Python standard library `sqlite3`) |

---

## 📁 Repository Structure

```text
WebPulse/
├── LICENSE
├── README.md
├── backend/
│   ├── main.py                  # FastAPI app, CORS, lifespan DB init & exception handlers
│   ├── database.py              # SQLite schema initialization & context-managed connections
│   ├── prediction_config.py     # Default configurable prediction thresholds
│   ├── schemas.py               # Pydantic validation schemas
│   ├── requirements.txt         # FastAPI, Uvicorn, Pydantic dependencies
│   └── routes/
│       ├── __init__.py
│       ├── health.py            # GET /api/health
│       ├── network.py           # POST /api/network/measure & GET /api/network/history
│       ├── prediction.py        # GET /api/prediction/config & POST /api/prediction
│       ├── tasks.py             # CRUD /api/tasks
│       └── sync.py              # POST /api/sync & GET /api/sync/history
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js           # Dev (5173) & Preview (4173) proxy to FastAPI (:8000)
    ├── public/
    │   └── sw.js                # Service Worker for offline app shell caching
    └── src/
        ├── App.jsx              # Sidebar layout & 4-tab view router
        ├── main.jsx             # Service Worker registration & React mount
        ├── index.css            # Responsive blue, purple & cyan dashboard styling
        ├── hooks/
        │   └── useNetworkPulse.js
        ├── services/
        │   ├── apiClient.js
        │   ├── indexedDb.js
        │   ├── predictionConfig.js
        │   ├── predictionEngine.js
        │   ├── smartCache.js
        │   └── syncManager.js
        └── components/
            ├── LatencyChart.jsx
            ├── NetworkStats.jsx
            ├── PredictionConfigCard.jsx
            ├── RecentActivity.jsx
            ├── Sidebar.jsx
            ├── SimulatorPanel.jsx
            ├── StatusBanner.jsx
            ├── SyncQueuePanel.jsx
            └── TaskManager.jsx
```

---

## 🔌 API Reference

Interactive Swagger documentation is available at `http://127.0.0.1:8000/docs` when the backend is running.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Check backend and SQLite health (supports `?delay_ms=` & `?fail=` for testing) |
| `POST` | `/api/network/measure` | Store a client network probe (`latency_ms`, `success`, `status_code`, `endpoint`, `network_status`) |
| `GET` | `/api/network/history` | Retrieve recent measurements (`?limit=30`) and failure totals from SQLite |
| `GET` | `/api/prediction/config` | Fetch default configurable prediction thresholds |
| `POST` | `/api/prediction` | Compute degradation risk (`Stable` / `Warning` / `High Risk`) from submitted samples or SQLite history |
| `GET` | `/api/tasks` | List saved tasks from SQLite (`?important_only=false`) |
| `POST` | `/api/tasks` | Create a new task in SQLite |
| `PUT` | `/api/tasks/{task_id}` | Update an existing task in SQLite |
| `DELETE` | `/api/tasks/{task_id}` | Delete a task from SQLite |
| `POST` | `/api/sync` | Replay FIFO offline changes (`CREATE`, `UPDATE`, `DELETE`) with `client_uid` deduplication and log batch |
| `GET` | `/api/sync/history` | Retrieve completed sync batches (`?limit=20`) from SQLite |

---

## 📸 Application Screenshots

> **Screenshots Pending:** No `screenshots/` directory exists in this repository yet. Once you capture real screenshots of the running WebPulse interface, add them below using relative paths.

### How to Add Real Screenshots

1. Start the backend and frontend locally (see [Installation & Execution](#-installation--execution)).
2. Create a `screenshots/` folder in the repository root.
3. Capture PNG screenshots of the live views and save them as:
   - `screenshots/dashboard-online.png` — Main dashboard in **Online / Stable** state
   - `screenshots/prediction-warning.png` — **Warning / High Risk** alert triggered by rising latency
   - `screenshots/offline-tasks-queue.png` — **Offline** task editing & **Pending Offline Changes** queue
   - `screenshots/sync-history.png` — **Sync History** after automatic reconnection sync
4. Embed them in this section:

```markdown
| Dashboard (Online & Stable) | Predictive Warning Alert |
|---|---|
| ![WebPulse Dashboard](screenshots/dashboard-online.png) | ![WebPulse Prediction Warning](screenshots/prediction-warning.png) |

| Offline Tasks & Queue | Sync History Recovery |
|---|---|
| ![WebPulse Offline Queue](screenshots/offline-tasks-queue.png) | ![WebPulse Sync History](screenshots/sync-history.png) |
```

---

## ⚙️ Installation & Execution

### Prerequisites
- **Python** `3.10+`
- **Node.js** `18+` and **npm**

> **Environment Variables:** No `.env` file, API keys, or external credentials are required. The Vite frontend automatically proxies `/api/*` requests to `http://127.0.0.1:8000` via `frontend/vite.config.js`.

### 1. Clone the Repository

```bash
git clone https://github.com/gdeepan876/WebPulse.git
cd WebPulse
```

### 2. Setup & Start the Backend (FastAPI + SQLite)

**Windows (PowerShell):**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

- Backend API: `http://127.0.0.1:8000`
- Swagger Docs: `http://127.0.0.1:8000/docs`
- SQLite database `backend/webpulse.db` is automatically initialized on startup.

### 3. Setup & Start the Frontend (React + Vite)

Open a second terminal from the repository root:

```bash
cd frontend
npm install
npm run dev
```

- Development Server: `http://localhost:5173`

**Optional — Production Build & Preview (recommended for testing Service Worker offline reload):**
```bash
cd frontend
npm run build
npm run preview
```
- Preview Server: `http://localhost:4173` (proxies `/api` to `http://127.0.0.1:8000`)

---

## 🧪 Project Workflow & Demo Guide

1. **Observe Healthy Baseline:** On `Dashboard`, confirm the header shows **FastAPI Connected** and **Online**, with live probes plotting on the Chart.js graph.
2. **Trigger Predictive Degradation:** Click **Weak (Degrading)** in the **Condition Simulator** panel. Watch latency climb, the predictor switch from **Stable** → **Warning** → **High Risk**, and **Smart Cache** pin tasks into IndexedDB.
3. **Test Offline Mode & Reload Persistence:** Click **Offline** (or enable **Offline** in browser DevTools → Network). Create, edit, and toggle tasks—they save with **Queued** badges in IndexedDB and remain intact across a page refresh (`vite preview`).
4. **Verify Automatic Reconnection Sync:** Switch back to **Online (Healthy)** / disable DevTools Offline throttling. WebPulse automatically replays queued edits to `POST /api/sync`, clears the queue, updates tasks to **Synced**, and logs the batch in **Sync History** without creating duplicates.

---

## 🔮 Future Enhancements

The following capabilities are planned for future iterations and are **not currently implemented**:

- **Time-Series Forecasting / ML Models:** Replace or augment rule-based slope thresholds with adaptive per-network statistical baselines or lightweight on-device forecasting.
- **Background Sync API Integration:** Use the browser `SyncManager` (`sync` event inside `sw.js`) so queued edits synchronize even if the user closes the browser tab before reconnecting.
- **Multi-User Authentication & Conflict Resolution:** Add user accounts, JWT authentication, and field-level timestamp/CRDT merge conflict UI for collaborative tasks.
- **Persistent Threshold Profiles:** Save custom prediction threshold configurations per user or environment in SQLite.
- **Automated End-to-End Browser CI Suite:** Add Playwright or Cypress tests to verify Service Worker offline reloads across Chromium, Firefox, and WebKit automatically.

---

## 👥 Team, License & Acknowledgements

### Author / Maintainer
- **G Deepan** — Project creator & maintainer ([github.com/gdeepan876](https://github.com/gdeepan876))
- Built for **SNH'26 Hackathon — Problem Statement `SNH-WD-04` (Predictive Network-Aware Application)**

### License
This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

### Acknowledgements
- [FastAPI](https://fastapi.tiangolo.com/) & [Pydantic](https://docs.pydantic.dev/) for clean Python REST APIs and request validation
- [React](https://react.dev/) & [Vite](https://vite.dev/) for fast frontend development and bundling
- [Chart.js](https://www.chartjs.org/) & [Lucide Icons](https://lucide.dev/) for real-time telemetry visualization and UI iconography

---

<div align="center">

**Built with resilience in mind — stay productive even when the network isn't.**

</div>
