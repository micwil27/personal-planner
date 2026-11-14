import type { TaskList } from "../types/taskList.js";
import { pool } from "../db.js";

export async function getTaskListsByUserId(
  userId: number,
): Promise<TaskList[]> {
  const result = await pool.query<TaskList>(
    `SELECT id, user_id AS "userId", name, created_at AS "createdAt", updated_at AS "updatedAt"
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
     RETURNING id, user_id AS "userId", name, created_at AS "createdAt", updated_at AS "updatedAt"`,
    [userId, name],
  );

  return result.rows[0];
}

export async function updateTaskList(
  id: number,
  name: string,
): Promise<TaskList | undefined> {
  const result = await pool.query<TaskList>(
    `UPDATE task_lists
         SET name = $1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING id, user_id AS "userId", name, created_at AS "createdAt", updated_at AS "updatedAt"`,
    [name, id],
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
