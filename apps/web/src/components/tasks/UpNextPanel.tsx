import { useEffect, useState } from "react";
import ActionIcon from "../ActionIcon";
import { taskKey, tasksForView, type RecurringTask, type TaskInView } from "./taskOccurrences";
import { formatTaskDate, localDateKey } from "./taskDates";
import "./UpNextPanel.css";

interface ListSummary {
  id: number;
  name: string;
}

interface UpcomingTask extends RecurringTask {
  id: number;
  listId: number;
  title: string;
  dueAt: string | null;
  completed: boolean;
}

interface LoadedTasks {
  listKey: string;
  tasks: UpcomingTask[];
  error?: string;
}

interface UpNextPanelProps {
  taskLists: ListSummary[];
  onTaskUpdateChange: (isUpdating: boolean) => void;
}

const groups = ["Overdue", "Today", "Upcoming"] as const;

export default function UpNextPanel({ taskLists, onTaskUpdateChange }: UpNextPanelProps) {
  const listKey = taskLists.map((list) => list.id).join(",");
  const [loaded, setLoaded] = useState<LoadedTasks | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [updatingIds, setUpdatingIds] = useState<number[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [updateErrors, setUpdateErrors] = useState<Record<string, string | undefined>>({});

  useEffect(() => {
    if (!listKey) return;

    const controller = new AbortController();

    async function loadTasks() {
      try {
        const lists = await Promise.all(listKey.split(",").map(async (id) => {
          const response = await fetch(`/api/tasks?listId=${id}`, { signal: controller.signal });
          if (!response.ok) throw new Error("Failed to fetch dated tasks");
          return response.json() as Promise<UpcomingTask[]>;
        }));

        if (controller.signal.aborted) return;
        setLoaded({ listKey, tasks: lists.flat() });
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Failed to load Up Next:", error);
          setLoaded({ listKey, tasks: [], error: "Unable to load Up Next. Please try again." });
        }
      }
    }

    void loadTasks();
    return () => controller.abort();
  }, [listKey, loadAttempt]);

  async function updateTask(task: TaskInView<UpcomingTask>, scope?: "one" | "future") {
    const key = taskKey(task);
    setUpdatingIds((ids) => [...ids, task.id]);
    setUpdateErrors((errors) => ({ ...errors, [key]: undefined }));
    onTaskUpdateChange(true);
    try {
      const url = `/api/tasks/${task.id}` + (task.occurrenceDate ? `/occurrences/${task.occurrenceDate}` : "");
      const response = scope
        ? await fetch(`${url}?scope=${scope}`, { method: "DELETE" })
        : await fetch(url, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ completed: true }),
          });
      if (!response.ok) throw new Error("Failed to update task");

      const updated: UpcomingTask = await response.json();
      if (scope) setConfirmDelete(null);
      setLoaded((current) => current && {
        ...current,
        tasks: current.tasks.map((entry) => entry.id === updated.id ? updated : entry),
      });
    } catch (error) {
      console.error("Failed to update task from Up Next:", error);
      setUpdateErrors((errors) => ({
        ...errors,
        [key]: scope
          ? "Unable to delete this occurrence. Please try again."
          : "Unable to complete this task. Please try again.",
      }));
    } finally {
      setUpdatingIds((ids) => ids.filter((id) => id !== task.id));
      onTaskUpdateChange(false);
    }
  }

  if (listKey && loaded?.listKey !== listKey) {
    return <p className="panel-message" role="status">Loading Up Next...</p>;
  }

  if (listKey && loaded?.error) {
    return (
      <div className="panel-message">
        <p role="alert">{loaded.error}</p>
        <button type="button" onClick={() => {
          setLoaded(null);
          setLoadAttempt((attempt) => attempt + 1);
        }}>
          Retry
        </button>
      </div>
    );
  }

  const today = localDateKey();
  const dated = (loaded?.tasks ?? []).flatMap((task) => tasksForView(task, today, "up-next"))
    .flatMap((task) => task.dueAt && !task.completed ? [{ ...task, date: task.dueAt.slice(0, 10) }] : [])
    .sort((first, second) => first.date.localeCompare(second.date) || first.id - second.id);
  if (!listKey || dated.length === 0) {
    return <p className="panel-message">No incomplete tasks have due dates.</p>;
  }

  const tasksByGroup = {
    Overdue: dated.filter((task) => task.date < today),
    Today: dated.filter((task) => task.date === today),
    Upcoming: dated.filter((task) => task.date > today),
  };

  return (
    <div className="up-next">
      {groups.map((group) => (
        <section key={group} aria-label={group} className="up-next-group">
          <h3 className={group === "Overdue" ? "up-next-overdue" : undefined}>{group}</h3>
          {tasksByGroup[group].length === 0 ? (
            <p className="up-next-empty">{group === "Today" ? "Nothing due today." : `No ${group.toLowerCase()} tasks.`}</p>
          ) : (
            <ul>
              {tasksByGroup[group].map((task) => (
                <li key={taskKey(task)} className="up-next-row">
                  <label>
                    <input
                      type="checkbox"
                      checked={false}
                      aria-label={`Complete ${task.title}`}
                      disabled={updatingIds.includes(task.id)}
                      onChange={() => void updateTask(task)}
                    />
                    <span>{task.title}</span>
                  </label>
                  <span className="up-next-task-source">
                    {taskLists.find((list) => list.id === task.listId)?.name}
                    {" ? "}
                    <time dateTime={task.date}>{formatTaskDate(task.date)}</time>
                  </span>
                  {task.occurrenceDate && (
                    <button
                      type="button"
                      className="icon-button danger-button up-next-delete"
                      aria-label={`Delete ${task.title} on ${formatTaskDate(task.date)}`}
                      disabled={updatingIds.includes(task.id)}
                      onClick={() => setConfirmDelete(taskKey(task))}
                    >
                      <ActionIcon name="delete" />
                    </button>
                  )}
                  {confirmDelete === taskKey(task) && (
                    <div className="planner-form up-next-confirmation">
                      <p>Delete this occurrence of {task.title}?</p>
                      <button type="button" disabled={updatingIds.includes(task.id)} onClick={() => void updateTask(task, "one")}>
                        This occurrence only
                      </button>
                      <button type="button" disabled={updatingIds.includes(task.id)} onClick={() => void updateTask(task, "future")}>
                        This and future occurrences
                      </button>
                      <button type="button" disabled={updatingIds.includes(task.id)} onClick={() => setConfirmDelete(null)}>
                        Cancel
                      </button>
                    </div>
                  )}
                  {updateErrors[taskKey(task)] && <p role="alert">{updateErrors[taskKey(task)]}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
