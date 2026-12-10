import { useEffect, useState, type FormEvent } from "react";
import TaskItem from "./TaskItem";
import { taskKey, tasksForView, type RecurringTask, type TaskInView } from "./taskOccurrences";
import { localDateKey } from "./taskDates";
import "./TasksPanel.css";

interface Task extends RecurringTask {
  id: number;
  listId: number;
  title: string;
  description: string | null;
  completed: boolean;
  dueAt: string | null;
  recurrence: "daily" | "weekly" | null;
  createdAt: string;
  updatedAt: string;
}

interface TasksPanelProps {
  listId: number;
  taskLists: { id: number; name: string }[];
  onMovingTaskChange: (isMoving: boolean) => void;
  isAddingTask: boolean;
  isAddTaskDisabled: boolean;
  onAddingTaskChange: (isAdding: boolean) => void;
}

const completionFilters = ["All", "Active", "Completed", "Overdue"] as const;
type CompletionFilter = (typeof completionFilters)[number];

export default function TasksPanel({
  listId,
  taskLists,
  onMovingTaskChange,
  isAddingTask,
  isAddTaskDisabled,
  onAddingTaskChange,
}: TasksPanelProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortByDueDate, setSortByDueDate] = useState(false);
  const [completionFilter, setCompletionFilter] = useState<CompletionFilter>("All");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [isAddTaskFormOpen, setIsAddTaskFormOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newRecurrence, setNewRecurrence] = useState<"" | "daily" | "weekly">("");
  const repeatNeedsDate = newRecurrence !== "" && newDueDate === "";
  const [addTaskError, setAddTaskError] = useState<string | null>(null);

  function closeAddTaskForm() {
    setIsAddTaskFormOpen(false);
    setNewTaskTitle("");
    setNewDueDate("");
    setNewNotes("");
    setNewRecurrence("");
    setAddTaskError(null);
  }

  async function handleAddTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isAddingTask || isAddTaskDisabled || isLoading || loadError || repeatNeedsDate || newTaskTitle.trim() === "") {
      return;
    }
    setAddTaskError(null);
    onAddingTaskChange(true);

    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          listId,
          title: newTaskTitle.trim(),
          dueAt: newDueDate || undefined,
          description: newNotes.trim() || undefined,
          recurrence: newRecurrence || undefined,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create task");
      }

      const createdTask: Task = await response.json();

      setTasks((previousTasks) => [...previousTasks, createdTask]);
      closeAddTaskForm();
    } catch (error) {
      console.error("Failed to create task:", error);
      setAddTaskError("Unable to add task. Please try again.");
    } finally {
      onAddingTaskChange(false);
    }
  }

  async function saveTaskUpdate(
    taskId: number,
    changes: Partial<Pick<Task, "title" | "completed" | "dueAt" | "description" | "listId" | "recurrence">>,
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
      updatedTask.listId === listId
        ? previousTasks.map((task) => (task.id === updatedTask.id ? updatedTask : task))
        : previousTasks.filter((task) => task.id !== updatedTask.id),
    );
  }

  async function updateOccurrence(task: TaskInView<Task>, scope?: "one" | "future") {
    const url = `/api/tasks/${task.id}/occurrences/${task.occurrenceDate}`;
    const response = scope
      ? await fetch(`${url}?scope=${scope}`, { method: "DELETE" })
      : await fetch(url, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ completed: !task.completed }),
        });
    if (!response.ok) throw new Error("Failed to update occurrence");
    const updated: Task = await response.json();
    setTasks((current) => current.map((entry) => entry.id === updated.id ? updated : entry));
  }

  async function handleToggleTask(task: TaskInView<Task>) {
    try {
      if (task.occurrenceDate) await updateOccurrence(task);
      else await saveTaskUpdate(task.id, { completed: !task.completed });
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
    const controller = new AbortController();

    async function fetchTasks() {
      try {
        const response = await fetch(`/api/tasks?listId=${listId}`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Failed to fetch tasks");
        }

        const data: Task[] = await response.json();
        if (!controller.signal.aborted) {
          setTasks(data);
        }
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        console.error("Failed to fetch tasks:", error);
        setLoadError("Unable to load tasks. Please try again.");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchTasks();

    return () => {
      controller.abort();
    };
  }, [listId, loadAttempt]);

  function retryLoadingTasks() {
    setIsLoading(true);
    setLoadError(null);
    setLoadAttempt((attempt) => attempt + 1);
  }

  const today = localDateKey();
  const isOverdue = (task: Task) =>
    !task.completed && task.dueAt !== null && task.dueAt.slice(0, 10) < today;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const listedTasks = tasks.flatMap((task) => tasksForView(task, today, "list"));
  const visibleTasks = listedTasks.filter((task) => {
    if (!task.title.toLowerCase().includes(normalizedQuery)) return false;
    if (completionFilter === "All") return true;
    if (completionFilter === "Overdue") return isOverdue(task);
    return task.completed === (completionFilter === "Completed");
  });

  const displayedTasks = sortByDueDate
    ? [...visibleTasks].sort((first, second) => {
        const firstDate = first.dueAt?.slice(0, 10);
        const secondDate = second.dueAt?.slice(0, 10);
        if (!firstDate) return secondDate ? 1 : 0;
        if (!secondDate) return -1;
        return firstDate.localeCompare(secondDate);
      })
    : visibleTasks;

  return (
    <>
      {isAddTaskFormOpen ? (
        <form className="planner-form add-task-form" onSubmit={handleAddTask}>
          <label>
            New task title
            <input
              placeholder="Enter a new task"
              maxLength={255}
              value={newTaskTitle}
              onChange={(event) => setNewTaskTitle(event.target.value)}
              required
              disabled={isAddingTask}
            />
          </label>
          <label>
            Due date <span className="task-optional">(optional)</span>
            <input
              type="date"
              value={newDueDate}
              onChange={(event) => setNewDueDate(event.target.value)}
              disabled={isAddingTask}
            />
          </label>
          <details className="add-task-options">
            <summary>More options</summary>
            <div>
              <label>
                Notes
                <textarea rows={3} value={newNotes} onChange={(event) => setNewNotes(event.target.value)} disabled={isAddingTask} />
              </label>
              <label>
                Repeat
                <select value={newRecurrence} disabled={isAddingTask} onChange={(event) => {
                  const value = event.target.value;
                  setNewRecurrence(value === "daily" || value === "weekly" ? value : "");
                }}>
                  <option value="">Does not repeat</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </select>
              </label>
            </div>
          </details>
          {repeatNeedsDate && <p role="status">Repeating tasks need a due date.</p>}
          <button
            className="primary-button"
            type="submit"
            disabled={
              isAddingTask || isLoading || isAddTaskDisabled || !!loadError || repeatNeedsDate || newTaskTitle.trim() === ""
            }
          >
            {isAddingTask ? "Adding..." : "Add Task"}
          </button>
          <button type="button" disabled={isAddingTask} onClick={closeAddTaskForm}>
            Cancel
          </button>
          {addTaskError && <p role="alert">{addTaskError}</p>}
        </form>
      ) : (
        <button className="primary-button add-task-button" type="button" onClick={() => setIsAddTaskFormOpen(true)}>
          Add new task
        </button>
      )}
      {!isLoading && !loadError && (
        <div className="task-toolbar">
          <label className="task-search">
            Search tasks
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </label>
          <div className="task-filters" role="group" aria-label="Filter tasks by completion">
            {completionFilters.map((filter) => (
              <button
                key={filter}
                type="button"
                aria-pressed={completionFilter === filter}
                onClick={() => setCompletionFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>
          <label className="task-sort">
            Sort by
            <select
              value={sortByDueDate ? "due-date" : "default"}
              onChange={(event) => setSortByDueDate(event.target.value === "due-date")}
            >
              <option value="default">List order</option>
              <option value="due-date">Due date</option>
            </select>
          </label>
        </div>
      )}
      {isLoading ? (
        <p className="panel-message" role="status">Loading tasks...</p>
      ) : loadError ? (
        <div className="panel-message">
          <p role="alert">{loadError}</p>
          <button type="button" onClick={retryLoadingTasks}>Retry</button>
        </div>
      ) : listedTasks.length === 0 ? (
        <p className="panel-message">This list doesn't have any tasks yet.</p>
      ) : visibleTasks.length === 0 ? (
        <p className="panel-message" role="status">
          {normalizedQuery
            ? "No tasks match your search in this view."
            : `No ${completionFilter.toLowerCase()} tasks in this list.`}
        </p>
      ) : (
        <ul className="task-rows">
          {displayedTasks.map((task) => (
            <TaskItem
              key={taskKey(task)}
              title={task.title}
              completed={task.completed}
              dueDate={task.dueAt?.slice(0, 10) ?? ""}
              recurrence={task.recurrence}
              isOccurrence={task.occurrenceDate !== undefined}
              scheduleDueDate={task.scheduledDueDate}
              canEndSeries={task.occurrenceDate !== undefined && !task.completed}
              canEdit={task.occurrenceDate === undefined || !task.completed}
              isOverdue={isOverdue(task)}
              onToggle={() => handleToggleTask(task)}
              description={task.description}
              listId={listId}
              taskLists={taskLists}
              onSave={async (changes) => {
                const isMoving = changes.listId !== undefined;
                if (isMoving && isAddTaskDisabled) {
                  throw new Error("Cannot move a task while its list is changing");
                }

                if (isMoving) onMovingTaskChange(true);
                try {
                  await saveTaskUpdate(task.id, changes);
                } finally {
                  if (isMoving) onMovingTaskChange(false);
                }
              }}
              onDelete={(scope) => task.occurrenceDate
                ? updateOccurrence(task, scope ?? "one")
                : handleDeleteTask(task.id)}
            />
          ))}
        </ul>
      )}
    </>
  );
}
