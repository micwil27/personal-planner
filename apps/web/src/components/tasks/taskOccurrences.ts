export interface RecurringTask {
  id: number;
  title: string;
  description?: string | null;
  dueAt: string | null;
  completed: boolean;
  recurrence?: "daily" | "weekly" | null;
  recurrenceEndsOn?: string | null;
  occurrences?: Record<string, {
    status: "completed" | "skipped";
    title?: string;
    description?: string | null;
  }>;
}

export type TaskInView<T extends RecurringTask> = T & {
  occurrenceDate?: string;
  scheduledDueDate?: string;
};

const dayMs = 86_400_000;
const lastSupportedDay = Date.parse("9999-12-31") / dayMs;
const dayKey = (day: number) => new Date(day * dayMs).toISOString().slice(0, 10);
const dayNumber = (date: string) => Date.parse(date) / dayMs;

export function taskKey(task: TaskInView<RecurringTask>) {
  return task.occurrenceDate ? `${task.id}/${task.occurrenceDate}` : String(task.id);
}

export function tasksForView<T extends RecurringTask>(
  task: T,
  today: string,
  view: "list" | "up-next",
): TaskInView<T>[] {
  const entries: TaskInView<T>[] = [];
  const history = task.occurrences ?? {};
  if (view === "list") {
    for (const [date, event] of Object.entries(history)) {
      if (event.status === "completed") {
        entries.push(completedOccurrence(task, date, event));
      }
    }
  }

  if (!task.recurrence || !task.dueAt) {
    return [...entries, task];
  }

  const anchor = task.dueAt.slice(0, 10);
  const start = dayNumber(anchor);
  const end = task.recurrenceEndsOn ? dayNumber(task.recurrenceEndsOn) : lastSupportedDay + 1;
  const step = task.recurrence === "weekly" ? 7 : 1;
  const current = dayNumber(today);
  const addPending = (date: string) => entries.push({
    ...task,
    dueAt: date,
    completed: false,
    occurrenceDate: date,
    scheduledDueDate: anchor,
  });

  let first = start;
  while (first < end && history[dayKey(first)]) first += step;
  if (view === "list") {
    if (first < end) addPending(dayKey(first));
    return entries;
  }

  if (first < end && first < current) addPending(dayKey(first));
  const next = start + Math.max(0, Math.ceil((current - start) / step)) * step;
  for (let day = next; day < end && day <= current + 120; day += step) {
    const date = dayKey(day);
    if (!history[date]) addPending(date);
  }
  return entries;
}

function completedOccurrence<T extends RecurringTask>(
  task: T,
  date: string,
  event: NonNullable<RecurringTask["occurrences"]>[string],
): TaskInView<T> {
  return {
    ...task,
    title: event.title ?? task.title,
    description: event.description === undefined ? task.description : event.description,
    dueAt: date,
    completed: true,
    occurrenceDate: date,
  };
}

export function tasksInDateRange<T extends RecurringTask>(
  task: T,
  firstDate: string,
  lastDate: string,
): TaskInView<T>[] {
  const history = task.occurrences ?? {};
  const entries = Object.entries(history).flatMap(([date, event]) =>
    event.status === "completed" && date >= firstDate && date <= lastDate
      ? [completedOccurrence(task, date, event)]
      : [],
  );

  const dueDate = task.dueAt?.slice(0, 10);
  if (!dueDate) return entries;
  if (!task.recurrence) {
    return dueDate >= firstDate && dueDate <= lastDate ? [...entries, task] : entries;
  }

  const start = dayNumber(dueDate);
  const step = task.recurrence === "weekly" ? 7 : 1;
  const first = start + Math.max(0, Math.ceil((dayNumber(firstDate) - start) / step)) * step;
  const end = Math.min(
    dayNumber(lastDate),
    task.recurrenceEndsOn ? dayNumber(task.recurrenceEndsOn) - 1 : lastSupportedDay,
  );
  for (let day = first; day <= end; day += step) {
    const date = dayKey(day);
    if (!history[date]) {
      entries.push({ ...task, dueAt: date, completed: false, occurrenceDate: date });
    }
  }
  return entries;
}
