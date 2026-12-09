import { useEffect, useState, type FormEvent } from "react";
import TaskListItem from "./TaskListItem";
import TaskListPanel from "./TaskListPanel";
import "./App.css";

interface TaskList {
  id: number;
  userId: number;
  name: string;
  createdAt: string;
  updatedAt: string;
}

const currentUserId = 1;

function App() {
  const [taskLists, setTaskLists] = useState<TaskList[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [deletingListIds, setDeletingListIds] = useState<number[]>([]);
  const [isAddingTask, setIsAddingTask] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [selectedListId, setSelectedListId] = useState<number | null>(null);

  const [isCreateListFormOpen, setIsCreateListFormOpen] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [isCreatingList, setIsCreatingList] = useState(false);
  const [createListError, setCreateListError] = useState<string | null>(null);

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
    setIsCreatingList(true);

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
      closeCreateListForm();
      setSelectedListId(createdList.id);
    } catch (error) {
      console.error("Failed to create task list:", error);
      setCreateListError("Unable to create the list. Please try again.");
    } finally {
      setIsCreatingList(false);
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
    setDeletingListIds((ids) => [...ids, listId]);
    try {
      const response = await fetch(`/api/task-lists/${listId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete task list");
      }

      setTaskLists((lists) => lists.filter((list) => list.id !== listId));
      setSelectedListId((currentId) => (currentId === listId ? null : currentId));
      return null;
    } catch (error) {
      console.error("Failed to delete task list:", error);
      return "Unable to delete the list. Please try again.";
    } finally {
      setDeletingListIds((ids) => ids.filter((id) => id !== listId));
    }
  }

  const isSelectedListDeleting =
    selectedListId !== null && deletingListIds.includes(selectedListId);

  useEffect(() => {
    fetchTaskLists();
  }, []);

  return (
    <main>
      <h1>Personal Planner</h1>
      <p>Your planning starts here.</p>

      <h2>My Task Lists</h2>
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
          <button onClick={handleRetryTaskLists}>Retry</button>
        </div>
      ) : taskLists.length === 0 ? (
        <p>You don't have any task lists yet.</p>
      ) : (
        <>
          <ul>
            {taskLists.map((taskList) => (
              <TaskListItem
                key={taskList.id}
                name={taskList.name}
                isSelected={selectedListId === taskList.id}
                isSelectionDisabled={isAddingTask}
                onSelect={() => setSelectedListId(taskList.id)}
                onRename={(name) => handleRenameTaskList(taskList.id, name)}
                isDeletionDisabled={isAddingTask && selectedListId === taskList.id}
                onDelete={() => handleDeleteTaskList(taskList.id)}
              />
            ))}
          </ul>
          <h2>Tasks</h2>

          {selectedListId === null ? (
            <p>Select a task list to view its tasks.</p>
          ) : (
            <TaskListPanel
              key={selectedListId}
              listId={selectedListId}
              isAddingTask={isAddingTask}
              isAddTaskDisabled={isCreatingList || isSelectedListDeleting}
              onAddingTaskChange={setIsAddingTask}
            />
          )}
        </>
      )}
    </main>
  );
}

export default App;
