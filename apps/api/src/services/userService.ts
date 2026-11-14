import { pool } from "../db.js";
import type { User } from "../types/user.js";

export async function getUserById(id: number): Promise<User | undefined> {
  const result = await pool.query<User>(
    `SELECT id, email, display_name AS "displayName", created_at AS "createdAt", updated_at AS "updatedAt"
     FROM users
     WHERE id = $1`,
    [id],
  );

  return result.rows[0];
}

export async function getUserByEmail(email: string): Promise<User | undefined> {
  const result = await pool.query<User>(
    `SELECT id, email, display_name AS "displayName", created_at AS "createdAt", updated_at AS "updatedAt"
     FROM users
     WHERE email = $1`,
    [email],
  );

  return result.rows[0];
}

export async function createUser(
  email: string,
  displayName: string,
): Promise<User> {
  const result = await pool.query<User>(
    `INSERT INTO users (email, display_name)
     VALUES ($1, $2)
     RETURNING id, email, display_name AS "displayName", created_at AS "createdAt", updated_at AS "updatedAt"`,
    [email, displayName],
  );

  return result.rows[0];
}

export async function updateUser(
  id: number,
  email: string,
  displayName: string,
): Promise<User | undefined> {
  const result = await pool.query<User>(
    `UPDATE users
     SET email = $1, display_name = $2,
         updated_at = NOW()
     WHERE id = $3
     RETURNING id, email, display_name AS "displayName", created_at AS "createdAt", updated_at AS "updatedAt"`,
    [email, displayName, id],
  );

  return result.rows[0];
}

export async function deleteUser(id: number): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM users
     WHERE id = $1`,
    [id],
  );

  return result.rowCount === 1;
}
