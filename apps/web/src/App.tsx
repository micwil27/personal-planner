import { useEffect, useState, type FormEvent } from "react";
import TaskItem from "./TaskItem";
import TaskListItem from "./TaskListItem";
import "./App.css";

interface TaskList {
  id: number;
  userId: number;
  name: string;
  createdAt: string;
  updatedAt: string;
}

interface Task {
  id: number;
  listId: number;
  title: string;
  description: string | null;
  completed: boolean;
  dueAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const currentUserId = 1;

function App() {
  const [taskLists, setTaskLists] = useState<TaskList[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [deletingListIds, setDeletingListIds] = useState<number[]>([]);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [isTasksLoading, setIsTasksLoading] = useState(false);
  const [addTaskError, setAddTaskError] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [selectedListId, setSelectedListId] = useState<number | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState("");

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

  function selectTaskList(listId: number) {
    if (selectedListId === listId) {
      return;
    }
    setTasks([]);
    setIsTasksLoading(true);
    setSelectedListId(listId);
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
      selectTaskList(createdList.id);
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
      setTasks((tasks) => tasks.filter((task) => task.listId !== listId));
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

  async function handleAddTask() {
    if (selectedListId === null || isSelectedListDeleting || newTaskTitle.trim() === "") {
      return;
    }
    setAddTaskError(null);
    setIsAddingTask(true);

    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          listId: selectedListId,
          title: newTaskTitle.trim(),
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create task");
      }

      const createdTask: Task = await response.json();

      setTasks((previousTasks) => [...previousTasks, createdTask]);
      setNewTaskTitle("");
    } catch (error) {
      console.error("Failed to create task:", error);
      setAddTaskError("Unable to add task. Please try again.");
    } finally {
      setIsAddingTask(false);
    }

    // We'll handle the response next.
  }

  async function saveTaskUpdate(
    taskId: number,
    changes: Partial<Pick<Task, "title" | "completed">>,
  ) {
    const response = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(changes),
    });

    if (!response.ok) {
      throw new Error("Failed to update task");
    }

    const updatedTask: Task = await response.json();
    setTasks((previousTasks) =>
      previousTasks.map((task) => (task.id === updatedTask.id ? updatedTask : task)),
    );
  }

  async function handleToggleTask(task: Task) {
    try {
      await saveTaskUpdate(task.id, { completed: !task.completed });
    } catch (error) {
      console.error("Failed to update task:", error);
    }
  }

  async function handleDeleteTask(taskId: number) {
    const response = await fetch(`/api/tasks/${taskId}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      throw new Error("Failed to delete task");
    }

    setTasks((previousTasks) =>
      previousTasks.filter((task) => task.id !== taskId),
    );
  }

  useEffect(() => {
    fetchTaskLists();
  }, []);

  useEffect(() => {
    if (selectedListId === null) {
      return;
    }

    const controller = new AbortController();

    async function fetchTasks() {
      try {
        const response = await fetch(`/api/tasks?listId=${selectedListId}`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Failed to fetch tasks");
        }

        const data: Task[] = await response.json();
        setTasks(data);
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        console.error("Failed to fetch tasks:", error);
      } finally {
        if (!controller.signal.aborted) {
          setIsTasksLoading(false);
        }
      }
    }

    fetchTasks();

    return () => {
      controller.abort();
    };
  }, [selectedListId]);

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
                onSelect={() => selectTaskList(taskList.id)}
                onRename={(name) => handleRenameTaskList(taskList.id, name)}
                isDeletionDisabled={isAddingTask && selectedListId === taskList.id}
                onDelete={() => handleDeleteTaskList(taskList.id)}
              />
            ))}
          </ul>
          <h2>Tasks</h2>

          {selectedListId === null ? (
            <p>Select a task list to view its tasks.</p>
          ) : isTasksLoading ? (
            <p>Loading tasks...</p>
          ) : tasks.length === 0 ? (
            <p>This list doesn't have any tasks yet.</p>
          ) : (
            <ul>
              {tasks.map((task) => (
                <TaskItem
                  key={task.id}
                  title={task.title}
                  completed={task.completed}
                  onToggle={() => handleToggleTask(task)}
                  onSaveTitle={(title) => saveTaskUpdate(task.id, { title })}
                  onDelete={() => handleDeleteTask(task.id)}
                />
              ))}
            </ul>
          )}
          {selectedListId !== null && (
            <div>
              <input
                type="text"
                placeholder="Enter a new task"
                value={newTaskTitle}
                onChange={(event) => setNewTaskTitle(event.target.value)}
              />
              <button
                onClick={handleAddTask}
                disabled={isAddingTask || isCreatingList || isTasksLoading || isSelectedListDeleting}
              >
                {isAddingTask ? "Adding..." : "Add Task"}
              </button>
              {addTaskError && <p role="alert">{addTaskError}</p>}
            </div>
          )}
        </>
      )}
    </main>
  );
}

export default App;
