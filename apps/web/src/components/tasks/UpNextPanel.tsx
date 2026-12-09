import { useEffect, useState } from "react";
import { formatTaskDate, localDateKey } from "./taskDates";
import "./UpNextPanel.css";

interface ListSummary {
  id: number;
  name: string;
}

interface UpcomingTask {
  id: number;
  listId: number;
  title: string;
  dueAt: string | null;
  completed: boolean;
}

interface DatedTask extends UpcomingTask {
  date: string;
}

interface LoadedTasks {
  listKey: string;
  tasks: DatedTask[];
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
  const [updateErrors, setUpdateErrors] = useState<Record<number, string | undefined>>({});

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
        const tasks = lists.flat().flatMap((task) =>
          task.dueAt && !task.completed ? [{ ...task, date: task.dueAt.slice(0, 10) }] : [],
        );
        tasks.sort((first, second) =>
          first.date.localeCompare(second.date) || first.id - second.id,
        );
        setLoaded({ listKey, tasks });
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

  async function completeTask(taskId: number) {
    setUpdatingIds((ids) => [...ids, taskId]);
    setUpdateErrors((errors) => ({ ...errors, [taskId]: undefined }));
    onTaskUpdateChange(true);
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: true }),
      });
      if (!response.ok) throw new Error("Failed to complete task");

      setLoaded((current) => current && {
        ...current,
        tasks: current.tasks.filter((task) => task.id !== taskId),
      });
    } catch (error) {
      console.error("Failed to complete task from Up Next:", error);
      setUpdateErrors((errors) => ({
        ...errors,
        [taskId]: "Unable to complete this task. Please try again.",
      }));
    } finally {
      setUpdatingIds((ids) => ids.filter((id) => id !== taskId));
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

  if (!listKey || !loaded?.tasks.length) {
    return <p className="panel-message">No incomplete tasks have due dates.</p>;
  }

  const today = localDateKey();
  const tasksByGroup = {
    Overdue: loaded.tasks.filter((task) => task.date < today),
    Today: loaded.tasks.filter((task) => task.date === today),
    Upcoming: loaded.tasks.filter((task) => task.date > today),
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
                <li key={task.id} className="up-next-row">
                  <label>
                    <input
                      type="checkbox"
                      checked={false}
                      aria-label={`Complete ${task.title}`}
                      disabled={updatingIds.includes(task.id)}
                      onChange={() => void completeTask(task.id)}
                    />
                    <span>{task.title}</span>
                  </label>
                  <span className="up-next-task-source">
                    {taskLists.find((list) => list.id === task.listId)?.name}
                    {" ? "}
                    <time dateTime={task.date}>{formatTaskDate(task.date)}</time>
                  </span>
                  {updateErrors[task.id] && <p role="alert">{updateErrors[task.id]}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
