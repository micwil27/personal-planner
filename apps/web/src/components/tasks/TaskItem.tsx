import ActionIcon from "../ActionIcon";
import { useState, type FormEvent } from "react";

interface TaskItemProps {
  title: string;
  completed: boolean;
  onToggle: () => Promise<void>;
  dueDate: string;
  isOverdue: boolean;
  description: string | null;
  listId: number;
  taskLists: { id: number; name: string }[];
  onSave: (changes: {
    title: string;
    dueAt?: string | null;
    description?: string | null;
    listId?: number;
  }) => Promise<void>;
  onDelete: () => Promise<void>;
}

export default function TaskItem({
  title,
  completed,
  onToggle,
  dueDate,
  isOverdue,
  description,
  listId,
  taskLists,
  onSave,
  onDelete,
}: TaskItemProps) {
  const [pendingAction, setPendingAction] = useState<
    "toggle" | "delete" | "save" | null
  >(null);
  const [draftTitle, setDraftTitle] = useState<string | null>(null);
  const [draftDueDate, setDraftDueDate] = useState("");
  const [draftListId, setDraftListId] = useState(listId);
  const [draftNotes, setDraftNotes] = useState("");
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

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextTitle = draftTitle?.trim();
    if (!nextTitle || nextTitle.length > 255 || pendingAction !== null) {
      return;
    }

    setSaveError(null);
    setPendingAction("save");
    try {
      const notes = draftNotes.trim();
      await onSave({
        title: nextTitle,
        listId: draftListId === listId ? undefined : draftListId,
        dueAt: draftDueDate === dueDate ? undefined : draftDueDate || null,
        description: draftNotes === (description ?? "") ? undefined : notes || null,
      });
      setDraftTitle(null);
    } catch (error) {
      console.error("Failed to save task:", error);
      setSaveError("Unable to save the task. Please try again.");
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
        <span className="task-details">
          <span className="task-name">{title}</span>
          {description && <span className="task-notes">{description}</span>}
          {dueDate && (
            <span className={isOverdue ? "task-due-date is-overdue" : "task-due-date"}>
              {isOverdue ? "Overdue " : "Due "}
              <time dateTime={dueDate}>
                {new Date(`${dueDate}T00:00:00Z`).toLocaleDateString(undefined, {
                  dateStyle: "medium",
                  timeZone: "UTC",
                })}
              </time>
            </span>
          )}
        </span>
      </label>
      {isEditing ? (
        <form className="planner-form" onSubmit={handleSave}>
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
          <label>
            Due date
            <input
              type="date"
              value={draftDueDate}
              onChange={(event) => setDraftDueDate(event.target.value)}
              disabled={pendingAction === "save"}
            />
          </label>
          <label>
            List
            <select
              value={draftListId}
              onChange={(event) => setDraftListId(Number(event.target.value))}
              disabled={pendingAction === "save"}
            >
              {!taskLists.some((list) => list.id === draftListId) && (
                <option value={draftListId} disabled>List no longer available</option>
              )}
              {taskLists.map((list) => (
                <option key={list.id} value={list.id}>{list.name}</option>
              ))}
            </select>
          </label>
          <label className="task-notes-field">
            Notes
            <textarea
              value={draftNotes}
              onChange={(event) => setDraftNotes(event.target.value)}
              rows={3}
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
          onClick={() => {
            setDraftTitle(title);
            setDraftDueDate(dueDate);
            setDraftNotes(description ?? "");
            setDraftListId(listId);
          }}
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
