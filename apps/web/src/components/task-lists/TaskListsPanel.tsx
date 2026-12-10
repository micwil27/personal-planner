import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import TaskListItem from "./TaskListItem";
import "./TaskListsPanel.css";

interface TaskList {
  id: number;
  userId: number;
  name: string;
  createdAt: string;
  updatedAt: string;
}

const currentUserId = 1;

interface TaskListsPanelProps {
  selectedListId: number | null;
  isUpNextSelected: boolean;
  onSelectUpNext: () => void;
  isAddingTask: boolean;
  isTaskUpdatePending: boolean;
  isCreatingList: boolean;
  onSelect: (listId: number) => void;
  onCreatingListChange: (isCreating: boolean) => void;
  onDeletingListChange: (listId: number, isDeleting: boolean) => void;
  onListDeleted: (listId: number) => void;
  children: (taskLists: TaskList[]) => ReactNode;
}

export default function TaskListsPanel({
  selectedListId,
  isUpNextSelected,
  onSelectUpNext,
  isAddingTask,
  isTaskUpdatePending,
  isCreatingList,
  onSelect,
  onCreatingListChange,
  onDeletingListChange,
  onListDeleted,
  children,
}: TaskListsPanelProps) {
  const [taskLists, setTaskLists] = useState<TaskList[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCreateListFormOpen, setIsCreateListFormOpen] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [createListError, setCreateListError] = useState<string | null>(null);

  function closeCreateListForm() {
    setIsCreateListFormOpen(false);
    setNewListName("");
    setCreateListError(null);
  }

  function fetchTaskLists() {
    return fetch(`/api/task-lists/user/${currentUserId}`)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Failed to fetch task lists");
        }
        return response.json() as Promise<TaskList[]>;
      })
      .then(setTaskLists)
      .catch((error) => {
        console.error("Failed to fetch task lists: ", error);
        setError("Unable to load task lists. Please try again.");
      })
      .finally(() => setIsLoading(false));
  }

  function handleRetryTaskLists() {
    setIsLoading(true);
    setError(null);
    void fetchTaskLists();
  }

  async function handleCreateTaskList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newListName.trim();
    if (!name || name.length > 100 || isCreatingList || isAddingTask || isTaskUpdatePending) {
      return;
    }

    setCreateListError(null);
    onCreatingListChange(true);

    try {
      const response = await fetch("/api/task-lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUserId, name }),
      });

      if (response.status === 409) {
        setCreateListError("A task list with this name already exists.");
        return;
      }

      if (!response.ok) {
        throw new Error("Failed to create task list");
      }

      const createdList: TaskList = await response.json();
      setTaskLists((previousLists) => [...previousLists, createdList]);
      onSelect(createdList.id);
      closeCreateListForm();
    } catch (error) {
      console.error("Failed to create task list:", error);
      setCreateListError("Unable to create the list. Please try again.");
    } finally {
      onCreatingListChange(false);
    }
  }

  async function handleRenameTaskList(listId: number, name: string) {
    try {
      const response = await fetch(`/api/task-lists/${listId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });

      if (response.status === 409) {
        return "A task list with this name already exists.";
      }

      if (!response.ok) {
        throw new Error("Failed to rename task list");
      }

      const updatedList: TaskList = await response.json();
      setTaskLists((previousLists) =>
        previousLists.map((list) => (list.id === updatedList.id ? updatedList : list)),
      );
      return null;
    } catch (error) {
      console.error("Failed to rename task list:", error);
      return "Unable to rename the list. Please try again.";
    }
  }

  async function handleDeleteTaskList(listId: number) {
    onDeletingListChange(listId, true);
    try {
      const response = await fetch(`/api/task-lists/${listId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete task list");
      }

      setTaskLists((lists) => lists.filter((list) => list.id !== listId));
      onListDeleted(listId);
      return null;
    } catch (error) {
      console.error("Failed to delete task list:", error);
      return "Unable to delete the list. Please try again.";
    } finally {
      onDeletingListChange(listId, false);
    }
  }

  useEffect(() => {
    fetchTaskLists();
  }, []);

  const selectedListName = taskLists.find((list) => list.id === selectedListId)?.name;

  return (
    <div className="planner-layout">
      <section className="planner-panel lists-panel" aria-labelledby="task-lists-heading">
        <h2 id="task-lists-heading">My Task Lists</h2>
        {!isLoading &&
          !error &&
          (isCreateListFormOpen ? (
            <form className="planner-form" onSubmit={handleCreateTaskList}>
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
                className="primary-button"
                type="submit"
                disabled={isCreatingList || isAddingTask || isTaskUpdatePending || newListName.trim() === ""}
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
            <button className="primary-button create-list-button" type="button" onClick={() => setIsCreateListFormOpen(true)}>
              Create new task list
            </button>
          ))}
        {!isLoading && !error && (
          <div className="list-picker-row up-next-entry">
            <div className={isUpNextSelected ? "list-row-controls is-selected" : "list-row-controls"}>
              <button
                className="list-select"
                type="button"
                aria-pressed={isUpNextSelected}
                disabled={isAddingTask || isTaskUpdatePending}
                onClick={onSelectUpNext}
              >
                Up Next
              </button>
            </div>
          </div>
        )}
        {isLoading ? (
          <p className="panel-message" role="status">Loading task lists...</p>
        ) : error ? (
          <div className="panel-message">
            <p role="alert">{error}</p>
            <button onClick={handleRetryTaskLists}>Retry</button>
          </div>
        ) : taskLists.length === 0 ? (
          <p className="panel-message">You don't have any task lists yet.</p>
        ) : (
          <ul className="list-picker">
            {taskLists.map((taskList) => (
              <TaskListItem
                key={taskList.id}
                name={taskList.name}
                isSelected={selectedListId === taskList.id}
                isSelectionDisabled={isAddingTask || isTaskUpdatePending}
                onSelect={() => onSelect(taskList.id)}
                onRename={(name) => handleRenameTaskList(taskList.id, name)}
                isDeletionDisabled={isTaskUpdatePending || (isAddingTask && selectedListId === taskList.id)}
                onDelete={() => handleDeleteTaskList(taskList.id)}
              />
            ))}
          </ul>
        )}
      </section>
      {!isLoading && !error && (taskLists.length > 0 || isUpNextSelected) && (
        <section className="planner-panel tasks-panel" aria-labelledby="tasks-heading">
          <h2 id="tasks-heading">{isUpNextSelected ? "Up Next" : selectedListName ?? "Tasks"}</h2>
          {children(taskLists)}
        </section>
      )}
    </div>
  );
}
