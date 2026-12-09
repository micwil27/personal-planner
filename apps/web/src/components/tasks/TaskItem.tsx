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
    <li>
      <label>
        <input
          type="checkbox"
          checked={completed}
          disabled={pendingAction !== null || isEditing}
          onChange={handleChange}
        />
        <span style={{ textDecoration: completed ? "line-through" : "none" }}>
          {title}
        </span>
      </label>
      <button
        type="button"
        aria-label={pendingAction === "delete" ? `Deleting ${title}` : `Delete ${title}`}
        disabled={pendingAction !== null || isEditing}
        onClick={handleDelete}
      >
        {pendingAction === "delete" ? "Deleting..." : "Delete"}
      </button>
      {isEditing ? (
        <form onSubmit={handleSaveTitle}>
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
          aria-label={`Edit ${title}`}
          disabled={pendingAction !== null}
          onClick={() => setDraftTitle(title)}
        >
          Edit
        </button>
      )}
      {deleteError && <p role="alert">{deleteError}</p>}
    </li>
  );
}
