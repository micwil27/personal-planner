import type { TaskList } from "../types/taskList.js";
import { pool } from "../db.js";

export async function getTaskListsByUserId(
  userId: number,
): Promise<TaskList[]> {
  const result = await pool.query<TaskList>(
    `SELECT id, user_id AS "userId", name, archived_at AS "archivedAt", created_at AS "createdAt", updated_at AS "updatedAt"
     FROM task_lists
     WHERE user_id = $1
     ORDER BY id`,
    [userId],
  );

  return result.rows;
}

export async function createTaskList(
  userId: number,
  name: string,
): Promise<TaskList> {
  const result = await pool.query<TaskList>(
    `INSERT INTO task_lists (user_id, name)
     VALUES ($1, $2)
     RETURNING id, user_id AS "userId", name, archived_at AS "archivedAt", created_at AS "createdAt", updated_at AS "updatedAt"`,
    [userId, name],
  );

  return result.rows[0];
}

export async function updateTaskList(
  id: number,
  name: string | null,
  archived?: boolean,
): Promise<TaskList | undefined> {
  const result = await pool.query<TaskList>(
    `UPDATE task_lists
         SET name = COALESCE($1, name),
             archived_at = CASE
               WHEN $3::boolean IS TRUE THEN COALESCE(archived_at, NOW())
               WHEN $3::boolean IS FALSE THEN NULL
               ELSE archived_at
             END,
             updated_at = NOW()
         WHERE id = $2
         RETURNING id, user_id AS "userId", name, archived_at AS "archivedAt", created_at AS "createdAt", updated_at AS "updatedAt"`,
    [name, id, archived ?? null],
  );

  return result.rows[0];
}

export async function deleteTaskList(id: number): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM task_lists
     WHERE id = $1`,
    [id],
  );

  return result.rowCount === 1;
}
