from fastapi import APIRouter, HTTPException, Query
from database import get_connection, utc_now_iso
from routes.tasks import row_to_task
from schemas import SyncBatchRequest

router = APIRouter(prefix="/api/sync", tags=["Sync"])


def row_to_sync_record(row) -> dict:
    """Convert a SQLite sync_history row into JSON."""
    return {
        "id": row["id"],
        "synced_count": row["synced_count"],
        "created_count": row["created_count"],
        "updated_count": row["updated_count"],
        "deleted_count": row["deleted_count"],
        "status": row["status"],
        "details": row["details"],
        "synced_at": row["synced_at"],
    }


@router.post("")
def sync_pending_changes(batch: SyncBatchRequest):
    """
    Synchronize pending offline changes (CREATE, UPDATE, DELETE) in FIFO order
    and record the synchronization batch in SQLite sync_history.
    """
    id_map: dict[str, int] = {}
    created_count = 0
    updated_count = 0
    deleted_count = 0

    with get_connection() as conn:
        for item in batch.items:
            action = item.action.upper()
            payload = item.payload or {}
            now = utc_now_iso()

            resolved_id = item.task_id
            if isinstance(resolved_id, str):
                if resolved_id in id_map:
                    resolved_id = id_map[resolved_id]
                elif resolved_id.isdigit():
                    resolved_id = int(resolved_id)

            if action == "CREATE":
                title = str(payload.get("title", "")).strip()
                if not title:
                    raise HTTPException(
                        status_code=400,
                        detail="CREATE sync item requires a non-empty payload.title",
                    )
                description = str(payload.get("description", "")).strip()
                priority = str(payload.get("priority", "medium")).lower()
                if priority not in ("high", "medium", "low"):
                    priority = "medium"
                completed = int(bool(payload.get("completed", False)))
                client_uid = item.client_uid or item.temp_id or (
                    item.task_id if isinstance(item.task_id, str) else None
                )

                # Prevent duplicate tasks if a CREATE sync request is retried
                existing_by_uid = None
                if client_uid:
                    existing_by_uid = conn.execute(
                        "SELECT id FROM tasks WHERE client_uid = ?",
                        (client_uid,),
                    ).fetchone()

                if existing_by_uid:
                    real_id = existing_by_uid["id"]
                else:
                    cursor = conn.execute(
                        """
                        INSERT INTO tasks (client_uid, title, description, priority, completed, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        """,
                        (client_uid, title, description, priority, completed, now, now),
                    )
                    real_id = cursor.lastrowid
                    created_count += 1

                if item.temp_id:
                    id_map[item.temp_id] = real_id
                elif isinstance(item.task_id, str):
                    id_map[item.task_id] = real_id

            elif action == "UPDATE":
                if not isinstance(resolved_id, int):
                    raise HTTPException(
                        status_code=400,
                        detail="UPDATE sync item requires a valid numeric or mapped task_id",
                    )
                existing = conn.execute(
                    "SELECT * FROM tasks WHERE id = ?", (resolved_id,)
                ).fetchone()
                if existing:
                    new_title = str(payload.get("title", existing["title"])).strip() or existing["title"]
                    new_desc = str(payload.get("description", existing["description"])).strip()
                    new_priority = str(payload.get("priority", existing["priority"])).lower()
                    if new_priority not in ("high", "medium", "low"):
                        new_priority = existing["priority"]
                    new_completed = int(
                        bool(payload.get("completed", bool(existing["completed"])))
                    )
                    conn.execute(
                        """
                        UPDATE tasks
                        SET title = ?, description = ?, priority = ?, completed = ?, updated_at = ?
                        WHERE id = ?
                        """,
                        (new_title, new_desc, new_priority, new_completed, now, resolved_id),
                    )
                    updated_count += 1

            elif action == "DELETE":
                if isinstance(resolved_id, int):
                    cur = conn.execute("DELETE FROM tasks WHERE id = ?", (resolved_id,))
                    if cur.rowcount > 0:
                        deleted_count += 1

        synced_count = created_count + updated_count + deleted_count
        synced_at = utc_now_iso()
        details = f"Created: {created_count}, Updated: {updated_count}, Deleted: {deleted_count}"

        sync_cursor = conn.execute(
            """
            INSERT INTO sync_history
                (synced_count, created_count, updated_count, deleted_count, status, details, synced_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                synced_count,
                created_count,
                updated_count,
                deleted_count,
                "Completed",
                details,
                synced_at,
            ),
        )
        sync_row = conn.execute(
            "SELECT * FROM sync_history WHERE id = ?", (sync_cursor.lastrowid,)
        ).fetchone()
        task_rows = conn.execute("SELECT * FROM tasks ORDER BY id DESC").fetchall()

    return {
        "synced_count": synced_count,
        "created_count": created_count,
        "updated_count": updated_count,
        "deleted_count": deleted_count,
        "id_map": id_map,
        "sync_record": row_to_sync_record(sync_row),
        "tasks": [row_to_task(row) for row in task_rows],
    }


@router.get("/history")
def get_sync_history(limit: int = Query(default=20, ge=1, le=100)):
    """Return recent synchronization batches stored in SQLite."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT * FROM sync_history
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

    return [row_to_sync_record(row) for row in rows]

