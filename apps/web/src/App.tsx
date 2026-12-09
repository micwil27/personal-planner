import { useEffect, useState } from "react";
import TaskItem from "./TaskItem";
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

function App() {
  const [taskLists, setTaskLists] = useState<TaskList[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [isTasksLoading, setIsTasksLoading] = useState(false);
  const [addTaskError, setAddTaskError] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [selectedListId, setSelectedListId] = useState<number | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState("");

  function fetchTaskLists() {
    return fetch("/api/task-lists/user/1")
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

  async function handleAddTask() {
    if (selectedListId === null || newTaskTitle.trim() === "") {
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
              <li key={taskList.id}>
                <button
                  onClick={() => {
                    if (selectedListId === taskList.id) {
                      return;
                    }
                    setTasks([]);
                    setIsTasksLoading(true);
                    setSelectedListId(taskList.id);
                  }}
                >
                  {taskList.name}
                </button>
              </li>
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
              <button onClick={handleAddTask} disabled={isAddingTask}>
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
