# WebPulse — Predictive Network-Aware Application (`SNH-WD-04`)

WebPulse monitors live network latency and request failures, predicts connectivity degradation before a full drop happens, proactively caches important data into **IndexedDB**, keeps task management working offline via **Service Workers** + **IndexedDB**, and automatically synchronizes queued edits back to **FastAPI + SQLite** when connectivity returns.

## Tech Stack
- **Frontend:** React (JavaScript) + Vite
- **Charts:** Chart.js (`chart.js` + `react-chartjs-2`)
- **Browser Storage:** IndexedDB (`webpulse_db`)
- **Offline App Shell:** Service Worker (`frontend/public/sw.js`)
- **Backend:** Python FastAPI + SQLite (`backend/webpulse.db`)

## Backend API Endpoints
- `GET /api/health` — Check backend & SQLite status
- `POST /api/network/measure` — Record a network measurement into SQLite
- `GET /api/network/history` — Retrieve recent network measurements from SQLite
- `POST /api/prediction` — Calculate network degradation risk & trend slope
- `GET /api/tasks` — Retrieve saved tasks from SQLite
- `POST /api/tasks` — Create a task in SQLite
- `PUT /api/tasks/{id}` — Update a task in SQLite
- `DELETE /api/tasks/{id}` — Delete a task from SQLite
- `POST /api/sync` — Synchronize queued offline changes & log to `sync_history`
- `GET /api/sync/history` — Retrieve completed sync batch history

## How to Run

### 1. Run the Backend (FastAPI + SQLite)
```powershell
cd backend
.\.venv\Scripts\activate
uvicorn main:app --reload --port 8000
```
Interactive API documentation is available at `http://127.0.0.1:8000/docs`.

### 2. Run the Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.
