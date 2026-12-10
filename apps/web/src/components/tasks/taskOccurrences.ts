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
        entries.push({
          ...task,
          title: event.title ?? task.title,
          description: event.description === undefined ? task.description : event.description,
          dueAt: date,
          completed: true,
          occurrenceDate: date,
        });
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
