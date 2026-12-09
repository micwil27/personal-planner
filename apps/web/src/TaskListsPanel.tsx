import { useState, type FormEvent } from "react";
import TaskListItem from "./TaskListItem";

interface TaskListsPanelProps {
  taskLists: { id: number; name: string }[];
  selectedListId: number | null;
  isLoading: boolean;
  error: string | null;
  isAddingTask: boolean;
  isCreatingList: boolean;
  onRetry: () => void;
  onSelect: (listId: number) => void;
  onCreate: (name: string) => Promise<string | null>;
  onRename: (listId: number, name: string) => Promise<string | null>;
  onDelete: (listId: number) => Promise<string | null>;
}

export default function TaskListsPanel({
  taskLists,
  selectedListId,
  isLoading,
  error,
  isAddingTask,
  isCreatingList,
  onRetry,
  onSelect,
  onCreate,
  onRename,
  onDelete,
}: TaskListsPanelProps) {
  const [isCreateListFormOpen, setIsCreateListFormOpen] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [createListError, setCreateListError] = useState<string | null>(null);

  function closeCreateListForm() {
    setIsCreateListFormOpen(false);
    setNewListName("");
    setCreateListError(null);
  }

  async function handleCreateTaskList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newListName.trim();
    if (!name || name.length > 100 || isCreatingList || isAddingTask) {
      return;
    }

    setCreateListError(null);
    const error = await onCreate(name);
    if (error) {
      setCreateListError(error);
    } else {
      closeCreateListForm();
    }
  }

  return (
    <section aria-labelledby="task-lists-heading">
      <h2 id="task-lists-heading">My Task Lists</h2>
      {!isLoading &&
        !error &&
        (isCreateListFormOpen ? (
          <form onSubmit={handleCreateTaskList}>
            <label>
              New list name
              <input
                value={newListName}
                onChange={(event) => setNewListName(event.target.value)}
                maxLength={100}
                required
                disabled={isCreatingList}
              />
            </label>
            <button
              type="submit"
              disabled={isCreatingList || isAddingTask || newListName.trim() === ""}
            >
              {isCreatingList ? "Creating..." : "Create list"}
            </button>
            <button
              type="button"
              disabled={isCreatingList}
              onClick={closeCreateListForm}
            >
              Cancel
            </button>
            {createListError && <p role="alert">{createListError}</p>}
          </form>
        ) : (
          <button type="button" onClick={() => setIsCreateListFormOpen(true)}>
            Create new task list
          </button>
        ))}
      {isLoading ? (
        <p>Loading task lists...</p>
      ) : error ? (
        <div>
          <p>{error}</p>
          <button onClick={onRetry}>Retry</button>
        </div>
      ) : taskLists.length === 0 ? (
        <p>You don't have any task lists yet.</p>
      ) : (
        <ul>
          {taskLists.map((taskList) => (
            <TaskListItem
              key={taskList.id}
              name={taskList.name}
              isSelected={selectedListId === taskList.id}
              isSelectionDisabled={isAddingTask}
              onSelect={() => onSelect(taskList.id)}
              onRename={(name) => onRename(taskList.id, name)}
              isDeletionDisabled={isAddingTask && selectedListId === taskList.id}
              onDelete={() => onDelete(taskList.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
