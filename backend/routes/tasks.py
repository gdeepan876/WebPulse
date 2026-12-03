import asyncio
from fastapi import APIRouter, HTTPException, Query
from database import get_connection, utc_now_iso
from schemas import TaskCreate, TaskResponse, TaskUpdate

router = APIRouter(prefix="/api/tasks", tags=["Tasks"])


def row_to_task(row) -> dict:
    """Convert a SQLite Row into a JSON-friendly task dictionary."""
    return {
        "id": row["id"],
        "title": row["title"],
        "description": row["description"] or "",
        "priority": row["priority"] or "medium",
        "completed": bool(row["completed"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


async def maybe_simulate_network(delay_ms: int, fail: bool) -> None:
    """Apply optional latency/failure simulation on task API calls."""
    if delay_ms > 0:
        await asyncio.sleep(delay_ms / 1000.0)
    if fail:
        raise HTTPException(status_code=503, detail="Simulated network error")


@router.get("", response_model=list[TaskResponse])
async def list_tasks(
    important_only: bool = Query(default=False),
    delay_ms: int = Query(default=0, ge=0, le=5000),
    fail: bool = Query(default=False),
):
    """Retrieve saved tasks from SQLite."""
    await maybe_simulate_network(delay_ms, fail)

    with get_connection() as conn:
        if important_only:
            rows = conn.execute(
                """
                SELECT * FROM tasks
                WHERE priority = 'high' OR completed = 0
                ORDER BY id DESC
                """
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM tasks ORDER BY id DESC").fetchall()

    return [row_to_task(row) for row in rows]


@router.post("", response_model=TaskResponse, status_code=201)
async def create_task(
    task: TaskCreate,
    delay_ms: int = Query(default=0, ge=0, le=5000),
    fail: bool = Query(default=False),
):
    """Create a new task in SQLite."""
    await maybe_simulate_network(delay_ms, fail)

    now = utc_now_iso()
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO tasks (title, description, priority, completed, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                task.title,
                task.description.strip(),
                task.priority,
                int(task.completed),
                now,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM tasks WHERE id = ?", (cursor.lastrowid,)).fetchone()

    return row_to_task(row)


@router.put("/{task_id}", response_model=TaskResponse)
async def update_task(
    task_id: int,
    updates: TaskUpdate,
    delay_ms: int = Query(default=0, ge=0, le=5000),
    fail: bool = Query(default=False),
):
    """Update an existing task in SQLite."""
    await maybe_simulate_network(delay_ms, fail)

    if (
        updates.title is None
        and updates.description is None
        and updates.priority is None
        and updates.completed is None
    ):
        raise HTTPException(status_code=400, detail="At least one field must be provided to update")

    with get_connection() as conn:
        existing = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail=f"Task {task_id} not found")

        new_title = updates.title if updates.title is not None else existing["title"]
        new_desc = (
            updates.description.strip()
            if updates.description is not None
            else existing["description"]
        )
        new_priority = updates.priority if updates.priority is not None else existing["priority"]
        new_completed = (
            int(updates.completed) if updates.completed is not None else existing["completed"]
        )
        now = utc_now_iso()

        conn.execute(
            """
            UPDATE tasks
            SET title = ?, description = ?, priority = ?, completed = ?, updated_at = ?
            WHERE id = ?
            """,
            (new_title, new_desc, new_priority, new_completed, now, task_id),
        )
        row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()

    return row_to_task(row)


@router.delete("/{task_id}")
async def delete_task(
    task_id: int,
    delay_ms: int = Query(default=0, ge=0, le=5000),
    fail: bool = Query(default=False),
):
    """Delete a task from SQLite."""
    await maybe_simulate_network(delay_ms, fail)

    with get_connection() as conn:
        existing = conn.execute("SELECT id FROM tasks WHERE id = ?", (task_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail=f"Task {task_id} not found")

        conn.execute("DELETE FROM tasks WHERE id = ?", (task_id,))

    return {"deleted": True, "id": task_id}
