import { Router } from "express";
import type { DatabaseError } from "pg";
import {
  getTasksByListId,
  createTask,
  updateTask,
  deleteTask,
} from "../services/taskService.js";
export const tasksRouter = Router();

tasksRouter.get("/", async (req, res) => {
  const listId = Number(req.query.listId);

  if (!Number.isSafeInteger(listId) || listId <= 0) {
    res.status(400).json({
      message: "A valid listId is required",
    });
    return;
  }

  try {
    const tasks = await getTasksByListId(listId);

    res.json(tasks);
  } catch (error) {
    console.error("Failed to fetch tasks:", error);

    res.status(500).json({
      message: "Failed to fetch tasks",
    });
  }
});

tasksRouter.post("/", async (req, res) => {
  const { listId, title, description } = req.body ?? {};

  // 1. Validate input
  if (!Number.isSafeInteger(listId) || listId <= 0) {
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

  try {
    const task = await createTask(listId, title.trim(), description ?? null);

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
  const { completed, title } = req.body ?? {};
  const trimmedTitle = typeof title === "string" ? title.trim() : null;

  if (!Number.isSafeInteger(taskId) || taskId <= 0) {
    res.status(400).json({
      message: "A valid task ID is required",
    });
    return;
  }

  if (title === undefined && completed === undefined) {
    res.status(400).json({ message: "A title or completion status is required" });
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
  try {
    const task = await updateTask(taskId, trimmedTitle, completed ?? null);

    if (!task) {
      res.status(404).json({
        message: "Task not found",
      });
      return;
    }

    res.status(200).json(task);
  } catch (error) {
    console.error("Failed to update task:", error);

    res.status(500).json({
      message: "Failed to update task",
    });
  }
});

tasksRouter.delete("/:id", async (req, res) => {
  const taskId = Number(req.params.id);

  if (!Number.isSafeInteger(taskId) || taskId <= 0) {
    res.status(400).json({
      message: "A valid task ID is required",
    });
    return;
  }

  try {
    const deleted = await deleteTask(taskId);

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
