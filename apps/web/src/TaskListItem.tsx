import { useState, type FormEvent } from "react";

interface TaskListItemProps {
  name: string;
  isSelected: boolean;
  isSelectionDisabled: boolean;
  onSelect: () => void;
  onRename: (name: string) => Promise<string | null>;
}

export default function TaskListItem({
  name,
  isSelected,
  isSelectionDisabled,
  onSelect,
  onRename,
}: TaskListItemProps) {
  const [draftName, setDraftName] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);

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
      {draftName === null ? (
        <button
          type="button"
          aria-label={`Rename ${name}`}
          onClick={() => setDraftName(name)}
        >
          Rename
        </button>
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
