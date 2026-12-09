import { useState, type FormEvent } from "react";

interface TaskListItemProps {
  name: string;
  isSelected: boolean;
  isSelectionDisabled: boolean;
  onSelect: () => void;
  onRename: (name: string) => Promise<string | null>;
  isDeletionDisabled: boolean;
  onDelete: () => Promise<string | null>;
}

export default function TaskListItem({
  name,
  isSelected,
  isSelectionDisabled,
  onSelect,
  onRename,
  isDeletionDisabled,
  onDelete,
}: TaskListItemProps) {
  const [draftName, setDraftName] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);

  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function closeRenameForm() {
    setDraftName(null);
    setRenameError(null);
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
    <li>
      <button
        type="button"
        aria-pressed={isSelected}
        disabled={isSelectionDisabled}
        onClick={onSelect}
      >
        {name}
      </button>
      {isConfirmingDelete ? (
        <div>
          <p>Delete "{name}" and all of its tasks?</p>
          <button
            type="button"
            disabled={isDeleting || isDeletionDisabled}
            onClick={handleDelete}
          >
            {isDeleting ? "Deleting..." : "Delete list and tasks"}
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => {
              setIsConfirmingDelete(false);
              setDeleteError(null);
            }}
          >
            Cancel
          </button>
          {deleteError && <p role="alert">{deleteError}</p>}
        </div>
      ) : draftName === null ? (
        <>
          <button
            type="button"
            aria-label={`Rename ${name}`}
            onClick={() => setDraftName(name)}
          >
            Rename
          </button>
          <button
            type="button"
            aria-label={`Delete list ${name}`}
            disabled={isDeletionDisabled}
            onClick={() => setIsConfirmingDelete(true)}
          >
            Delete list
          </button>
        </>
      ) : (
        <form onSubmit={handleRename}>
          <label>
            List name
            <input
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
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
      )}
    </li>
  );
}
