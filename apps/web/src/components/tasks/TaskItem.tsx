import ActionIcon from "../ActionIcon";
import { formatTaskDate } from "./taskDates";
import { useState, type FormEvent } from "react";

type TaskRecurrence = "daily" | "weekly";

interface TaskItemProps {
  title: string;
  completed: boolean;
  onToggle: () => Promise<void>;
  dueDate: string;
  recurrence: TaskRecurrence | null;
  isOccurrence: boolean;
  scheduleDueDate?: string;
  canEndSeries: boolean;
  canEdit: boolean;
  isOverdue: boolean;
  description: string | null;
  listId: number;
  taskLists: { id: number; name: string }[];
  onSave: (changes: {
    title: string;
    dueAt?: string | null;
    recurrence?: TaskRecurrence | null;
    description?: string | null;
    listId?: number;
  }) => Promise<void>;
  onDelete: (scope?: "one" | "future") => Promise<void>;
}

export default function TaskItem({
  title,
  completed,
  onToggle,
  dueDate,
  recurrence,
  isOccurrence,
  scheduleDueDate,
  canEndSeries,
  canEdit,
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
  const [draftRecurrence, setDraftRecurrence] = useState<TaskRecurrence | "">("");
  const [draftListId, setDraftListId] = useState(listId);
  const [draftNotes, setDraftNotes] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleChange() {
    setPendingAction("toggle");
    try {
      await onToggle();
    } finally {
      setPendingAction(null);
    }
  }

  async function handleDelete(scope?: "one" | "future") {
    setDeleteError(null);
    setPendingAction("delete");
    try {
      await onDelete(scope);
      setConfirmDelete(false);
    } catch (error) {
      console.error("Failed to delete task:", error);
      setDeleteError("Unable to delete task. Please try again.");
    } finally {
      setPendingAction(null);
    }
  }

  const recurrenceNeedsDate = draftRecurrence !== "" && draftDueDate === "";

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextTitle = draftTitle?.trim();
    if (!nextTitle || nextTitle.length > 255 || recurrenceNeedsDate || pendingAction !== null) {
      return;
    }

    setSaveError(null);
    setPendingAction("save");
    try {
      const notes = draftNotes.trim();
      await onSave({
        title: nextTitle,
        listId: draftListId === listId ? undefined : draftListId,
        dueAt: draftDueDate === (scheduleDueDate ?? dueDate) ? undefined : draftDueDate || null,
        recurrence: draftRecurrence === (recurrence ?? "") ? undefined : draftRecurrence || null,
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
                {formatTaskDate(dueDate)}
              </time>
              {recurrence && (recurrence === "daily" ? " ? Repeats daily" : " ? Repeats weekly")}
            </span>
          )}
        </span>
      </label>
      {isEditing ? (
        <form className="planner-form" onSubmit={handleSave}>
          {isOccurrence && <p>Changes apply to the repeating schedule.</p>}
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
          <label>
            Repeat
            <select
              value={draftRecurrence}
              onChange={(event) => {
                const repeat = event.target.value;
                setDraftRecurrence(repeat === "daily" || repeat === "weekly" ? repeat : "");
              }}
              disabled={pendingAction === "save"}
            >
              <option value="">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
          </label>
          {recurrenceNeedsDate && <p>Repeating tasks need a due date.</p>}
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
            disabled={pendingAction === "save" || draftTitle.trim() === "" || recurrenceNeedsDate}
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
      ) : canEdit && !confirmDelete ? (
        <button
          type="button"
          className="task-edit icon-button"
          aria-label={`Edit ${title}`}
          title="Edit task"
          disabled={pendingAction !== null}
          onClick={() => {
            setDraftTitle(title);
            setDraftDueDate(scheduleDueDate ?? dueDate);
            setDraftRecurrence(recurrence ?? "");
            setDraftNotes(description ?? "");
            setDraftListId(listId);
          }}
        >
          <ActionIcon name="edit" />
        </button>
      ) : null}
      <button
        className="danger-button task-delete icon-button"
        type="button"
        aria-label={pendingAction === "delete" ? `Deleting ${title}` : `Delete ${title}`}
        title={pendingAction === "delete" ? "Deleting task" : "Delete task"}
        disabled={pendingAction !== null || isEditing || confirmDelete}
        onClick={() => {
          if (isOccurrence) setConfirmDelete(true);
          else void handleDelete();
        }}
      >
        <ActionIcon name="delete" />
      </button>
      {confirmDelete && (
        <div className="planner-form">
          <p>Delete this occurrence of {title}?</p>
          <button type="button" disabled={pendingAction !== null} onClick={() => void handleDelete("one")}>
            This occurrence only
          </button>
          {canEndSeries && (
            <button type="button" disabled={pendingAction !== null} onClick={() => void handleDelete("future")}>
              This and future occurrences
            </button>
          )}
          <button type="button" disabled={pendingAction !== null} onClick={() => {
            setConfirmDelete(false);
            setDeleteError(null);
          }}>
            Cancel
          </button>
        </div>
      )}
      {deleteError && <p role="alert">{deleteError}</p>}
    </li>
  );
}
