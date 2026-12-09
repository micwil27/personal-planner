import ActionIcon from "../ActionIcon";
import { useState, type FormEvent } from "react";

interface TaskItemProps {
  title: string;
  completed: boolean;
  onToggle: () => Promise<void>;
  onSaveTitle: (title: string) => Promise<void>;
  onDelete: () => Promise<void>;
}

export default function TaskItem({
  title,
  completed,
  onToggle,
  onSaveTitle,
  onDelete,
}: TaskItemProps) {
  const [pendingAction, setPendingAction] = useState<
    "toggle" | "delete" | "save" | null
  >(null);
  const [draftTitle, setDraftTitle] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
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

  async function handleSaveTitle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextTitle = draftTitle?.trim();
    if (!nextTitle || nextTitle.length > 255 || pendingAction !== null) {
      return;
    }

    setSaveError(null);
    setPendingAction("save");
    try {
      await onSaveTitle(nextTitle);
      setDraftTitle(null);
    } catch (error) {
      console.error("Failed to save task title:", error);
      setSaveError("Unable to save the title. Please try again.");
    } finally {
      setPendingAction(null);
    }
  }

  const isEditing = draftTitle !== null;

  return (
    <li className="task-row">
      <label className="task-title">
        <input
          type="checkbox"
          checked={completed}
          disabled={pendingAction !== null || isEditing}
          onChange={handleChange}
        />
        <span>
          {title}
        </span>
      </label>
      {isEditing ? (
        <form className="planner-form" onSubmit={handleSaveTitle}>
          <label>
            Task title
            <input
              value={draftTitle}
              onChange={(event) => setDraftTitle(event.target.value)}
              maxLength={255}
              required
              disabled={pendingAction === "save"}
            />
          </label>
          <button
            type="submit"
            disabled={pendingAction === "save" || draftTitle.trim() === ""}
          >
            {pendingAction === "save" ? "Saving..." : "Save"}
          </button>
          <button
            type="button"
            disabled={pendingAction === "save"}
            onClick={() => {
              setDraftTitle(null);
              setSaveError(null);
            }}
          >
            Cancel
          </button>
          {saveError && <p role="alert">{saveError}</p>}
        </form>
      ) : (
        <button
          type="button"
          className="task-edit icon-button"
          aria-label={`Edit ${title}`}
          title="Edit task"
          disabled={pendingAction !== null}
          onClick={() => setDraftTitle(title)}
        >
          <ActionIcon name="edit" />
        </button>
      )}
      <button
        className="danger-button task-delete icon-button"
        type="button"
        aria-label={pendingAction === "delete" ? `Deleting ${title}` : `Delete ${title}`}
        title={pendingAction === "delete" ? "Deleting task" : "Delete task"}
        disabled={pendingAction !== null || isEditing}
        onClick={handleDelete}
      >
        <ActionIcon name="delete" />
      </button>
      {deleteError && <p role="alert">{deleteError}</p>}
    </li>
  );
}
