export type TaskRecurrence = "daily" | "weekly";

export interface TaskOccurrence {
  status: "completed" | "skipped";
  title?: string;
  description?: string | null;
}

export interface Task {
  id: number;
  listId: number;
  title: string;
  description: string | null;
  completed: boolean;
  dueAt: Date | null;
  recurrence: TaskRecurrence | null;
  recurrenceEndsOn: string | null;
  occurrences: Record<string, TaskOccurrence>;
  createdAt: Date;
  updatedAt: Date;
}
