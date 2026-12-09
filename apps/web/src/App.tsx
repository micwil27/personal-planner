import { useEffect, useState } from "react";
import TaskListsPanel from "./TaskListsPanel";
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

  const [isCreatingList, setIsCreatingList] = useState(false);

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

  async function handleCreateTaskList(name: string) {
    setIsCreatingList(true);

    try {
      const response = await fetch("/api/task-lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUserId, name }),
      });

      if (response.status === 409) {
        return "A task list with this name already exists.";
      }

      if (!response.ok) {
        throw new Error("Failed to create task list");
      }

      const createdList: TaskList = await response.json();
      setTaskLists((previousLists) => [...previousLists, createdList]);
      setSelectedListId(createdList.id);
      return null;
    } catch (error) {
      console.error("Failed to create task list:", error);
      return "Unable to create the list. Please try again.";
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

      <TaskListsPanel
        taskLists={taskLists}
        selectedListId={selectedListId}
        isLoading={isLoading}
        error={error}
        isAddingTask={isAddingTask}
        isCreatingList={isCreatingList}
        onRetry={handleRetryTaskLists}
        onSelect={setSelectedListId}
        onCreate={handleCreateTaskList}
        onRename={handleRenameTaskList}
        onDelete={handleDeleteTaskList}
      />
      {!isLoading && !error && taskLists.length > 0 && (
        <>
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
