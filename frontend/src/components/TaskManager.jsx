import { useState } from "react";
import { Check, Cloud, CloudOff, Pencil, Plus, Save, Trash2, X } from "lucide-react";

export default function TaskManager({
  tasks,
  onCreateTask,
  onToggleTask,
  onUpdateTask,
  onDeleteTask,
  isOfflineMode,
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("high");
  const [filter, setFilter] = useState("all");

  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editPriority, setEditPriority] = useState("medium");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateTask({
      title: title.trim(),
      description: description.trim(),
      priority,
    });
    setTitle("");
    setDescription("");
  };

  const startEdit = (task) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditDesc(task.description || "");
    setEditPriority(task.priority || "medium");
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const saveEdit = async (task) => {
    if (!editTitle.trim()) return;
    await onUpdateTask(task, {
      title: editTitle.trim(),
      description: editDesc.trim(),
      priority: editPriority,
    });
    setEditingId(null);
  };

  const visibleTasks = tasks.filter((task) => {
    if (filter === "active") return !task.completed;
    if (filter === "completed") return task.completed;
    if (filter === "pending") return task.syncStatus === "pending";
    return true;
  });

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2>Offline-Capable Task Manager</h2>
          <p className="card-subtitle">
            {isOfflineMode
              ? "Offline mode: view, create, edit, and delete tasks in IndexedDB — changes queue for auto-sync"
              : "Online mode: saves to SQLite via FastAPI and mirrors locally to IndexedDB"}
          </p>
        </div>

        <div className="filter-pills">
          {["all", "active", "completed", "pending"].map((tab) => (
            <button
              key={tab}
              type="button"
              className={`filter-pill ${filter === tab ? "active" : ""}`}
              onClick={() => setFilter(tab)}
            >
              {tab === "pending" ? "Unsynced" : tab[0].toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <form className="task-form" onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="Add a task (works online or offline)..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <input
          type="text"
          placeholder="Short notes (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <select value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="high">High Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="low">Low Priority</option>
        </select>
        <button type="submit" className="btn btn-primary">
          <Plus size={16} /> Add Task
        </button>
      </form>

      <div className="task-list">
        {visibleTasks.length === 0 ? (
          <div className="empty-state">No tasks match this filter.</div>
        ) : (
          visibleTasks.map((task) => {
            const isPending = task.syncStatus === "pending";
            const isEditing = editingId === task.id;

            return (
              <div
                key={task.id}
                className={`task-item ${task.completed ? "task-done" : ""}`}
              >
                <button
                  type="button"
                  className={`check-btn ${task.completed ? "checked" : ""}`}
                  onClick={() => onToggleTask(task)}
                  aria-label="Toggle task completed"
                >
                  {task.completed && <Check size={14} />}
                </button>

                <div className="task-body">
                  {isEditing ? (
                    <div className="task-edit-row">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        aria-label="Edit task title"
                      />
                      <input
                        type="text"
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        placeholder="Notes"
                        aria-label="Edit task description"
                      />
                      <select
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value)}
                        aria-label="Edit task priority"
                      >
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                      </select>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => saveEdit(task)}
                      >
                        <Save size={14} /> Save
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={cancelEdit}
                      >
                        <X size={14} /> Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="task-title-row">
                        <span className="task-title">{task.title}</span>
                        <span className={`badge priority-${task.priority}`}>
                          {task.priority}
                        </span>
                        <span
                          className={`badge ${isPending ? "badge-pending" : "badge-synced"}`}
                        >
                          {isPending ? (
                            <>
                              <CloudOff size={11} /> Queued
                            </>
                          ) : (
                            <>
                              <Cloud size={11} /> Synced
                            </>
                          )}
                        </span>
                      </div>
                      {task.description && (
                        <p className="task-desc">{task.description}</p>
                      )}
                    </>
                  )}
                </div>

                {!isEditing && (
                  <div className="task-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => startEdit(task)}
                      aria-label="Edit task"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn-danger"
                      onClick={() => onDeleteTask(task)}
                      aria-label="Delete task"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
