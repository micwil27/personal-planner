import { pool } from "../db.js";
import type { Task } from "../types/task.js";

export async function getTasksByListId(listId: number): Promise<Task[]> {
  const result = await pool.query<Task>(
    `SELECT id, list_id AS "listId", title, description, completed, due_at AS "dueAt", created_at AS "createdAt", updated_at AS "updatedAt"
         FROM tasks
         WHERE list_id = $1
         ORDER BY id`,
    [listId],
  );

  return result.rows;
}

export async function createTask(
  listId: number,
  title: string,
  description: string | null,
): Promise<Task> {
  const result = await pool.query<Task>(
    `INSERT INTO tasks (list_id, title, description)
     VALUES ($1, $2, $3)
     RETURNING id, list_id AS "listId", title, description, completed, due_at AS "dueAt", created_at AS "createdAt", updated_at AS "updatedAt"`,
    [listId, title, description],
  );

  return result.rows[0];
}

export async function updateTask(
  taskId: number,
  title: string | null,
  completed: boolean | null,
  dueAt: string | null | undefined,
  description: string | null | undefined,
  destinationListId: number | null,
): Promise<Task | undefined> {
  const result = await pool.query<Task>(
    `UPDATE tasks
     SET title = COALESCE($1, title),
         completed = COALESCE($2, completed),
         due_at = CASE WHEN $5 THEN $4::timestamptz ELSE due_at END,
         description = CASE WHEN $7 THEN $6::text ELSE description END,
         list_id = COALESCE($8::integer, list_id),
         updated_at = NOW()
     WHERE id = $3
       AND ($8::integer IS NULL OR EXISTS (
         SELECT 1
         FROM task_lists AS source
         JOIN task_lists AS destination ON destination.user_id = source.user_id
         WHERE source.id = tasks.list_id AND destination.id = $8::integer
       ))
     RETURNING id, list_id AS "listId", title, description, completed, due_at AS "dueAt", created_at AS "createdAt", updated_at AS "updatedAt"`,
    [
      title, completed, taskId, dueAt ?? null, dueAt !== undefined,
      description ?? null, description !== undefined, destinationListId,
    ],
  );

  return result.rows[0];
}

export async function deleteTask(taskId: number): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM tasks
     WHERE id = $1`,
    [taskId],
  );

  return result.rowCount === 1;
}
