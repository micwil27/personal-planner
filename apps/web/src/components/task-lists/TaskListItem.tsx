import ActionIcon from "../ActionIcon";
import { useId, useRef, useState, type FormEvent } from "react";

interface TaskListItemProps {
  name: string;
  isSelected: boolean;
  isSelectionDisabled: boolean;
  onSelect: () => void;
  onRename: (name: string) => Promise<string | null>;
  isDeletionDisabled: boolean;
  onDelete: () => Promise<string | null>;
  onArchive: () => Promise<string | null>;
}

export default function TaskListItem({
  name,
  isSelected,
  isSelectionDisabled,
  onSelect,
  onRename,
  isDeletionDisabled,
  onDelete,
  onArchive,
}: TaskListItemProps) {
  const optionsId = useId();
  const optionsButton = useRef<HTMLButtonElement>(null);
  const listButton = useRef<HTMLButtonElement>(null);
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);

  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [isArchiving, setIsArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  async function handleArchive() {
    setArchiveError(null);
    setIsArchiving(true);
    try {
      setArchiveError(await onArchive());
    } finally {
      setIsArchiving(false);
    }
  }

  function closeRenameForm() {
    setDraftName(null);
    setRenameError(null);
    listButton.current?.focus();
  }

  async function handleRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextName = draftName?.trim();
    if (!nextName || nextName.length > 100 || isSaving) {
      return;
    }

    setRenameError(null);
    setIsSaving(true);
    try {
      const error = await onRename(nextName);
      if (error) {
        setRenameError(error);
      } else {
        closeRenameForm();
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    setDeleteError(null);
    setIsDeleting(true);
    try {
      setDeleteError(await onDelete());
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <li className="list-picker-row">
      <div className={isSelected ? "list-row-controls is-selected" : "list-row-controls"}>
        <button
          ref={listButton}
          className="list-select"
          type="button"
          aria-pressed={isSelected}
          disabled={isSelectionDisabled || isArchiving}
          onClick={onSelect}
        >
          {name}
        </button>
        {!isConfirmingDelete && draftName === null && (
          <div
            className="list-options"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setIsOptionsOpen(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && isOptionsOpen) {
                event.preventDefault();
                setIsOptionsOpen(false);
                optionsButton.current?.focus();
              }
            }}
          >
            <button
              ref={optionsButton}
              type="button"
              className="icon-button"
              aria-label={isArchiving ? `Archiving ${name}` : `Options for ${name}`}
              aria-expanded={isOptionsOpen}
              aria-controls={isOptionsOpen ? optionsId : undefined}
              title="List options"
              disabled={isArchiving}
              onClick={() => setIsOptionsOpen((open) => !open)}
            >
              <ActionIcon name="more" />
            </button>
            {isOptionsOpen && (
              <div className="list-options-actions" id={optionsId}>
                <button type="button" onClick={() => {
                  setIsOptionsOpen(false);
                  setDraftName(name);
                }}>
                  Rename
                </button>
                <button type="button" disabled={isDeletionDisabled} onClick={() => {
                  setIsOptionsOpen(false);
                  void handleArchive();
                }}>
                  Archive
                </button>
                <button type="button" className="danger-button" disabled={isDeletionDisabled} onClick={() => {
                  setIsOptionsOpen(false);
                  setIsConfirmingDelete(true);
                }}>
                  Delete
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      {isConfirmingDelete ? (
        <div className="planner-form">
          <p>Delete "{name}" and all of its tasks?</p>
          <button
            type="button"
            className="danger-button"
            disabled={isDeleting || isDeletionDisabled}
            onClick={handleDelete}
          >
            {isDeleting ? "Deleting..." : "Delete list and tasks"}
          </button>
          <button
            type="button"
            disabled={isDeleting}
            autoFocus
            onClick={() => {
              setIsConfirmingDelete(false);
              setDeleteError(null);
              listButton.current?.focus();
            }}
          >
            Cancel
          </button>
          {deleteError && <p role="alert">{deleteError}</p>}
        </div>
      ) : draftName !== null ? (
        <form className="planner-form" onSubmit={handleRename}>
          <label>
            List name
            <input
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              autoFocus
              maxLength={100}
              required
              disabled={isSaving}
            />
          </label>
          <button type="submit" disabled={isSaving || draftName.trim() === ""}>
            {isSaving ? "Saving..." : "Save"}
          </button>
          <button type="button" disabled={isSaving} onClick={closeRenameForm}>
            Cancel
          </button>
          {renameError && <p role="alert">{renameError}</p>}
        </form>
      ) : null}
      {archiveError && <p role="alert">{archiveError}</p>}
    </li>
  );
}
