import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { fetchTasksForLists } from "../tasks/fetchTasksForLists";
import { localDateKey } from "../tasks/taskDates";
import { taskKey, tasksInDateRange, type RecurringTask, type TaskInView } from "../tasks/taskOccurrences";
import "./CalendarPanel.css";

interface CalendarTask extends RecurringTask {
  listId: number;
}

interface CalendarPanelProps {
  taskLists: { id: number; name: string }[];
}

const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dateFromKey = (date: string) => new Date(`${date}T00:00:00Z`);
const keyFromDate = (date: Date) => date.toISOString().slice(0, 10);
const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
const dayLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeZone: "UTC" });

export default function CalendarPanel({ taskLists }: CalendarPanelProps) {
  const today = localDateKey();
  const [selectedDate, setSelectedDate] = useState(today);
  const [tasks, setTasks] = useState<CalendarTask[]>([]);
  const [isLoading, setIsLoading] = useState(taskLists.length > 0);
  const [hasError, setHasError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const selectedDay = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);
  const listKey = taskLists.map((list) => list.id).join(",");

  useEffect(() => {
    if (!listKey) return;
    const controller = new AbortController();
    fetchTasksForLists<CalendarTask>(listKey.split(","), controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setTasks(result);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.error("Failed to load calendar:", error);
          setHasError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [listKey, loadAttempt]);

  useLayoutEffect(() => {
    if (moveFocus.current) {
      selectedDay.current?.focus();
      moveFocus.current = false;
    }
  }, [selectedDate]);

  const month = selectedDate.slice(0, 7);
  const firstDate = `${month}-01`;
  const start = dateFromKey(firstDate);
  const end = dateFromKey(firstDate);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  const lastDate = keyFromDate(end);
  const cells = Array.from({ length: Math.ceil((start.getUTCDay() + end.getUTCDate()) / 7) * 7 },
    (_, index) => index - start.getUTCDay() + 1);
  const tasksByDay = new Map<string, TaskInView<CalendarTask>[]>();
  for (const task of tasks.flatMap((entry) => tasksInDateRange(entry, firstDate, lastDate))) {
    const date = task.dueAt?.slice(0, 10);
    if (!date) continue;
    const entries = tasksByDay.get(date) ?? [];
    entries.push(task);
    tasksByDay.set(date, entries);
  }
  const dayTasks = tasksByDay.get(selectedDate) ?? [];

  function changeMonth(delta: number) {
    const target = dateFromKey(firstDate);
    target.setUTCMonth(target.getUTCMonth() + delta);
    if (target.getUTCFullYear() >= 1 && target.getUTCFullYear() <= 9999) {
      setSelectedDate(keyFromDate(target));
    }
  }

  function handleDayKey(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const target = dateFromKey(date);
    const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const offset = offsets[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    target.setUTCDate(target.getUTCDate() + offset);
    if (target.getUTCFullYear() >= 1 && target.getUTCFullYear() <= 9999) {
      moveFocus.current = true;
      setSelectedDate(keyFromDate(target));
    }
  }

  return (
    <section className="planner-panel calendar-panel" aria-labelledby="calendar-heading">
      <div className="calendar-header">
        <h2 id="calendar-heading">{monthLabel.format(start)}</h2>
        <div className="calendar-navigation" aria-label="Calendar navigation" role="group">
          <button type="button" onClick={() => changeMonth(-1)} disabled={month === "0001-01"}>
            <span className="calendar-chevron calendar-chevron-previous" aria-hidden="true" />
            <span className="calendar-sr-only">Previous month</span>
          </button>
          <button type="button" onClick={() => setSelectedDate(today)}>Today</button>
          <button type="button" onClick={() => changeMonth(1)} disabled={month === "9999-12"}>
            <span className="calendar-chevron calendar-chevron-next" aria-hidden="true" />
            <span className="calendar-sr-only">Next month</span>
          </button>
        </div>
      </div>
      {isLoading && <p className="panel-message" role="status">Loading calendar tasks...</p>}
      {hasError && (
        <div className="panel-message">
          <p role="alert">Unable to load calendar tasks. Please try again.</p>
          <button type="button" onClick={() => {
            setHasError(false);
            setIsLoading(true);
            setLoadAttempt((attempt) => attempt + 1);
          }}>
            Retry
          </button>
        </div>
      )}
      <div className="calendar-grid" role="group" aria-label="Choose a day with the arrow keys">
        {weekdayNames.map((name) => <div className="calendar-weekday" key={name} aria-hidden="true">{name}</div>)}
        {cells.map((number) => {
          if (number < 1 || number > end.getUTCDate()) {
            return <div className="calendar-blank" key={number} aria-hidden="true" />;
          }
          const date = `${month}-${String(number).padStart(2, "0")}`;
          const count = tasksByDay.get(date)?.length ?? 0;
          const selected = date === selectedDate;
          return (
            <button
              type="button"
              className="calendar-day"
              key={number}
              ref={selected ? selectedDay : undefined}
              tabIndex={selected ? 0 : -1}
              aria-current={date === today ? "date" : undefined}
              aria-pressed={selected}
              aria-label={`${dayLabel.format(dateFromKey(date))}${count ? `, ${count} ${count === 1 ? "task" : "tasks"}` : ""}`}
              onKeyDown={(event) => handleDayKey(event, date)}
              onClick={() => setSelectedDate(date)}
            >
              <span>{number}</span>
              {count > 0 && <span className="calendar-count" aria-hidden="true">{count}</span>}
            </button>
          );
        })}
      </div>
      {!isLoading && !hasError && (
        <section className="calendar-details" aria-labelledby="calendar-day-heading">
          <h3 id="calendar-day-heading">{dayLabel.format(dateFromKey(selectedDate))}</h3>
          {dayTasks.length === 0 ? <p className="panel-message">No tasks due on this date.</p> : (
            <ul className="calendar-task-rows">
              {dayTasks.map((task) => (
                <li key={taskKey(task)}>
                  <span className={task.completed ? "calendar-task-completed" : undefined}>{task.title}</span>
                  <span className="calendar-task-meta">
                    {taskLists.find((list) => list.id === task.listId)?.name}
                    {task.completed && " ? Completed"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </section>
  );
}
