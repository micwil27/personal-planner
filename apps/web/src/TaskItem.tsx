import { useState } from "react";

interface TaskItemProps {
  title: string;
  completed: boolean;
  onToggle: () => Promise<void>;
  onDelete: () => Promise<void>;
}

export default function TaskItem({
  title,
  completed,
  onToggle,
  onDelete,
}: TaskItemProps) {
  const [pendingAction, setPendingAction] = useState<"toggle" | "delete" | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleChange() {
    setPendingAction("toggle");
    try {
      await onToggle();
    } finally {
      setPendingAction(null);
    }
  }

  async function handleDelete() {
    setDeleteError(null);
    setPendingAction("delete");
    try {
      await onDelete();
    } catch (error) {
      console.error("Failed to delete task:", error);
      setDeleteError("Unable to delete task. Please try again.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <li>
      <label>
        <input
          type="checkbox"
          checked={completed}
          disabled={pendingAction !== null}
          onChange={handleChange}
        />
        <span style={{ textDecoration: completed ? "line-through" : "none" }}>
          {title}
        </span>
      </label>
      <button
        type="button"
        aria-label={pendingAction === "delete" ? `Deleting ${title}` : `Delete ${title}`}
        disabled={pendingAction !== null}
        onClick={handleDelete}
      >
        {pendingAction === "delete" ? "Deleting..." : "Delete"}
      </button>
      {deleteError && <p role="alert">{deleteError}</p>}
    </li>
  );
}
