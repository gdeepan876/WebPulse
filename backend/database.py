import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "webpulse.db"


def utc_now_iso() -> str:
    """Return the current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_connection():
    """Yield a SQLite connection with dictionary-style rows and close it cleanly."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Create SQLite tables for network measurements, tasks, and sync history."""
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS network_measurements (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                latency_ms REAL,
                success INTEGER NOT NULL,
                status_code INTEGER DEFAULT 200,
                endpoint TEXT DEFAULT '/api/health',
                network_status TEXT DEFAULT 'Online',
                recorded_at TEXT NOT NULL
            )
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                client_uid TEXT UNIQUE,
                title TEXT NOT NULL,
                description TEXT DEFAULT '',
                priority TEXT DEFAULT 'medium',
                completed INTEGER DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )

        # Ensure existing databases also have client_uid for duplicate-safe sync
        cols = [
            row["name"]
            for row in conn.execute("PRAGMA table_info(tasks)").fetchall()
        ]
        if "client_uid" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN client_uid TEXT")
            conn.execute(
                "CREATE UNIQUE INDEX IF NOT EXISTS idx_tasks_client_uid ON tasks(client_uid)"
            )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS sync_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                synced_count INTEGER NOT NULL,
                created_count INTEGER DEFAULT 0,
                updated_count INTEGER DEFAULT 0,
                deleted_count INTEGER DEFAULT 0,
                status TEXT NOT NULL,
                details TEXT DEFAULT '',
                synced_at TEXT NOT NULL
            )
            """
        )

        # Seed starter tasks only if the tasks table is completely empty
        count_row = conn.execute("SELECT COUNT(*) AS cnt FROM tasks").fetchone()
        if count_row["cnt"] == 0:
            now = utc_now_iso()
            starter_tasks = [
                (
                    "Monitor live latency trendline",
                    "Verify baseline RTT stays below 120 ms before field deployment.",
                    "high",
                    0,
                    now,
                    now,
                ),
                (
                    "Pre-cache priority route manifests",
                    "Ensure critical payload stays available in IndexedDB during weak signal.",
                    "high",
                    0,
                    now,
                    now,
                ),
                (
                    "Test offline task queue & auto-sync",
                    "Create or toggle a task while offline and observe sync recovery.",
                    "medium",
                    1,
                    now,
                    now,
                ),
            ]
            conn.executemany(
                """
                INSERT INTO tasks (title, description, priority, completed, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                starter_tasks,
            )
