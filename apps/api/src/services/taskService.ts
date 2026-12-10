import { pool } from "../db.js";
import type { Task, TaskRecurrence } from "../types/task.js";

const taskFields = `id, list_id AS "listId", title, description, completed,
  due_at AS "dueAt", recurrence, recurrence_ends_on::text AS "recurrenceEndsOn",
  occurrences, created_at AS "createdAt", updated_at AS "updatedAt"`;

export async function getTasksByListId(userId: number, listId: number): Promise<Task[] | undefined> {
  const owned = await pool.query("SELECT 1 FROM task_lists WHERE id = $1 AND user_id = $2", [listId, userId]);
  if (owned.rowCount !== 1) return undefined;
  const result = await pool.query<Task>(
    `SELECT ${taskFields}
         FROM tasks
         WHERE list_id = $1 AND EXISTS (SELECT 1 FROM task_lists WHERE id = $1 AND user_id = $2)
         ORDER BY id`,
    [listId, userId],
  );

  return result.rows;
}

export async function createTask(
  userId: number,
  listId: number,
  title: string,
  description: string | null,
  dueAt: string | null,
  recurrence: TaskRecurrence | null,
): Promise<Task | undefined> {
  const result = await pool.query<Task>(
    `INSERT INTO tasks (list_id, title, description, due_at, recurrence)
     SELECT id, $2, $3, $5, $6 FROM task_lists WHERE id = $1 AND user_id = $4 AND archived_at IS NULL
     RETURNING ${taskFields}`,
    [listId, title, description, userId, dueAt, recurrence],
  );

  return result.rows[0];
}

export async function updateTask(
  userId: number,
  taskId: number,
  title: string | null,
  completed: boolean | null,
  dueAt: string | null | undefined,
  description: string | null | undefined,
  destinationListId: number | null,
  recurrence: TaskRecurrence | null | undefined,
): Promise<Task | undefined> {
  const result = await pool.query<Task>(
      `UPDATE tasks
       SET title = COALESCE($1, title),
           completed = COALESCE($2, completed),
           due_at = CASE WHEN $5 THEN $4::timestamptz ELSE due_at END,
           description = CASE WHEN $7 THEN $6::text ELSE description END,
           list_id = COALESCE($8::integer, list_id),
           recurrence = CASE WHEN $10 THEN $9::text ELSE recurrence END,
           recurrence_ends_on = CASE
             WHEN $10 AND $9::text IS NOT NULL AND $9::text IS DISTINCT FROM recurrence THEN NULL
             ELSE recurrence_ends_on
           END,
           updated_at = NOW()
       WHERE id = $3
         AND EXISTS (SELECT 1 FROM task_lists WHERE id = tasks.list_id AND user_id = $11)
         AND ($8::integer IS NULL OR EXISTS (
           SELECT 1
           FROM task_lists AS source
           JOIN task_lists AS destination ON destination.user_id = source.user_id
           WHERE source.id = tasks.list_id AND destination.id = $8::integer AND destination.archived_at IS NULL
         ))
       RETURNING ${taskFields}`,
      [
        title, completed, taskId, dueAt ?? null, dueAt !== undefined,
        description ?? null, description !== undefined, destinationListId,
        recurrence ?? null, recurrence !== undefined, userId,
      ],
  );
  return result.rows[0];
}

type OccurrenceAction = "complete" | "reopen" | "skip" | "end";

export async function updateTaskOccurrence(userId: number, taskId: number, date: string, action: OccurrenceAction) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: [task] } = await client.query<Task>(
      `SELECT ${taskFields} FROM tasks WHERE id = $1
       AND EXISTS (SELECT 1 FROM task_lists WHERE id = tasks.list_id AND user_id = $2) FOR UPDATE`,
      [taskId, userId],
    );

    if (!task) {
      await client.query("COMMIT");
      return undefined;
    }

    const saved = task.occurrences[date];
    const start = task.dueAt?.toISOString().slice(0, 10);
    const step = task.recurrence === "weekly" ? 7 : 1;
    const days = start
      ? (Date.parse(date) - Date.parse(start)) / 86_400_000
      : -1;
    const scheduled = task.recurrence && days >= 0 && days % step === 0 &&
      (!task.recurrenceEndsOn || date < task.recurrenceEndsOn);
    if (!scheduled && !(saved?.status === "completed" && action === "skip")) {
      await client.query("COMMIT");
      return undefined;
    }

    const occurrences = { ...task.occurrences };
    let end = task.recurrenceEndsOn;
    if (action === "end") {
      end = date;
    } else if (action === "skip") {
      occurrences[date] = { status: "skipped" };
    } else if (action === "reopen") {
      if (saved?.status === "completed") delete occurrences[date];
    } else if (!saved) {
      occurrences[date] = {
        status: "completed",
        title: task.title,
        description: task.description,
      };
    }

    const result = await client.query<Task>(
      `UPDATE tasks
       SET occurrences = $2, recurrence_ends_on = $3, updated_at = NOW()
       WHERE id = $1
       RETURNING ${taskFields}`,
      [taskId, JSON.stringify(occurrences), end],
    );
    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteTask(userId: number, taskId: number): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM tasks
     WHERE id = $1 AND EXISTS (SELECT 1 FROM task_lists WHERE id = tasks.list_id AND user_id = $2)`,
    [taskId, userId],
  );

  return result.rowCount === 1;
}
