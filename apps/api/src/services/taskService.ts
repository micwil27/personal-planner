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
  completed: boolean,
): Promise<Task | undefined> {
  const result = await pool.query<Task>(
    `UPDATE tasks
     SET completed = $1,
         updated_at = NOW()
     WHERE id = $2
     RETURNING id, list_id AS "listId", title, description, completed, due_at AS "dueAt", created_at AS "createdAt", updated_at AS "updatedAt"`,
    [completed, taskId],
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
