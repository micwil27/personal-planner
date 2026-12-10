import { Router, type Request, type Response } from "express";
import type { DatabaseError } from "pg";
import {
  getTasksByListId,
  createTask,
  updateTask,
  updateTaskOccurrence,
  deleteTask,
} from "../services/taskService.js";
export const tasksRouter = Router();

function parseDueDate(value: unknown) {
  if (value === undefined || value === null) return value;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) {
    return undefined;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return undefined;
  const iso = date.toISOString();
  return iso.slice(0, 10) === value ? iso : undefined;
}

function validRecurrence(value: unknown): value is "daily" | "weekly" | null | undefined {
  return value === undefined || value === null || value === "daily" || value === "weekly";
}


tasksRouter.get("/", async (req, res) => {
  const listId = Number(req.query.listId);

  if (!Number.isInteger(listId) || listId <= 0 || listId > 2_147_483_647) {
    res.status(400).json({
      message: "A valid listId is required",
    });
    return;
  }

  try {
    const tasks = await getTasksByListId(res.locals.userId, listId);
    if (!tasks) {
      res.status(404).json({ message: "Task list not found" });
      return;
    }

    res.json(tasks);
  } catch (error) {
    console.error("Failed to fetch tasks:", error);

    res.status(500).json({
      message: "Failed to fetch tasks",
    });
  }
});

tasksRouter.post("/", async (req, res) => {
  const { listId, title, description, dueAt, recurrence } = req.body ?? {};

  // 1. Validate input
  if (!Number.isInteger(listId) || listId <= 0 || listId > 2_147_483_647) {
    res.status(400).json({
      message: "A valid listId is required",
    });
    return;
  }

  if (
    typeof title !== "string" ||
    title.trim().length === 0 ||
    title.trim().length > 255
  ) {
    res.status(400).json({
      message: "A valid title is required",
    });
    return;
  }

  if (
    description !== undefined &&
    description !== null &&
    typeof description !== "string"
  ) {
    res.status(400).json({
      message: "Description must be a string",
    });
    return;
  }

  if (!validRecurrence(recurrence)) {
    res.status(400).json({ message: "Repeat must be daily, weekly, or null" });
    return;
  }

  const dueDate = parseDueDate(dueAt);
  if (dueAt != null && !dueDate) {
    res.status(400).json({ message: "Due date must be a valid YYYY-MM-DD date or null" });
    return;
  }
  if (recurrence && !dueDate) {
    res.status(400).json({ message: "Repeating tasks need a due date" });
    return;
  }

  try {
    const task = await createTask(
      res.locals.userId, listId, title.trim(), description ?? null, dueDate ?? null, recurrence ?? null,
    );
    if (!task) {
      res.status(404).json({ message: "Task list not found" });
      return;
    }

    res.status(201).json(task);
  } catch (error) {
    const dbError = error as DatabaseError;

    if (dbError.code === "23503") {
      res.status(400).json({
        message: "The specified task list does not exist",
      });
      return;
    }

    console.error("Failed to create task:", error);

    res.status(500).json({
      message: "Failed to create task",
    });
  }
});

tasksRouter.patch("/:id", async (req, res) => {
  const taskId = Number(req.params.id);
  const { completed, title, dueAt, description, listId, recurrence } = req.body ?? {};
  const trimmedTitle = typeof title === "string" ? title.trim() : null;

  if (!Number.isInteger(taskId) || taskId <= 0 || taskId > 2_147_483_647) {
    res.status(400).json({
      message: "A valid task ID is required",
    });
    return;
  }

  if (
    title === undefined && completed === undefined &&
    dueAt === undefined && description === undefined && listId === undefined &&
    recurrence === undefined
  ) {
    res.status(400).json({ message: "At least one task field is required" });
    return;
  }

  if (title !== undefined && (!trimmedTitle || trimmedTitle.length > 255)) {
    res.status(400).json({ message: "A valid title is required" });
    return;
  }

  if (completed !== undefined && typeof completed !== "boolean") {
    res.status(400).json({
      message: "completed must be a boolean",
    });
    return;
  }
  if (description !== undefined && description !== null && typeof description !== "string") {
    res.status(400).json({ message: "Description must be a string or null" });
    return;
  }

  if (listId !== undefined && (!Number.isInteger(listId) || listId <= 0 || listId > 2_147_483_647)) {
    res.status(400).json({ message: "A valid destination list ID is required" });
    return;
  }

  if (!validRecurrence(recurrence)) {
    res.status(400).json({ message: "Repeat must be daily, weekly, or null" });
    return;
  }

  const notes = typeof description === "string" ? description.trim() || null : description;
  const dueDate = parseDueDate(dueAt);
  if (dueAt != null && !dueDate) {
    res.status(400).json({ message: "Due date must be a valid YYYY-MM-DD date or null" });
    return;
  }

  try {
    const task = await updateTask(res.locals.userId, taskId, trimmedTitle, completed ?? null, dueDate, notes, listId ?? null, recurrence);

    if (!task) {
      res.status(404).json({
        message: listId === undefined ? "Task not found" : "Task or destination list not found",
      });
      return;
    }

    res.status(200).json(task);
  } catch (error) {
    const dbError = error as DatabaseError;
    if (dbError.code === "23514" && dbError.constraint === "tasks_recurrence_requires_date") {
      res.status(400).json({ message: "Repeating tasks need a due date" });
      return;
    }

    console.error("Failed to update task:", error);

    res.status(500).json({
      message: "Failed to update task",
    });
  }
});

tasksRouter.route("/:id/occurrences/:date")
  .patch(handleOccurrence)
  .delete(handleOccurrence);

async function handleOccurrence(req: Request, res: Response) {
  const taskId = Number(req.params.id);
  const date = req.params.date;
  const parsed = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Date(`${date}T00:00:00.000Z`)
    : null;
  if (
    !Number.isInteger(taskId) || taskId <= 0 || taskId > 2_147_483_647 ||
    typeof date !== "string" || date.startsWith("0000-") ||
    !parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date
  ) {
    res.status(400).json({ message: "A valid task ID and occurrence date are required" });
    return;
  }

  const completed = req.body?.completed;
  const scope = req.query.scope;
  if (
    (req.method === "PATCH" && typeof completed !== "boolean") ||
    (req.method === "DELETE" && scope !== "one" && scope !== "future")
  ) {
    res.status(400).json({ message: "A valid occurrence action is required" });
    return;
  }

  const action = req.method === "PATCH"
    ? completed ? "complete" : "reopen"
    : scope === "future" ? "end" : "skip";
  try {
    const task = await updateTaskOccurrence(res.locals.userId, taskId, date, action);
    if (!task) {
      res.status(404).json({ message: "Occurrence not found" });
      return;
    }
    res.json(task);
  } catch (error) {
    console.error("Failed to update task occurrence:", error);
    res.status(500).json({ message: "Failed to update task occurrence" });
  }
}

tasksRouter.delete("/:id", async (req, res) => {
  const taskId = Number(req.params.id);

  if (!Number.isInteger(taskId) || taskId <= 0 || taskId > 2_147_483_647) {
    res.status(400).json({
      message: "A valid task ID is required",
    });
    return;
  }

  try {
    const deleted = await deleteTask(res.locals.userId, taskId);

    if (!deleted) {
      res.status(404).json({
        message: "Task not found",
      });
      return;
    }

    res.status(204).send();
  } catch (error) {
    console.error("Failed to delete task:", error);

    res.status(500).json({
      message: "Failed to delete task",
    });
  }
});
